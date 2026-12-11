import { useContext, useState, useEffect, useRef } from "react";
import { AuthContext } from "../context/AuthContext";
import playSound from "../helpers/playSound.js";
import { stopSound } from "../helpers/playSound.js";
import { update } from "../helpers/update.js";
import { useNavigate } from "react-router-dom";

function SmallSettingsCard({
  openSetting,
  chosenSound,
  setchosenSound,
  breakLong,
  setBreakLong,
  oldPassword,
  setOldPassword,
  newPassword,
  deleteAccount,
}) {
  const startTestButtonText = "Test Sound";
  const testButton = useRef(null);
  const [testButtonText, setTestButtonText] = useState(startTestButtonText);
  const [testButtonStarted, setTestButtonStarted] = useState(false);

  if (openSetting === "sound") {
    let testSounds = {
      one: chosenSound + "Pm",
      two: chosenSound + "Break",
    };

    async function soundPlaying() {
      if (testButtonStarted === true) {
        stopSound();
      }
      setTestButtonStarted(true);
      setTestButtonText("Sound of completed Pomodoro");
      await playSound(testSounds.one, testButton.current);
      setTestButtonText("Sound of completed Break");
      await playSound(testSounds.two, testButton.current);
      setTestButtonText(startTestButtonText);
      setTestButtonStarted(false);
    }

    return (
      <div className="smallSettingsCard">
        <h4>Which set of sounds would you prefer?</h4>
        <div className="soundcChoises">
          <button
            className={
              chosenSound === "ding"
                ? "underlineableButton selected"
                : "underlineableButton"
            }
            onClick={() => setchosenSound("ding")}>
            Ding
          </button>
          <button
            className={
              chosenSound === "piano"
                ? "underlineableButton selected"
                : "underlineableButton"
            }
            onClick={() => setchosenSound("piano")}>
            Piano
          </button>
          <button
            className={
              chosenSound === "sam"
                ? "underlineableButton selected"
                : "underlineableButton"
            }
            onClick={() => setchosenSound("sam")}>
            MS Sam
          </button>
          <button
            className={
              chosenSound === "kino"
                ? "underlineableButton selected"
                : "underlineableButton"
            }
            onClick={() => setchosenSound("kino")}>
            Absolute Kino
          </button>
        </div>
        <div className="testButtonArea">
          <button
            ref={testButton}
            className="testButton"
            onClick={() => soundPlaying()}>
            {testButtonText}
          </button>
        </div>
      </div>
    );
  }

  if (openSetting === "break") {
    return (
      <div className="smallSettingsCard">
        <div className="breakChoiseText">
          <h4>Include a long break or nah?</h4>
          <p>(This option gives you a break of 15 minutes every 4 Pomodoros)</p>
        </div>
        <div className="breakChoise">
          <p className="yes">Yes</p>
          <input
            className="breakBox"
            type="checkbox"
            checked={breakLong}
            onChange={(event) => setBreakLong(event.target.checked)}
          />
          <p className="no">No</p>
        </div>
      </div>
    );
  }

  let passwordTextStartChoise = "";

  if (openSetting === "delete") {
    passwordTextStartChoise = "delete your account";
  } else {
    passwordTextStartChoise = `change your ${openSetting}`;
  }

  const passwordTextStart = `In order to ${passwordTextStartChoise}, you must first enter your current password
  `;

  const [passwordText, setpasswordText] = useState(passwordTextStart);
  const [inputStep, setInputStep] = useState("password");
  const [passwordTextColor, setPasswordTextColor] = useState("black");
  const [shakeCount, setShakeCount] = useState(0);
  const [code, setCode] = useState("");
  const [newValue, setNewValue] = useState("");

  useEffect(() => {
    const navigation = performance.getEntriesByType("navigation")[0];

    async function reloadCheck() {
      if (navigation.type === "reload") {
        const data = await update({ cancelAuth: true }, "PATCH", "user");
      }
    }
    reloadCheck();
  }, []);

  const values = {
    password: oldPassword,
    code: code,
    newValue: newValue,
    newEmailCode: code,
  };

  const setters = {
    password: setOldPassword,
    code: setCode,
    newValue: setNewValue,
    newEmailCode: setCode,
  };

  const inputTypes = {
    password: "password",
    code: "text",
    newValue: openSetting === "password" ? "password" : "text",
    newEmailCode: "text",
  };

  const placeholders = {
    password: "Password",
    code: "Code",
    newValue: `New ${openSetting}`,
    newEmailCode: "Verification code",
  };

  let send = values.password;
  if (inputStep === "code") {
    send = values.code;
  }
  if (inputStep === "newValue") {
    send = values.newValue;
  }

  let [hideInput, setHideInput] = useState(false);
  let [buttonUpdate, setButtonUpdate] = useState(false);

  const [timerMessage, setTimerMessage] = useState(false);

  const [expiredCodeTime, setExpiredCodeTime] = useState(10);

  useEffect(() => {
    if (!timerMessage) return;

    const timer = setInterval(() => {
      setExpiredCodeTime((previous) => Math.max(0, previous - 1));
    }, 60000);

    return () => clearInterval(timer);
  }, [timerMessage]);

  let [codeExpiredIndicator, setCodeExpiredIndicator] = useState(false);

  useEffect(() => {
    if (codeExpiredIndicator) {
      setInputStep("password");
      setOldPassword("");
      setpasswordText(
        "Your code has expired. Please start over by entering your password.",
      );
    }
  }, [codeExpiredIndicator]);

  async function theUpdater() {
    function restart(text) {
      setInputStep("password");
      setOldPassword("");
      setCode("");
      setNewValue("");
      setTimerMessage(false);
      setPasswordTextColor("red");
      setpasswordText(text);
    }

    function success(text) {
      setHideInput(true);
      setButtonUpdate(true);
      setTimerMessage(false);
      setPasswordTextColor("black");
      setOldPassword("");
      setCode("");
      setNewValue("");
      setpasswordText(text);
    }

    function handleError(data) {
      if (
        data.expired ||
        data.sessionError ||
        data.authRequired ||
        data.maxAttempts === true
      ) {
        restart(
          "Your authorization has expired or been cancelled. Please start again.",
        );
        return true;
      }

      if (data.loggedIn === false) {
        restart("Please log in again.");
        return true;
      }

      if (data.rateLimited) {
        setpasswordText("Too many requests. Please try again later.");
        return true;
      }

      if (data.emailError) {
        setpasswordText("The verification email could not be sent.");
        return true;
      }

      if (data.incorrectCode) {
        setPasswordTextColor("red");
        setpasswordText(
          `Wrong code! Attempt (${data.attempts}/${data.maxAttempts})`,
        );
        return true;
      }

      if (data.currentValue) {
        setpasswordText(`That's already your ${openSetting}`);
        return true;
      }

      if (data.usernameExists) {
        setpasswordText("That username is already in use.");
        return true;
      }

      if (data.emailExists) {
        setpasswordText("That email address is already in use.");
        return true;
      }

      if (data.wrongCharacters) {
        setpasswordText(`Please enter a valid ${openSetting}.`);
        return true;
      }

      if (data.invalidPassword) {
        setpasswordText("Your password must contain 8–128 characters.");
        return true;
      }

      return false;
    }

    try {
      setPasswordTextColor("black");

      if (inputStep === "password") {
        const data = await update(
          {
            oldPassword,
            purpose: openSetting,
          },
          "PATCH",
          "user",
        );

        if (handleError(data)) return;

        if (data.codeSent === true) {
          setOldPassword("");
          setCode("");
          setInputStep("code");

          setpasswordText(
            "Correct! Please check your email for a verification code.",
          );

          setExpiredCodeTime(Math.ceil((data.expiresAt - Date.now()) / 60000));

          setCodeExpiredIndicator(false);
          setTimerMessage(true);
        } else {
          setPasswordTextColor("red");
          setShakeCount((prev) => prev + 1);
          setpasswordText(
            data.incorrectPassword
              ? "Wrong password!"
              : "Something went wrong.",
          );
        }

        return;
      }

      if (inputStep === "code") {
        const data = await update(
          {
            purpose: openSetting,
            codeEntered: true,
            emailCodeInput: code,
          },
          "PATCH",
          "user",
        );

        if (handleError(data)) return;

        if (data.codeVerified === true) {
          setTimerMessage(false);
          setCode("");

          if (openSetting === "delete") {
            setInputStep("delete");

            setpasswordText("Are you sure you want to delete your account?");
          } else {
            setInputStep("newValue");

            setpasswordText(`Correct! Please choose your new ${openSetting}.`);
          }
        } else {
          setpasswordText("Something went wrong.");
        }

        return;
      }

      if (inputStep === "newValue") {
        if (newValue === "") {
          setpasswordText("Ya gotta write somethin' in there, dude");
          return;
        }

        const changedValues = {
          username: "newUsername",
          email: "newEmail",
          password: "newPassword",
        };

        const data = await update(
          {
            purpose: openSetting,
            [changedValues[openSetting]]: newValue,
          },
          "PATCH",
          "user",
        );

        if (handleError(data)) return;

        if (data.newEmailCodeSent === true) {
          setCode("");
          setInputStep("newEmailCode");

          setpasswordText(
            "Please check your new email address for a verification code.",
          );

          setExpiredCodeTime(Math.ceil((data.expiresAt - Date.now()) / 60000));

          setTimerMessage(true);
          return;
        }

        if (data.valueUpdated === true) {
          success(`Your ${openSetting} has been changed.`);
        } else {
          setpasswordText("Something went wrong.");
        }

        return;
      }

      if (inputStep === "newEmailCode") {
        const data = await update(
          {
            purpose: "email",
            newEmailCode: code,
          },
          "PATCH",
          "user",
        );

        if (handleError(data)) return;

        if (data.valueUpdated === true) {
          success("Your email has been changed.");
        } else {
          setpasswordText("Something went wrong.");
        }

        return;
      }

      if (inputStep === "delete") {
        const data = await update({ deleteAccount: true }, "DELETE", "delete");

        if (handleError(data)) return;

        if (data.accountDeleted === true) {
          setInputStep("accountDeleted");
          success("Your account has been deleted");
        } else {
          setpasswordText("Something went wrong.");
        }
      }
    } catch (error) {
      console.error("Account operation failed:", error);
      setpasswordText("Something went wrong. Please try again.");
    }
  }

  let smallSettingsTitle = `Change your ${openSetting}`;
  let submitButtonText = "Submit";

  if (openSetting === "delete") {
    smallSettingsTitle = "Delete your account";

    if (inputStep === "delete") {
      submitButtonText = "Yes";
    }
  }

  return (
    <div className="smallSettingsCard">
      <p
        key={shakeCount}
        className={`passwordText ${passwordTextColor === "red" ? "error" : ""}`}>
        {passwordText}
        {(inputStep === "code" || inputStep === "newEmailCode") &&
          timerMessage &&
          !codeExpiredIndicator &&
          ` The code expires in ${expiredCodeTime} minute`}
        {(inputStep === "code" || inputStep === "newEmailCode") &&
          timerMessage &&
          expiredCodeTime > 1 &&
          !codeExpiredIndicator &&
          `s`}
        {(inputStep === "code" || inputStep === "newEmailCode") &&
          expiredCodeTime > 0 &&
          !codeExpiredIndicator &&
          "."}
      </p>

      <form
        className="inputAndButton"
        onSubmit={(event) => {
          event.preventDefault();
          theUpdater(values[inputStep]);
        }}>
        {inputStep !== "delete" &&
          inputStep !== "accountDeleted" &&
          !hideInput && (
            <input
              className="passwordCheckInput"
              type={inputTypes[inputStep]}
              placeholder={placeholders[inputStep]}
              value={values[inputStep]}
              onChange={(event) => setters[inputStep](event.target.value)}
            />
          )}

        {buttonUpdate !== true && (
          <button className="passwordCheckButton" type="submit">
            {submitButtonText}
          </button>
        )}
      </form>

      {buttonUpdate && <button onClick={() => location.reload()}>Ok!</button>}
    </div>
  );
}

function SettingsCard() {
  const navigate = useNavigate();
  const [chosenSound, setchosenSound] = useState("");
  const [breakLong, setBreakLong] = useState(false);
  const [oldPassword, setOldPassword] = useState("");

  async function submitSettings(event) {
    event.preventDefault();

    await update(
      {
        chosenSound,
        breakLong,
      },
      "POST",
      "settings",
    );
  }

  const [settings, setSettings] = useState(null);

  async function userSettings() {
    const data = await update(null, "GET", "settings");

    setSettings(data);
  }

  useEffect(() => {
    userSettings();
  }, []);

  useEffect(() => {
    if (settings) {
      setchosenSound(settings.chosenSound);
      setBreakLong(settings.breakLong);
    }
  }, [settings]);

  const { handleLogout } = useContext(AuthContext);

  const [accountSettingsOpen, setaccountSettingsOpen] = useState(false);
  const [pomodoroSettingsOpen, setpomodoroSettingsOpen] = useState(false);

  const [openSetting, setOpenSetting] = useState(null);

  let settingsCard;

  async function clickChecker(setting) {
    try {
      const data = await update({ cancelAuth: true }, "PATCH", "user");

      if (!data.authCancelled) return;

      setOldPassword("");

      setOpenSetting(openSetting === setting ? null : setting);
    } catch (error) {
      console.error("Could not reset authentication:", error);
    }
  }

  const accountSettingsProps = {
    openSetting: openSetting,
    oldPassword: oldPassword,
    setOldPassword: setOldPassword,
  };

  if (accountSettingsOpen === true) {
    settingsCard = (
      <>
        <button
          className="settingsBack"
          onClick={() => {
            setaccountSettingsOpen(false);
            setOpenSetting(null);
            setOldPassword("");
            update({ cancelAuth: true }, "PATCH", "user");
          }}>
          ← Back
        </button>

        <h2>Account settings</h2>

        <button onClick={() => clickChecker("username")}>
          Change username
        </button>

        {openSetting === "username" && (
          <SmallSettingsCard key={openSetting} {...accountSettingsProps} />
        )}

        <button onClick={() => clickChecker("email")}>Change email</button>

        {openSetting === "email" && (
          <SmallSettingsCard key={openSetting} {...accountSettingsProps} />
        )}

        <button onClick={() => clickChecker("password")}>
          Change password
        </button>

        {openSetting === "password" && (
          <SmallSettingsCard key={openSetting} {...accountSettingsProps} />
        )}

        <button
          className="accountDelete"
          onClick={() => clickChecker("delete")}>
          Delete account
        </button>

        {openSetting === "delete" && (
          <SmallSettingsCard key={openSetting} {...accountSettingsProps} />
        )}
      </>
    );
  } else if (pomodoroSettingsOpen === true) {
    settingsCard = (
      <>
        <button
          className="settingsBack"
          onClick={() => {
            setOpenSetting(null);
            setpomodoroSettingsOpen(false);
          }}>
          ← Back
        </button>

        <h2>Pomodoro settings</h2>

        <button
          className="expandableSetting"
          aria-expanded={openSetting === "sound"}
          onClick={() =>
            setOpenSetting(openSetting === "sound" ? null : "sound")
          }>
          Sound settings
          <span>{openSetting === "sound" ? "⌃" : "⌄"}</span>
        </button>

        {openSetting === "sound" && (
          <SmallSettingsCard
            key="sound"
            openSetting={openSetting}
            chosenSound={chosenSound}
            setchosenSound={setchosenSound}
          />
        )}

        <button
          className="expandableSetting"
          aria-expanded={openSetting === "break"}
          onClick={() =>
            setOpenSetting(openSetting === "break" ? null : "break")
          }>
          Break settings
          <span>{openSetting === "break" ? "⌃" : "⌄"}</span>
        </button>

        {openSetting === "break" && (
          <SmallSettingsCard
            key="break"
            openSetting={openSetting}
            breakLong={breakLong}
            setBreakLong={setBreakLong}
          />
        )}

        <div className="settingsDivider"></div>

        <button
          className="saveSettings"
          onClick={(event) => {
            submitSettings(event);
            setOpenSetting(null);
            setpomodoroSettingsOpen(false);
          }}>
          Save changes
        </button>

        <button
          className="discardSettings"
          onClick={() => {
            setOpenSetting(null);
            setchosenSound(settings.chosenSound);
            setBreakLong(settings.breakLong);
            setpomodoroSettingsOpen(false);
          }}>
          Discard changes
        </button>
      </>
    );
  } else {
    settingsCard = (
      <>
        <button onClick={() => setaccountSettingsOpen(true)}>
          Account settings
        </button>

        <button onClick={() => setpomodoroSettingsOpen(true)}>
          Pomodoro settings
        </button>

        <button
          className="logoutButton"
          onClick={async () => {
            await handleLogout();
            navigate("/", { replace: true });
          }}>
          Log out
        </button>
      </>
    );
  }

  return <div className="settingsDropdown">{settingsCard}</div>;
}

export default SettingsCard;
