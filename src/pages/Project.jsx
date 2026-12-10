import { Link, useParams } from "react-router-dom";
import { useState, useEffect } from "react";
import { update } from "../helpers/update.js";
import Timer from "../components/timer";
import tomatoImage from "../assets/tomato_in_window.svg";
import WindowBackground from "../components/windowBackground.jsx";

export function Project() {
  const { name, id } = useParams();

  const [timerMode, setTimerMode] = useState("idle");

  const [currentProject, setCurrentProject] = useState(null);
  const [milestoneData, setMilestoneData] = useState();

  async function getProject() {
    const data = await update(null, "GET", "projects");

    setCurrentProject(data.find((project) => project._id === id));
  }

  async function getId() {
    setMilestoneData(await update(null, "GET", `milestones/${id}`));
  }

  useEffect(() => {
    getProject();
    getId();
  }, [id]);

  if (!currentProject) {
    return <p>Loading project...</p>;
  }

  return (
    <>
      <div
        className="projectBody"
        style={{ "--project-color": currentProject.color }}>
        <h1>{currentProject.name}</h1>

        <div className={`projectMain ${timerMode !== "idle" ? "active" : ""}`}>
          <div className="projectDescriptionAndMilestone projectCard">
            <div className="projectDescription">
              <h3>Description</h3>
              <p>{currentProject.description}</p>
            </div>

            <div className="descriptionMilestoneDivider"></div>

            <div className="projectMilestone">
              {milestoneData?.currentMilestone && (
                <>
                  <h3>Current milestone</h3>
                  <p>{milestoneData.currentMilestone.title}</p>
                </>
              )}

              {milestoneData?.currentMilestone === null && (
                <p>No current milestone</p>
              )}
            </div>
          </div>

          <div className="windowPic">
            <div className="windowScene">
              <img
                className="tomatoWindow"
                src={tomatoImage}
                alt="A hand drawn picture of a tomato plant in a pot on a window sill"
              />

              <WindowBackground active={timerMode !== "idle"} />
            </div>
          </div>

          <div className="projectTimer projectCard">
            <Timer
              key={id}
              currentProject={currentProject}
              onModeChange={setTimerMode}
            />
          </div>
        </div>

        <div className="projectLink">
          <Link className="getBackLink" to="/">
            ← Get back
          </Link>
        </div>
      </div>
    </>
  );
}
