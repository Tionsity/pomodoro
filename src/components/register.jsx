import { useState } from "react";
import { update } from "../helpers/update.js";

export function useRegister(emailInput, usernameInput, password, codeInput) {
  const [inputStep, setInputStep] = useState("choose");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();

    if (submitting) return;

    setSubmitting(true);

    try {
      const values = {
        usernameInput,
        emailInput,
        password,
        codeInput,
        inputStep,
      };

      const data = await update(values, "POST", "check-user");

      if (data.rateLimited) {
        alert("Too many attempts. Please try again later.");
        return;
      }

      if (inputStep === "choose") {
        if (data.validUsername === false) {
          alert(
            "Your account name must contain 1–30 characters (A-Z, 0-9 and _)",
          );
        } else if (data.validEmail === false) {
          alert("Please enter a valid e-mail address.");
        } else if (data.validPassword === false) {
          alert("Your password must contain 8–128 characters.");
        } else if (data.usernameExists && data.emailExists) {
          alert("Ya gotta change both e-mail and username");
        } else if (data.usernameExists) {
          alert("There is already a user with that username");
        } else if (data.emailExists) {
          alert("This e-mail address is already in use");
        } else if (data.codeSent === true) {
          setInputStep("code");
        } else if (data.emailError) {
          alert("The verification e-mail could not be sent.");
        } else {
          alert("Something went wrong");
        }
      } else if (inputStep === "code") {
        if (data.expired) {
          alert("Your code has expired. Please start again.");
          location.reload();
        } else if (data.maxAttempts === true) {
          alert("Too many incorrect attempts. Please start again.");
          location.reload();
        } else if (data.registrationChanged) {
          alert("Your registration details have changed. Please start again.");
          location.reload();
        } else if (data.wrongCode) {
          alert(`Wrong code! ${data.remainingAttempts} attempts remaining.`);
        } else if (data.accountCreated) {
          alert("Your account was created");
          location.reload();
        } else if (data.usernameExists || data.emailExists) {
          alert("Your username or e-mail address is already in use.");
          location.reload();
        } else {
          alert("Something went wrong");
        }
      }
    } catch (error) {
      console.error("Registration failed:", error);
      alert("Something went wrong. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return { handleSubmit, inputStep };
}

export default useRegister;
