import { Router } from "express";
import { rateLimit } from "express-rate-limit";

const contactAddress = "contact@tionsity.dev";

const limiterOptions = {
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    success: false,
    rateLimited: true,
    message: "Too many requests. Please try again later.",
  },
};

const contactLimiter = rateLimit({
  ...limiterOptions,
  windowMs: 15 * 60 * 1000,
  limit: 3,
});

const contactEmailLimiter = rateLimit({
  ...limiterOptions,
  windowMs: 24 * 60 * 60 * 1000,
  limit: 2,
  keyGenerator: (req) => req.contact.email.toLowerCase(),
});

const contactGlobalLimiter = rateLimit({
  ...limiterOptions,
  windowMs: 24 * 60 * 60 * 1000,
  limit: 15,
  keyGenerator: () => "contact-global",
});

function validateContact(req, res, next) {
  const { name, email, title = "", message } = req.body ?? {};

  if (
    typeof name !== "string" ||
    typeof email !== "string" ||
    typeof title !== "string" ||
    typeof message !== "string"
  ) {
    return res.status(400).json({
      success: false,
      message: "Invalid input.",
    });
  }

  const contact = {
    name: name.trim(),
    email: email.trim(),
    title: title.trim(),
    message: message.trim(),
  };

  if (
    !contact.name ||
    contact.name.length > 100 ||
    contact.email.length > 254 ||
    !/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(contact.email) ||
    contact.title.length > 150 ||
    !contact.message ||
    contact.message.length > 5000
  ) {
    return res.status(400).json({
      success: false,
      message: "Please check your information.",
    });
  }

  req.contact = contact;
  next();
}

export function createContactRouter(resend) {
  const router = Router();

  router.post(
    "/",
    contactLimiter,
    validateContact,
    contactEmailLimiter,
    contactGlobalLimiter,
    async (req, res) => {
      const { name, email, title, message } = req.contact;

      const notification = await resend.emails.send({
        from: `Tionsity <${contactAddress}>`,
        to: contactAddress,
        replyTo: email,
        subject: "New message from tionsity.dev",
        text: `
Name: ${name}
Email: ${email}
Title: ${title || "No title"}

Message:

${message}
        `.trim(),
      });

      if (notification.error || !notification.data) {
        console.error("Contact message failed");

        return res.status(502).json({
          success: false,
          message: "Unable to send your message. Please try again.",
        });
      }

      let confirmationSent = false;

      try {
        const confirmation = await resend.emails.send({
          from: `Simon at Tionsity <${contactAddress}>`,
          to: email,
          subject: "Thank you for contacting me!",
          html: `
    <h2>Thank you for contacting me!</h2>

    <p>I'll get back to you in a jiffy.</p>

    <p>
      Why not play some
      <a href="https://tionsity.dev/snake_with_buttons/">
        Snake With Buttons
      </a>
      while you wait?
    </p>

    <p>
      Best regards,<br>
      Simon
    </p>

    <a href="https://tionsity.dev">Tionsity</a>
  `,
        });

        confirmationSent = Boolean(confirmation.data && !confirmation.error);
      } catch {
        console.error("Contact confirmation failed");
      }

      return res.status(200).json({
        success: true,
        confirmationSent,
        message: "Your message has been sent!",
      });
    },
  );

  return router;
}
