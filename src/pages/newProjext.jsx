import { Link, useNavigate } from "react-router-dom";
import { update } from "../helpers/update";
import { use, useState } from "react";
import { colorPalette } from "../helpers/colorPalette.jsx";
import Quill from "../assets/quill.svg";
import Tomato from "../assets/tomato.svg";

export function NewProject() {
  const navigate = useNavigate();
  let startTitle = "Choose a title for your project";
  let [title, SetTitle] = useState(startTitle);

  const [createdProjectId, setCreatedProjectId] = useState(null);

  let inputStepStart = "title";
  let [inputStep, setInputStep] = useState(inputStepStart);

  let userInputStart = "";
  let [userInput, setUserInput] = useState(userInputStart);

  let chosenTitleStart = "";
  let [chosenTitle, setChosenTitle] = useState(chosenTitleStart);
  let chosenDescriptionStart = "";
  let [chosenDescription, setChosenDescription] = useState(
    chosenDescriptionStart,
  );
  let chosenColorStart = "";
  let [chosenColor, setChosenColor] = useState(chosenColorStart);
  let chosenNumberOfPomodorosStart = null;
  let [chosenNumberOfPomodoros, setchosenNumberOfPomodoros] = useState(
    chosenNumberOfPomodorosStart,
  );
  let [chosenMilestone, setChosenMilestone] = useState(null);
  let [noMilestone, setNoMilestone] = useState(false);

  let card = (
    <div className="newProjectCard">
      <h3>{title}</h3>
      <div
        className={`inputAndButtonNewProject ${
          inputStep === "color" ? "colorStep" : ""
        } ${inputStep === "review" ? "reviewStep" : ""}
  ${inputStep === "done" ? "doneStep" : ""}`}>
        <input
          className="newProjectInput"
          type={inputStep === "numberOfPomodoros" ? "number" : "text"}
          placeholder="Title"
          onChange={(event) => setUserInput(event.target.value)}
        />
        {inputStep === "review" && (
          <div className="reviewSettings">
            <p className="showTitle">
              Title:
              <span className="chosenValue">{chosenTitle}</span>
            </p>
            <p className="showDesription">
              Description:
              <span className="chosenValue">{chosenDescription}</span>
            </p>
            <p className="showColor">
              Color: <span className="chosenValue">{chosenColor}</span>
            </p>
            <p className="showNumberofPomodoros">
              Number of Pomodoros:
              <span className="chosenValue">{chosenNumberOfPomodoros}</span>
            </p>
            <p className="showChosenMilestone">
              Milestone:<span className="chosenValue">{chosenMilestone}</span>
            </p>
          </div>
        )}
        {inputStep === "color" && colorPalette(setChosenColor)}
        {inputStep === "done" && (
          <img src={Tomato} alt="A tomato plant in a pot" />
        )}
        <button
          onClick={async () => {
            if (inputStep === "done") {
              navigate(
                `/project/${createdProjectId}/${chosenTitle.replaceAll(" ", "_")}`,
              );
              return;
            }

            if (
              userInput === "" &&
              inputStep !== "description" &&
              inputStep !== "review" &&
              inputStep !== "color" &&
              inputStep !== "milestone"
            ) {
              SetTitle("Ya gotta choose somethin' dude!");
            } else {
              if (inputStep === "title") {
                setChosenTitle(userInput);
                document.getElementsByClassName(
                  "newProjectInput",
                )[0].placeholder = "Description";
                setInputStep("description");
                SetTitle("Do you want a description for your project?");
              }

              if (inputStep === "description") {
                if (userInput === "") {
                  setChosenDescription("Yeah, I didn't choose no descrip'");
                } else {
                  setChosenDescription(userInput);
                }
                document.getElementsByClassName(
                  "newProjectInput",
                )[0].style.visibility = "hidden";
                setInputStep("color");
                SetTitle("What color do you want for your project?");
              }

              if (inputStep === "color") {
                if (!chosenColor) {
                  SetTitle("Ya gotta choose a color, dude!");
                  return;
                }

                document.getElementsByClassName(
                  "newProjectInput",
                )[0].placeholder = "Number of Pomodoros";

                setInputStep("numberOfPomodoros");
                SetTitle("How many Pomodoros do you want for this project?");

                document.getElementsByClassName(
                  "newProjectInput",
                )[0].style.visibility = "visible";
              }

              if (inputStep === "numberOfPomodoros") {
                document.getElementsByClassName(
                  "newProjectInput",
                )[0].placeholder = "Milestone";
                setchosenNumberOfPomodoros(userInput);
                setInputStep("milestone");
                SetTitle(
                  "Would you like to add a first milestone to your project?",
                );
              }

              if (inputStep === "milestone") {
                if (userInput !== "") {
                  setChosenMilestone(userInput);
                  setNoMilestone(false);
                } else {
                  setChosenMilestone("No milestone added");
                  setNoMilestone(true);
                }
                document.getElementsByClassName(
                  "newProjectInput",
                )[0].style.visibility = "hidden";
                setInputStep("review");
                SetTitle("You fine with these settings?");
              }

              if (inputStep === "review") {
                const data = await update(
                  {
                    chosenTitle,
                    chosenDescription,
                    chosenColor,
                    chosenNumberOfPomodoros,
                    chosenMilestone,
                    noMilestone,
                  },
                  "POST",
                  "projects",
                );

                if (data.projectedAdded) {
                  setCreatedProjectId(data.projectId);
                  setInputStep("done");
                  SetTitle("Your project was added!");
                } else {
                  SetTitle("Something went wrong...");
                }
              }

              document.getElementsByClassName("newProjectInput")[0].value = "";
              setUserInput("");
            }
          }}>
          {inputStep === "review"
            ? "Create Project"
            : inputStep === "done"
              ? "Go to project"
              : "Next"}
        </button>
      </div>
    </div>
  );

  return (
    <>
      <h2 className="newProjectTitle">Create a new Project!</h2>
      {card}
      <div className="linkAndPic">
        <Link to="/" className="getBackLink">
          ← Get back
        </Link>
        <img src={Quill} alt="A quill in an ink jar" />
      </div>
    </>
  );
}
