import { rateLimit } from "express-rate-limit";

function createLimiter(windowMs, limit) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: {
      rateLimited: true,
      message: "Too many requests. Please try again later.",
    },
  });
}

export const apiLimiter = createLimiter(60 * 1000, 120);

export const loginLimiter = createLimiter(15 * 60 * 1000, 10);

export const registrationLimiter = createLimiter(15 * 60 * 1000, 20);

export const accountLimiter = createLimiter(15 * 60 * 1000, 30);

const emailRequests = new Map();

let totalEmailRequests = 0;

const emailWindow = 60 * 60 * 1000;

setInterval(() => {
  emailRequests.clear();
  totalEmailRequests = 0;
}, emailWindow).unref();

export function allowEmail(email) {
  const key = email.trim().toLowerCase();
  const requests = emailRequests.get(key) ?? 0;

  if (requests >= 5 || totalEmailRequests >= 50) {
    return false;
  }

  emailRequests.set(key, requests + 1);
  totalEmailRequests++;

  return true;
}

export const usernameLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: "draft-8",
  legacyHeaders: false,

  skip: (req) => {
    return (
      typeof req.body?.usernameInput !== "string" ||
      !/^[a-zA-Z0-9_]{1,30}$/.test(req.body.usernameInput)
    );
  },

  keyGenerator: (req) => {
    return req.body.usernameInput.toLowerCase();
  },

  message: {
    rateLimited: true,
    loginSuccessful: false,
    message: "Too many login attempts. Please try again later.",
  },
});
