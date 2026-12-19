import express from "express";
import cors from "cors";
import argon2 from "argon2";
import { ObjectId } from "mongodb";
import { connectToDb } from "./db.js";
import session from "express-session";
import MongoStore from "connect-mongo";
import { Resend } from "resend";
import { randomInt } from "crypto";
import { createContactRouter } from "./contact.js";
import {
  apiLimiter,
  loginLimiter,
  registrationLimiter,
  accountLimiter,
  allowEmail,
  usernameLimiter,
} from "./security.js";

const app = express();
const isProduction = process.env.NODE_ENV === "production";

if (isProduction) {
  app.set("trust proxy", "loopback");
}

app.disable("x-powered-by");

app.use("/api", (req, res, next) => {
  res.on("finish", () => {
    if ([401, 403, 429].includes(res.statusCode)) {
      console.warn("Security event", {
        time: new Date().toISOString(),
        method: req.method,
        status: res.statusCode,
      });
    }
  });

  next();
});

app.use("/api", apiLimiter);

const resend = new Resend(process.env.RESEND_API_KEY);

function checkValidity(username, email) {
  let wrongUsername;
  let wrongEmail;

  if (username !== undefined) {
    wrongUsername =
      typeof username !== "string" || !/^[a-zA-Z0-9_]{1,30}$/.test(username);
  }

  if (email !== undefined) {
    wrongEmail =
      typeof email !== "string" ||
      email.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  }

  return { wrongUsername, wrongEmail };
}

function emailCode() {
  return randomInt(100000, 1000000);
  // return 123456;
}

async function sendEmail(email, code) {
  if (!allowEmail(email)) {
    console.warn("Verification email rate limit reached");

    return {
      data: null,
      errorHappened: true,
    };
  }

  const { data, error } = await resend.emails.send({
    from: "Pomodoro <contact@tionsity.dev>",
    to: email,
    subject: "Your verification code",
    html: `
    <h1>This is your verification code</h1>
    <p>Your verification code is <strong>${code}</strong></p>
    <br>
    <a href="https://www.tionsity.dev">Tionsity</a>`,
  });

  if (error) {
    console.error("Verification email failed");

    return {
      data: null,
      errorHappened: true,
    };
  }

  return {
    data,
    errorHappened: false,
  };
}

const allowedOrigins = isProduction
  ? ["https://tionsity.dev", "https://www.tionsity.dev"]
  : [
      "http://localhost:5173",
      "http://127.0.0.1:5173",
      "http://localhost:4200",
      "http://127.0.0.1:4200",
    ];

app.use(
  cors({
    origin: allowedOrigins,
    credentials: true,
  }),
);

app.use("/api", (req, res, next) => {
  const safeMethods = ["GET", "HEAD", "OPTIONS"];

  if (safeMethods.includes(req.method)) {
    return next();
  }

  const origin = req.get("Origin");

  if (!origin || !allowedOrigins.includes(origin)) {
    return res.status(403).json({
      forbidden: true,
      message: "Invalid request origin.",
    });
  }

  next();
});

app.use(express.json({ limit: "50kb" }));

app.use("/api/contact", createContactRouter(resend));

app.use(express.json());

const sessionCookieOptions = {
  httpOnly: true,
  secure: isProduction,
  sameSite: "lax",
  path: "/",
};

app.use(
  session({
    name: "pomodoro.sid",
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,

    store: MongoStore.create({
      mongoUrl: process.env.MONGODB_URI,
      ttl: 60 * 60 * 24,
    }),

    cookie: sessionCookieOptions,
  }),
);

const db = await connectToDb();
app.use("/api", async (req, res, next) => {
  if (!req.session?.userId) {
    return next();
  }

  const user = await db.collection("users").findOne(
    {
      _id: new ObjectId(req.session.userId),
    },
    {
      projection: {
        sessionVersion: 1,
      },
    },
  );

  if (!user || req.session.sessionVersion !== (user.sessionVersion ?? 0)) {
    await new Promise((resolve, reject) => {
      req.session.destroy((error) => {
        if (error) {
          reject(error);
        } else {
          resolve();
        }
      });
    });

    res.clearCookie("pomodoro.sid", sessionCookieOptions);

    return res.status(401).json({
      loggedIn: false,
      sessionExpired: true,
    });
  }

  next();
});

async function ownsProject(projectId, userId) {
  if (
    typeof projectId !== "string" ||
    !ObjectId.isValid(projectId) ||
    !userId
  ) {
    return false;
  }

  const project = await db.collection("projects").findOne({
    _id: new ObjectId(projectId),
    userid: new ObjectId(userId),
  });

  return project !== null;
}

async function checkUser(user, value) {
  if (!["username", "email"].includes(user) || typeof value !== "string") {
    throw new Error("Invalid user lookup");
  }

  const userSearch = await db.collection("users").findOne(
    {
      [user]: value,
    },
    {
      collation: { locale: "en", strength: 2 },
    },
  );

  return userSearch;
}

app.post("/api/check-user", registrationLimiter, async (req, res) => {
  let { usernameInput, emailInput, password, codeInput, inputStep } =
    req.body ?? {};

  // Validate username
  if (
    typeof usernameInput !== "string" ||
    !/^[a-zA-Z0-9_]{1,30}$/.test(usernameInput)
  ) {
    return res.status(400).json({
      validUsername: false,
      accountCreated: false,
    });
  }

  usernameInput = usernameInput.toLowerCase();

  // Validate e-mail
  if (typeof emailInput !== "string") {
    return res.status(400).json({
      validEmail: false,
      accountCreated: false,
    });
  }

  emailInput = emailInput.trim().toLowerCase();

  if (
    emailInput.length > 254 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailInput)
  ) {
    return res.status(400).json({
      validEmail: false,
      accountCreated: false,
    });
  }

  // Validate password
  if (
    typeof password !== "string" ||
    password.length < 8 ||
    password.length > 128
  ) {
    return res.status(400).json({
      validPassword: false,
      accountCreated: false,
    });
  }

  // Validate registration step
  if (inputStep !== "choose" && inputStep !== "code") {
    return res.status(400).json({
      accountCreated: false,
    });
  }

  // Check whether username or e-mail already exists
  async function checkExistingUsers() {
    const user = await db
      .collection("users")
      .findOne(
        { username: usernameInput },
        { collation: { locale: "en", strength: 2 } },
      );

    const email = await db
      .collection("users")
      .findOne(
        { email: emailInput },
        { collation: { locale: "en", strength: 2 } },
      );

    return {
      usernameExists: user !== null,
      emailExists: email !== null,
    };
  }

  // STEP 1: Create and send verification code
  if (inputStep === "choose") {
    const existing = await checkExistingUsers();

    if (existing.usernameExists || existing.emailExists) {
      return res.json({
        ...existing,
        validUsername: true,
        validEmail: true,
        accountCreated: false,
      });
    }

    const registration = req.session.registration;

    // Prevent immediate repeated e-mail requests
    if (registration && Date.now() - registration.sentAt < 60000) {
      if (
        registration.email === emailInput &&
        registration.username === usernameInput &&
        Date.now() < registration.expiresAt
      ) {
        return res.json({
          codeSent: true,
          expiresAt: registration.expiresAt,
        });
      }

      return res.status(429).json({
        rateLimited: true,
      });
    }

    req.session.registration = {
      username: usernameInput,
      email: emailInput,
      code: emailCode(),
      sentAt: Date.now(),
      expiresAt: Date.now() + 1000 * 60 * 10,
      attempts: 0,
    };

    // Send verification e-mail
    try {
      const emailResult = await sendEmail(
        emailInput,
        req.session.registration.code,
      );

      if (emailResult.errorHappened) {
        delete req.session.registration;

        return res.status(502).json({
          emailError: true,
        });
      }
    } catch (error) {
      delete req.session.registration;

      console.error("Verification e-mail failed:", error.name);

      return res.status(502).json({
        emailError: true,
      });
    }

    return res.json({
      codeSent: true,
      expiresAt: req.session.registration.expiresAt,
    });
  }

  // STEP 2: Verify code
  if (inputStep === "code") {
    const registration = req.session.registration;

    // Make sure registration exists and has not expired
    if (!registration || Date.now() >= registration.expiresAt) {
      delete req.session.registration;

      return res.json({
        expired: true,
      });
    }

    // Make sure the registration details have not changed
    if (
      registration.email !== emailInput ||
      registration.username !== usernameInput
    ) {
      delete req.session.registration;

      return res.status(400).json({
        registrationChanged: true,
      });
    }

    // Check number of attempts
    if (registration.attempts >= 5) {
      delete req.session.registration;

      return res.json({
        maxAttempts: true,
      });
    }

    // Validate verification code
    const validCodeInput =
      (typeof codeInput === "string" || typeof codeInput === "number") &&
      /^[0-9]{6}$/.test(String(codeInput));

    if (!validCodeInput || Number(codeInput) !== registration.code) {
      registration.attempts++;

      if (registration.attempts >= 5) {
        delete req.session.registration;

        return res.json({
          maxAttempts: true,
        });
      }

      return res.json({
        wrongCode: true,
        remainingAttempts: 5 - registration.attempts,
      });
    }

    // Check again before creating account
    const existing = await checkExistingUsers();

    if (existing.usernameExists || existing.emailExists) {
      delete req.session.registration;

      return res.status(409).json({
        ...existing,
        accountCreated: false,
      });
    }

    // Hash password
    const passwordHash = await argon2.hash(password);

    // Create user
    const result = await db.collection("users").insertOne({
      username: registration.username,
      email: registration.email,
      passwordHash,
      createdAt: new Date(),
      verified: true,
    });

    // Create default settings
    await db.collection("settings").insertOne({
      userid: result.insertedId,
      breakLong: false,
      chosenSound: "ding",
    });

    // Remove registration session
    delete req.session.registration;

    return res.json({
      accountCreated: true,
    });
  }
});

//Function to update username, email and password for user
app.patch("/api/user", accountLimiter, async (req, res) => {
  const {
    newUsername,
    newPassword,
    newEmail,
    oldPassword,
    emailCodeInput,
    codeEntered,
    cancelAuth,
    purpose,
    newEmailCode,
  } = req.body ?? {};

  if (cancelAuth === true) {
    delete req.session.auth;
    return res.json({ authCancelled: true });
  }

  if (!req.session.userId) {
    return res.status(401).json({ loggedIn: false });
  }

  const user = await db.collection("users").findOne({
    _id: new ObjectId(req.session.userId),
  });

  if (!user) {
    delete req.session.auth;
    return res.status(401).json({ loggedIn: false });
  }

  const allowedPurposes = ["username", "email", "password", "delete"];

  if (!allowedPurposes.includes(purpose)) {
    return res.status(400).json({ invalidPurpose: true });
  }

  const auth = req.session.auth;

  // Make sure authentication belongs to the correct user
  // and has not expired.
  if (
    auth &&
    (auth.userId !== user._id.toString() || Date.now() >= auth.expiresAt)
  ) {
    delete req.session.auth;
    return res.json({ expired: true });
  }

  if (auth && auth.purpose !== purpose) {
    delete req.session.auth;
    return res.json({ sessionError: true });
  }

  async function dbUpdate(values) {
    const result = await db
      .collection("users")
      .updateOne({ _id: user._id }, { $set: values });

    delete req.session.auth;

    return result.matchedCount === 1;
  }

  // STEP 3: Perform the authorized account change.
  if (auth?.codeVerified === true) {
    if (purpose === "username") {
      const validity = checkValidity(newUsername);

      if (newUsername === undefined || validity.wrongUsername) {
        return res.status(400).json({
          wrongCharacters: true,
        });
      }

      if (newUsername === user.username) {
        return res.json({ currentValue: true });
      }

      const existing = await checkUser("username", newUsername);

      if (existing && !existing._id.equals(user._id)) {
        return res.json({ usernameExists: true });
      }

      const updated = await dbUpdate({
        username: newUsername,
      });

      return res.json({ valueUpdated: updated });
    }

    if (purpose === "password") {
      if (
        typeof newPassword !== "string" ||
        newPassword.length < 8 ||
        newPassword.length > 128
      ) {
        return res.status(400).json({
          invalidPassword: true,
        });
      }

      const isOldPassword = await argon2.verify(user.passwordHash, newPassword);

      if (isOldPassword) {
        return res.json({ currentValue: true });
      }

      const passwordHash = await argon2.hash(newPassword);

      const result = await db.collection("users").updateOne(
        {
          _id: user._id,
          passwordHash: user.passwordHash,
        },
        {
          $set: { passwordHash },
          $inc: { sessionVersion: 1 },
        },
      );

      delete req.session.auth;

      return res.json({
        valueUpdated: result.matchedCount === 1,
      });
    }

    if (purpose === "email") {
      // Verify the code sent to the NEW email address.
      if (newEmailCode !== undefined) {
        const pending = auth.pendingEmail;

        if (!pending || Date.now() >= pending.expiresAt) {
          delete req.session.auth;
          return res.json({ expired: true });
        }

        const validCode =
          (typeof newEmailCode === "string" ||
            typeof newEmailCode === "number") &&
          /^[0-9]{6}$/.test(String(newEmailCode));

        if (!validCode || Number(newEmailCode) !== pending.code) {
          pending.attempts++;

          if (pending.attempts >= 5) {
            delete req.session.auth;
            return res.json({ maxAttempts: true });
          }

          return res.json({
            incorrectCode: true,
            attempts: pending.attempts,
            maxAttempts: 5,
          });
        }

        const existing = await checkUser("email", pending.email);

        if (existing && !existing._id.equals(user._id)) {
          delete req.session.auth;
          return res.json({ emailExists: true });
        }

        const updated = await dbUpdate({
          email: pending.email,
          verified: true,
        });

        return res.json({ valueUpdated: updated });
      }

      // Validate and send a code to the new email address.
      if (typeof newEmail !== "string") {
        return res.status(400).json({
          wrongCharacters: true,
        });
      }

      const normalizedEmail = newEmail.trim().toLowerCase();

      if (checkValidity(undefined, normalizedEmail).wrongEmail) {
        return res.status(400).json({
          wrongCharacters: true,
        });
      }

      if (normalizedEmail === user.email.toLowerCase()) {
        return res.json({ currentValue: true });
      }

      const existing = await checkUser("email", normalizedEmail);

      if (existing && !existing._id.equals(user._id)) {
        return res.json({ emailExists: true });
      }

      if (auth.pendingEmail) {
        if (auth.pendingEmail.email === normalizedEmail) {
          return res.json({
            newEmailCodeSent: true,
            expiresAt: auth.pendingEmail.expiresAt,
          });
        }

        return res.status(429).json({
          rateLimited: true,
        });
      }

      const code = emailCode();

      const emailResult = await sendEmail(normalizedEmail, code);

      if (emailResult.errorHappened) {
        return res.json({ emailError: true });
      }

      auth.pendingEmail = {
        email: normalizedEmail,
        code,
        expiresAt: auth.expiresAt,
        attempts: 0,
      };

      return res.json({
        newEmailCodeSent: true,
        expiresAt: auth.pendingEmail.expiresAt,
      });
    }

    return res.status(400).json({
      valueUpdated: false,
    });
  }

  // STEP 2: Verify the code sent to the current email.
  if (codeEntered === true) {
    if (!auth) {
      return res.json({ sessionError: true });
    }

    const validCode =
      (typeof emailCodeInput === "string" ||
        typeof emailCodeInput === "number") &&
      /^[0-9]{6}$/.test(String(emailCodeInput));

    if (!validCode || Number(emailCodeInput) !== auth.code) {
      auth.codeAttempts++;

      if (auth.codeAttempts >= 5) {
        delete req.session.auth;
        return res.json({ maxAttempts: true });
      }

      return res.json({
        incorrectCode: true,
        attempts: auth.codeAttempts,
        maxAttempts: 5,
      });
    }

    req.session.auth = {
      userId: user._id.toString(),
      purpose,
      codeVerified: true,
      expiresAt: Date.now() + 1000 * 60 * 10,
    };

    return res.json({
      codeVerified: true,
      expiresAt: req.session.auth.expiresAt,
    });
  }

  // STEP 1: Verify the current password.
  if (
    typeof oldPassword !== "string" ||
    oldPassword.length === 0 ||
    oldPassword.length > 128
  ) {
    return res.status(400).json({
      incorrectPassword: true,
    });
  }

  const passwordIsCorrect = await argon2.verify(user.passwordHash, oldPassword);

  if (!passwordIsCorrect) {
    return res.json({
      incorrectPassword: true,
    });
  }

  // Reuse an existing valid verification code.
  if (auth && auth.codeVerified === false) {
    return res.json({
      codeSent: true,
      expiresAt: auth.expiresAt,
    });
  }

  const code = emailCode();

  const emailResult = await sendEmail(user.email, code);

  if (emailResult.errorHappened) {
    return res.json({ emailError: true });
  }

  req.session.auth = {
    userId: user._id.toString(),
    purpose,
    code,
    expiresAt: Date.now() + 1000 * 60 * 10,
    codeAttempts: 0,
    codeVerified: false,
  };

  return res.json({
    codeSent: true,
    expiresAt: req.session.auth.expiresAt,
  });
});

//Function for deleting account
app.delete("/api/delete", accountLimiter, async (req, res) => {
  const { deleteAccount } = req.body ?? {};

  if (deleteAccount !== true) {
    return res.status(400).json({
      accountDeleted: false,
    });
  }

  if (!req.session.userId) {
    return res.status(401).json({
      accountDeleted: false,
    });
  }

  const userId = new ObjectId(req.session.userId);
  const auth = req.session.auth;

  if (
    !auth ||
    auth.codeVerified !== true ||
    auth.purpose !== "delete" ||
    auth.userId !== userId.toString() ||
    Date.now() >= auth.expiresAt
  ) {
    delete req.session.auth;

    return res.status(403).json({
      accountDeleted: false,
      authRequired: true,
    });
  }

  delete req.session.auth;

  const projects = await db
    .collection("projects")
    .find({ userid: userId })
    .project({ _id: 1 })
    .toArray();

  const projectIds = projects.map((project) => project._id);

  await db.collection("milestones").deleteMany({
    projectid: { $in: projectIds },
  });

  await db.collection("settings").deleteMany({
    userid: userId,
  });

  await db.collection("pomodoroSessions").deleteMany({
    userid: userId,
  });

  await db.collection("journalEntries").deleteMany({
    userid: userId,
  });

  await db.collection("projects").deleteMany({
    userid: userId,
  });

  const result = await db.collection("users").deleteOne({
    _id: userId,
  });

  if (result.deletedCount !== 1) {
    return res.json({ accountDeleted: false });
  }

  return req.session.destroy((err) => {
    if (err) {
      return res.status(500).json({
        error: "Session destruction failed",
        accountDeleted: true,
      });
    }

    res.clearCookie("pomodoro.sid", sessionCookieOptions);

    return res.json({
      accountDeleted: true,
    });
  });
});

app.post("/api/login", loginLimiter, usernameLimiter, async (req, res) => {
  let { usernameInput, password, stayLoggedIn } = req.body ?? {};

  if (
    typeof usernameInput !== "string" ||
    usernameInput.length > 30 ||
    typeof password !== "string" ||
    password.length === 0 ||
    password.length > 128
  ) {
    return res.status(400).json({
      loginSuccessful: false,
    });
  }

  usernameInput = usernameInput.toLowerCase();

  if (!/^[a-zA-Z0-9_]+$/.test(usernameInput)) {
    return res.status(400).json({
      loginSuccessful: false,
    });
  }

  const user = await db
    .collection("users")
    .findOne(
      { username: usernameInput },
      { collation: { locale: "en", strength: 2 } },
    );

  if (!user) {
    return res.json({
      noUser: true,
    });
  }

  const passwordIsCorrect = await argon2.verify(user.passwordHash, password);

  if (passwordIsCorrect) {
    await new Promise((resolve, reject) => {
      req.session.regenerate((error) => {
        if (error) {
          reject(error);
        } else {
          resolve();
        }
      });
    });

    req.session.userId = user._id;
    req.session.sessionVersion = user.sessionVersion ?? 0;

    if (stayLoggedIn === true) {
      req.session.cookie.maxAge = 1000 * 60 * 60 * 24 * 90;
    }

    return res.json({
      loginSuccessful: true,
    });
  }

  return res.json({
    loginSuccessful: false,
  });
});

app.get("/api/me", async (req, res) => {
  if (req.session.userId) {
    const user = await db
      .collection("users")
      .findOne({ _id: new ObjectId(req.session.userId) });
    if (!user) {
      return res.json({ loggedIn: false });
    }
    return res.json({
      loggedIn: true,
      user: user.username,
      email: user.email,
    });
  }

  return res.json({
    loggedIn: false,
  });
});

app.get("/api/projects", async (req, res) => {
  if (req.session.userId) {
    const projects = await db
      .collection("projects")
      .find({ userid: new ObjectId(req.session.userId) })
      .toArray();
    return res.json(projects);
  }
  return res.json([]);
});

app.get("/api/milestones/:id", async (req, res) => {
  let { id } = req.params;

  if (!req.session.userId) {
    return res.status(401).json({
      currentMilestone: null,
      previousMilestones: [],
    });
  }

  if (!(await ownsProject(id, req.session.userId))) {
    return res.status(403).json({
      currentMilestone: null,
      previousMilestones: [],
    });
  }

  const currentMilestone = await db
    .collection("milestones")
    .findOne({ projectid: new ObjectId(id), reached: false });

  const previousMilestones = await db
    .collection("milestones")
    .find({ projectid: new ObjectId(id), reached: true })
    .toArray();

  return res.json({ currentMilestone, previousMilestones });
});

app.post("/api/milestones", async (req, res) => {
  let { projectId, newTitle } = req.body ?? {};

  if (!req.session.userId) {
    return res.status(401).json({ milestoneAdded: false });
  }

  if (
    typeof newTitle !== "string" ||
    newTitle.trim() === "" ||
    newTitle.length > 200
  ) {
    return res.status(400).json({ milestoneAdded: false });
  }

  if (!(await ownsProject(projectId, req.session.userId))) {
    return res.status(403).json({ milestoneAdded: false });
  }

  await db.collection("milestones").insertOne({
    _id: new ObjectId(),
    projectid: new ObjectId(projectId),
    title: newTitle,
    reached: false,
  });

  return res.json({ milestoneAdded: true });
});

app.patch("/api/milestones", async (req, res) => {
  let { newTitle, milestoneId, finished, pomodoros } = req.body ?? {};

  if (!req.session.userId) {
    return res.status(401).json({ milestoneUpdated: false });
  }

  if (typeof milestoneId !== "string" || !ObjectId.isValid(milestoneId)) {
    return res.status(400).json({ milestoneUpdated: false });
  }

  const milestone = await db.collection("milestones").findOne({
    _id: new ObjectId(milestoneId),
  });

  if (
    !milestone ||
    !(await ownsProject(milestone.projectid.toString(), req.session.userId))
  ) {
    return res.status(403).json({ milestoneUpdated: false });
  }

  let changedValue = {};

  if (newTitle !== undefined) {
    if (
      typeof newTitle !== "string" ||
      newTitle.trim() === "" ||
      newTitle.length > 200
    ) {
      return res.status(400).json({ milestoneUpdated: false });
    }

    changedValue.title = newTitle;
  }

  if (finished !== undefined && typeof finished !== "boolean") {
    return res.status(400).json({ milestoneUpdated: false });
  }

  if (finished === true) {
    if (!Number.isSafeInteger(pomodoros) || pomodoros < 0) {
      return res.status(400).json({ milestoneUpdated: false });
    }

    changedValue.reached = true;
    changedValue.reachedAt = pomodoros;
  }

  if (Object.keys(changedValue).length === 0) {
    return res.status(400).json({ milestoneUpdated: false });
  }

  const result = await db.collection("milestones").updateOne(
    {
      _id: new ObjectId(milestoneId),
      projectid: milestone.projectid,
    },
    {
      $set: changedValue,
    },
  );

  return res.json({
    milestoneUpdated: result.matchedCount === 1,
  });
});

app.post("/api/projects", async (req, res) => {
  let {
    chosenTitle,
    chosenDescription,
    chosenColor,
    chosenNumberOfPomodoros,
    chosenMilestone,
    noMilestone,
  } = req.body ?? {};

  if (!req.session.userId) {
    return res.status(401).json({ projectedAdded: false });
  }

  if (
    typeof chosenTitle !== "string" ||
    chosenTitle.trim() === "" ||
    chosenTitle.length > 200 ||
    typeof chosenDescription !== "string" ||
    chosenDescription.length > 5000 ||
    typeof chosenColor !== "string" ||
    chosenColor.length > 50 ||
    typeof noMilestone !== "boolean"
  ) {
    return res.status(400).json({ projectedAdded: false });
  }

  if (
    (typeof chosenNumberOfPomodoros !== "number" &&
      typeof chosenNumberOfPomodoros !== "string") ||
    String(chosenNumberOfPomodoros).trim() === ""
  ) {
    return res.status(400).json({ projectedAdded: false });
  }

  chosenNumberOfPomodoros = Number(chosenNumberOfPomodoros);

  if (
    !Number.isSafeInteger(chosenNumberOfPomodoros) ||
    chosenNumberOfPomodoros < 1
  ) {
    return res.status(400).json({ projectedAdded: false });
  }

  if (!noMilestone) {
    if (
      typeof chosenMilestone !== "string" ||
      chosenMilestone.trim() === "" ||
      chosenMilestone.length > 200
    ) {
      return res.status(400).json({ projectedAdded: false });
    }
  }

  const existingProjects = await db.collection("projects").countDocuments({
    userid: new ObjectId(req.session.userId),
  });

  let number = existingProjects + 1;

  const result = await db.collection("projects").insertOne({
    _id: new ObjectId(),
    name: chosenTitle,
    userid: new ObjectId(req.session.userId),
    description: chosenDescription,
    color: chosenColor,
    numberOfPomodoros: chosenNumberOfPomodoros,
    number,
    completedPomodoros: 0,
  });

  if (!noMilestone) {
    await db.collection("milestones").insertOne({
      _id: new ObjectId(),
      projectid: result.insertedId,
      title: chosenMilestone,
      reached: false,
    });
  }

  return res.json({
    projectedAdded: true,
    projectId: result.insertedId,
  });
});

app.patch("/api/projects", async (req, res) => {
  let {
    newTitle,
    newDescription,
    newColor,
    NewNumberOfPomodoros,
    newCurrentNumberOfPomodoros,
    currentProject,
  } = req.body ?? {};

  if (!req.session.userId) {
    return res.status(401).json({ projectUpdated: false });
  }

  if (
    typeof currentProject?._id !== "string" ||
    !ObjectId.isValid(currentProject._id)
  ) {
    return res.status(400).json({ projectUpdated: false });
  }

  const projectFilter = {
    _id: new ObjectId(currentProject._id),
    userid: new ObjectId(req.session.userId),
  };

  const existingProject = await db
    .collection("projects")
    .findOne(projectFilter);

  if (!existingProject) {
    return res.status(403).json({ projectUpdated: false });
  }

  let projectUpdates = {};

  if (newTitle !== undefined) {
    if (
      typeof newTitle !== "string" ||
      newTitle.trim() === "" ||
      newTitle.length > 200
    ) {
      return res.status(400).json({ projectUpdated: false });
    }

    projectUpdates.name = newTitle;
  }

  if (newDescription !== undefined) {
    if (typeof newDescription !== "string" || newDescription.length > 5000) {
      return res.status(400).json({ projectUpdated: false });
    }

    projectUpdates.description = newDescription;
  }

  if (newColor !== undefined) {
    if (typeof newColor !== "string" || newColor.length > 50) {
      return res.status(400).json({ projectUpdated: false });
    }

    projectUpdates.color = newColor;
  }

  if (NewNumberOfPomodoros !== undefined) {
    if (
      (typeof NewNumberOfPomodoros !== "number" &&
        typeof NewNumberOfPomodoros !== "string") ||
      String(NewNumberOfPomodoros).trim() === ""
    ) {
      return res.status(400).json({ projectUpdated: false });
    }

    NewNumberOfPomodoros = Number(NewNumberOfPomodoros);

    if (
      !Number.isSafeInteger(NewNumberOfPomodoros) ||
      NewNumberOfPomodoros < 1
    ) {
      return res.status(400).json({ projectUpdated: false });
    }

    projectUpdates.numberOfPomodoros = NewNumberOfPomodoros;
  }

  if (newCurrentNumberOfPomodoros !== undefined) {
    if (
      (typeof newCurrentNumberOfPomodoros !== "number" &&
        typeof newCurrentNumberOfPomodoros !== "string") ||
      String(newCurrentNumberOfPomodoros).trim() === ""
    ) {
      return res.status(400).json({ projectUpdated: false });
    }

    newCurrentNumberOfPomodoros = Number(newCurrentNumberOfPomodoros);

    if (
      !Number.isSafeInteger(newCurrentNumberOfPomodoros) ||
      newCurrentNumberOfPomodoros < 0
    ) {
      return res.status(400).json({ projectUpdated: false });
    }

    projectUpdates.completedPomodoros = newCurrentNumberOfPomodoros;
  }

  const targetPomodoros =
    projectUpdates.numberOfPomodoros ??
    Number(existingProject.numberOfPomodoros);

  const completedPomodoros =
    projectUpdates.completedPomodoros ??
    Number(existingProject.completedPomodoros);

  if (targetPomodoros < completedPomodoros) {
    return res.json({ tooLow: true });
  }

  if (Object.keys(projectUpdates).length === 0) {
    return res.status(400).json({ projectUpdated: false });
  }

  const result = await db.collection("projects").updateOne(projectFilter, {
    $set: projectUpdates,
  });

  return res.json({
    projectUpdated: result.matchedCount === 1,
  });
});

app.delete("/api/projects", async (req, res) => {
  let { currentProject } = req.body ?? {};

  if (!req.session.userId) {
    return res.status(401).json({ projectDeleted: false });
  }

  if (
    typeof currentProject?._id !== "string" ||
    !ObjectId.isValid(currentProject._id)
  ) {
    return res.status(400).json({ projectDeleted: false });
  }

  const result = await db.collection("projects").deleteOne({
    _id: new ObjectId(currentProject._id),
    userid: new ObjectId(req.session.userId),
  });

  if (result.deletedCount !== 1) {
    return res.status(404).json({ projectDeleted: false });
  }

  return res.json({ projectDeleted: true });
});

app.post("/api/logout", (req, res) => {
  req.session.destroy((err) => {
    if (err) {
      return res.status(500).json({
        error: "Logout failed",
      });
    }

    res.clearCookie("pomodoro.sid", sessionCookieOptions);

    return res.json({
      loggedIn: false,
    });
  });
});

app.get("/api/settings", async (req, res) => {
  if (req.session.userId) {
    const settings = await db
      .collection("settings")
      .findOne({ userid: new ObjectId(req.session.userId) });
    return res.json(settings);
  }
  return res.json([]);
});

app.post("/api/settings", async (req, res) => {
  let { chosenSound, breakLong } = req.body ?? {};

  if (!req.session.userId) {
    return res.status(401).json({ settingsUpdated: false });
  }

  const allowedSounds = ["ding", "piano", "sam", "kino"];

  if (typeof chosenSound !== "string" || !allowedSounds.includes(chosenSound)) {
    return res.status(400).json({ settingsUpdated: false });
  }

  if (typeof breakLong !== "boolean") {
    return res.status(400).json({ settingsUpdated: false });
  }

  const result = await db.collection("settings").updateOne(
    {
      userid: new ObjectId(req.session.userId),
    },
    {
      $set: { chosenSound, breakLong },
    },
  );

  if (result.matchedCount !== 1) {
    return res.status(404).json({ settingsUpdated: false });
  }

  return res.json({
    chosenSound: chosenSound,
    breakLong: breakLong,
    settingsUpdated: true,
  });
});

app.use("/api", (req, res) => {
  return res.status(404).json({
    error: "Endpoint not found.",
  });
});

app.use((err, req, res, next) => {
  if (res.headersSent) {
    return next(err);
  }

  if (err.code === 11000) {
    console.warn("Duplicate database value rejected");

    return res.status(409).json({
      duplicateValue: true,
      usernameExists: Boolean(err.keyPattern?.username),
      emailExists: Boolean(err.keyPattern?.email),
      accountCreated: false,
      valueUpdated: false,
    });
  }

  if (err.type === "entity.parse.failed") {
    return res.status(400).json({
      error: "Invalid JSON.",
    });
  }

  if (err.type === "entity.too.large") {
    return res.status(413).json({
      error: "Request too large.",
    });
  }

  console.error("Internal server error", {
    time: new Date().toISOString(),
    method: req.method,
    type: err.name,
  });

  return res.status(500).json({
    error: "Internal server error.",
  });
});

console.log("Server connected to MongoDB. So far so donuts!");

app.listen(3001, "127.0.0.1", () => {
  console.log("Server running on 127.0.0.1:3001");
});
