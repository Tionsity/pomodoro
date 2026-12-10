import { Link, useNavigate } from "react-router-dom";
import { useContext, useState, useEffect } from "react";
import { AuthContext } from "../context/AuthContext";
import { update } from "../helpers/update.js";
import { DashboardSettingsCard } from "../components/dashboardSettingsCard.jsx";
import Tomato from "../assets/tomato.svg";
import Computer from "../assets/computer.svg";
import NewTab from "../assets/new_tab.svg";

export default function Dashboard() {
  const navigate = useNavigate();
  const [closingSettings, setClosingSettings] = useState(false);
  const [projectPage, setProjectPage] = useState(0);
  const [projectsPerPage, setProjectsPerPage] = useState(
    window.innerWidth <= 900 ? 2 : 3,
  );
  const [projects, setProjects] = useState([]);
  const { loggedIn } = useContext(AuthContext);
  let mainArea;

  async function showProjects() {
    const showData = await update(null, "GET", "projects");
    setProjects(showData);
  }

  useEffect(() => {
    showProjects();
  }, []);

  useEffect(() => {
    const mediaQuery = window.matchMedia("(max-width: 900px)");

    function handleResize() {
      setProjectsPerPage(mediaQuery.matches ? 2 : 3);
      setProjectPage(0);
      setSettings(false);
    }

    mediaQuery.addEventListener("change", handleResize);

    return () => {
      mediaQuery.removeEventListener("change", handleResize);
    };
  }, []);

  let settingsStart = false;
  let [settings, setSettings] = useState(settingsStart);

  let showProjectStart = {};
  let [showProject, setShowProject] = useState(showProjectStart);

  let currentProjectChange;

  const projectList = projects
    .slice(projectPage * projectsPerPage, (projectPage + 1) * projectsPerPage)
    .map((project) => {
      const total = Number(project.numberOfPomodoros);
      const completed = Number(project.completedPomodoros ?? 0);

      const progress = total > 0 ? Math.min(100, (completed / total) * 100) : 0;
      return (
        <div
          className="projectCard"
          id={project._id}
          key={project._id}
          style={{ "--project-color": project.color }}>
          <div className="projectInfo">
            <Link
              to={`/project/${project._id}/${project.name.replaceAll(" ", "_")}`}>
              <span className="projektNameTitle">{project.name} →</span>
            </Link>
            <p>{project.description}</p>
          </div>

          <div className="projectButtons">
            <Link
              to={`/milestone/${project._id}/${project.name.replaceAll(" ", "_")}`}>
              ✎
            </Link>
            <button
              className={project._id}
              onClick={() => {
                if (closingSettings) return;

                if (!settings) {
                  setShowProject(project);
                  setSettings(true);
                } else {
                  setClosingSettings(true);

                  setTimeout(() => {
                    setSettings(false);
                    setClosingSettings(false);
                  }, 300);
                }
              }}>
              {settings && !closingSettings && project._id === showProject._id
                ? "←"
                : "⚙"}
            </button>

            {settings && project._id === showProject._id && (
              <DashboardSettingsCard {...showProject} />
            )}
          </div>
          <div className="projectProgress">
            <div className="progressInfo">
              <span>
                {completed} / {total} Pomodoros
              </span>
              <span>{Math.round(progress)}%</span>
            </div>

            <div className="progressBar">
              <div className="progressFill" style={{ width: `${progress}%` }} />
            </div>
          </div>
        </div>
      );
    });

  if (loggedIn === true) {
    mainArea = (
      <section className="projectArea">
        <div className="projectHeader">
          <h2>My projects</h2>

          <button
            className="newProject"
            onClick={() => navigate("/newProject")}>
            + New project
          </button>
        </div>

        <div className="projectCarousel">
          <button
            className="projectArrow"
            style={{ visibility: projectPage > 0 ? "visible" : "hidden" }}
            onClick={() => setProjectPage((prev) => prev - 1)}
            disabled={settings}>
            ←
          </button>

          <div
            className={`projectSelector
      ${settings && !closingSettings ? "settingsOpen" : ""}
      ${closingSettings ? "settingsClosing" : ""}`}>
            {projectList}
          </div>

          <button
            className="projectArrow"
            style={{
              visibility:
                (projectPage + 1) * projectsPerPage < projects.length
                  ? "visible"
                  : "hidden",
            }}
            onClick={() => setProjectPage((prev) => prev + 1)}
            disabled={settings}>
            →
          </button>
        </div>
      </section>
    );
  } else {
    mainArea = (
      <div className="notLoggedInBody">
        <div className="card cardDarker">
          <h2>This is a productivity app based on the Pomodoro method</h2>
          <p>
            The Pomodoro method separates work time in incraments of 25 minutes
            with 5 minute breaks in between.
          </p>
          <p>
            The idea is to reset your focus regularly, in order to keep you
            sharp and efficient.
          </p>
          <div className="linkDiv">
            <Link
              to="https://en.wikipedia.org/wiki/Pomodoro_Technique"
              target="_blank"
              rel="noopener noreferrer"
              className="notLoggedInLink">
              Further reading
            </Link>
            <img src={NewTab} alt="New tab icon" />
          </div>
          <div className="threeCards">
            <div className="card one">
              <h3>Projects</h3>
              <p>
                Create a project, set the number of Pomodoros you wish to spend
                on it and achieve!
              </p>
            </div>
            <div className="card two">
              <h3>Sessions</h3>
              <p>
                Work in sessions of 25 minutes and a break of five minutes, with
                the option of every fourth break being 15 minutes.
              </p>
            </div>
            <div className="card three">
              <h3>Milestones</h3>
              <p>
                Create milestones in your project to keep track of your
                progress.
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="title">
        <h1>Pomodoro!</h1>
      </div>
      <br />
      {mainArea}
      <br />
      <div className="image">
        <img src={Computer} alt="A hand drawn picture of a laptop" />
        <img
          className="tomatoImage"
          src={Tomato}
          alt="A hand drawn picture of a tomato plant in a pot"
        />
      </div>
    </>
  );
}
