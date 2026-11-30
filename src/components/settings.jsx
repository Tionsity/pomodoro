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
  };

  const setters = {
    password: setOldPassword,
    code: setCode,
    newValue: setNewValue,
  };

  const inputTypes = {
    password: "password",
    code: "text",
  };

  const placeholders = { password: "Password", code: "Code" };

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
  const [checkExpiery, setCheckExpiery] = useState(false);

  const [expiredCodeTime, setExpiredCodeTime] = useState(10);
  useEffect(() => {
    console.log("expiredCodeTime CHANGED:", expiredCodeTime);
  }, [expiredCodeTime]);
  async function message(correct, input, data) {
    const userData = await update(null, "GET", "me");
    const userEmail = userData.email;
    let userEmailDotNumber = userEmail.indexOf(".");
    let userEmailLastCharactersNumber =
      userEmail.length - userEmailDotNumber - 1;
    let userEmailMasked =
      userEmail[0] +
      "*".repeat(5) +
      "@" +
      "*".repeat(5) +
      "." +
      userEmail.slice(-userEmailLastCharactersNumber);

    setExpiredCodeTime(
      Math.floor((data.expiresAt - Date.now()) / 1000 / 60) + 1,
    );
    const timeleft = setInterval(() => {
      setExpiredCodeTime((time) => time - 1);
    }, 60000);
    const timeLeft = Math.floor((data.expiresAt - Date.now()) / 1000 / 60) + 1;
    setExpiredCodeTime(timeLeft);
    setPasswordTextColor("black");
    if (input === "") {
      setpasswordText(`Uhm, you wanna actually write your ${inputStep}, bud?`);
    } else if (!correct) {
      setpasswordText(`Wrong ${inputStep}!`);
      setPasswordTextColor("red");
      setShakeCount((prev) => prev + 1);
    } else {
      setTimerMessage(true);
      setpasswordText(
        `Correct! Please check your email (${userEmailMasked}) for a verification code and enter it.`,
      );
      submitButtonText = "Start again";
      if (inputStep === "code") {
        setTimerMessage(false);
        if (openSetting === "delete") {
          setpasswordText("Are you sure you want to delete your account?");
        } else {
          setpasswordText(`Correct! Please choose your new ${openSetting}.`);
        }
      }
      if (inputStep === "newValue" || inputStep === "accountDeleted") {
        setHideInput(true);
        setButtonUpdate(true);
        if (inputStep === "newValue") {
          if (newValue !== "") {
            setpasswordText(`And ye ${openSetting} has been changed.`);
          }
          if (inputStep === "accountDeleted") {
            setpasswordText("Your account has been deleted");
          }
        }
      }
    }
  }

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

  async function theUpdater(oldValueInput) {
    let changedValue;
    if (openSetting === "password") {
      changedValue = "newPassword";
    }
    if (openSetting === "username") {
      changedValue = "newUsername";
    }
    if (openSetting === "email") {
      changedValue = "newEmail";
    }

    if (inputStep === "password") {
      setCodeExpiredIndicator(false);
      const data = await update({ oldPassword }, "PATCH", "user");

      if (data.codeSent === true) {
        setCodeExpiredIndicator(false);
        setInputStep("code");
        setTimeout(() => {
          setCheckExpiery(true);
        }, 600000);
        if (checkExpiery && !data.codeVerified) {
          setCodeExpiredIndicator(true);
        }
      }
      message(data.codeSent, send, data);
    }
    if (inputStep === "code") {
      const data = await update(
        {
          oldPassword,
          codeEntered: true,
          emailCodeInput: code,
        },
        "PATCH",
        "user",
      );
      if (data.expired) {
        setInputStep("password");
        setCode("");
        setpasswordText("The code has expired. Please start again.");
      }
      if (data.incorrectCode) {
        if (data.attempts >= data.maxAttempts) {
          setInputStep("password");
          setCode("");
          setpasswordText(
            "Too many attempts. Please start from the beginning by entering your current password.",
          );
        } else {
          setpasswordText(
            `Wrong code! Attempt (${data.attempts}/${data.maxAttempts})`,
          );
        }
      } else {
        message(data.codeVerified, send, data);
        if (data.codeVerified === true) {
          if (openSetting === "delete") {
            setInputStep("delete");
          } else {
            setInputStep("newValue");
          }
        }
      }
    }
    if (inputStep === "newValue") {
      if (newValue === "") {
        setpasswordText(`Ya gotta write somethin' in there, dude`);
      } else {
        const data = await update(
          {
            [changedValue]: newValue,
          },
          "PATCH",
          "user",
        );

        if (data.currentValue) {
          setpasswordText(`That's already your ${openSetting}`);
        } else {
          setpasswordText(`And ye ${openSetting} has been changed.`);
          document.getElementsByClassName(
            "passwordCheckInput",
          )[0].style.visibility = "hidden";
          setButtonUpdate(true);
        }
      }
    }
    if (inputStep === "delete") {
      const data = await update({ deleteAccount: true }, "DELETE", "delete");
      if (data.accountDeleted) {
        setInputStep("accountDeleted");
        setHideInput(true);
        setButtonUpdate(true);
        setpasswordText("Your account has been deleted");
      }
      if (data.accountDeleted === false) {
        setpasswordText("Something went wrong. Please try again later.");
      }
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
        {inputStep === "code" &&
          timerMessage &&
          !codeExpiredIndicator &&
          `The code expires in ${expiredCodeTime} minute`}
        {inputStep === "code" &&
          timerMessage &&
          expiredCodeTime > 1 &&
          !codeExpiredIndicator &&
          `s`}
        {inputStep === "code" &&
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
    const response = await fetch("http://localhost:3001/api/settings", {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        chosenSound,
        breakLong,
      }),
    });
  }
  const [settings, setSettings] = useState(null);

  async function userSettings() {
    const response = await fetch("http://localhost:3001/api/settings", {
      credentials: "include",
    });
    const data = await response.json();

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

  function clickChecker(setting) {
    function inputReset() {
      setOldPassword("");
    }
    if (openSetting === setting) {
      setOpenSetting(null);
      inputReset();
      async function reset() {
        const data = await update({ cancelAuth: true }, "PATCH", "user");
      }
      reset();
    } else {
      setOpenSetting(setting);
      inputReset();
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
          <SmallSettingsCard {...accountSettingsProps} />
        )}

        <button onClick={() => clickChecker("email")}>Change email</button>

        {openSetting === "email" && (
          <SmallSettingsCard {...accountSettingsProps} />
        )}

        <button onClick={() => clickChecker("password")}>
          Change password
        </button>

        {openSetting === "password" && (
          <SmallSettingsCard {...accountSettingsProps} />
        )}

        <button
          className="accountDelete"
          onClick={() => clickChecker("delete")}>
          Delete account
        </button>

        {openSetting === "delete" && (
          <SmallSettingsCard {...accountSettingsProps} />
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
