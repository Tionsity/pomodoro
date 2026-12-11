import { Link, useParams } from "react-router-dom";
import { useState, useEffect, useRef } from "react";
import { update } from "../helpers/update";
import MilestoneImg from "../assets/milestone.svg";

export default function Milestone() {
  const { name, id } = useParams();
  const [currentProject, setCurrentProject] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  let [milestoneData, setMilestoneData] = useState();
  let [newMilestone, setNewMilestone] = useState("");

  const [showFinishedCard, setShowFinishedCard] = useState(false);

  const milestoneListRef = useRef(null);
  const [showScrollArrow, setShowScrollArrow] = useState(false);
  const [compactMilestones, setCompactMilestones] = useState(
    window.matchMedia("(max-width: 900px)").matches,
  );

  const [milestonePage, setMilestonePage] = useState(0);

  function checkOverflow() {
    const list = milestoneListRef.current;

    if (!list) {
      setShowScrollArrow(false);
      return;
    }

    setShowScrollArrow(
      list.scrollHeight - list.scrollTop - list.clientHeight > 1,
    );
  }

  useEffect(() => {
    const list = milestoneListRef.current;

    if (!list) return;

    checkOverflow();

    const observer = new ResizeObserver(checkOverflow);

    observer.observe(list);

    return () => observer.disconnect();
  }, [milestoneData, compactMilestones]);

  useEffect(() => {
    const mediaQuery = window.matchMedia("(max-width: 900px)");

    function handleResize() {
      setCompactMilestones(mediaQuery.matches);
      setMilestonePage(0);
    }

    mediaQuery.addEventListener("change", handleResize);

    return () => {
      mediaQuery.removeEventListener("change", handleResize);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function getProjectData() {
      setLoading(true);
      setLoadError(false);
      setCurrentProject(null);
      setMilestoneData(undefined);

      try {
        const [projects, milestones] = await Promise.all([
          update(null, "GET", "projects"),
          update(null, "GET", `milestones/${id}`),
        ]);

        if (!cancelled) {
          setCurrentProject(
            projects.find((project) => project._id === id) ?? null,
          );
          setMilestoneData(milestones);
        }
      } catch (error) {
        if (!cancelled) {
          console.error(error);
          setLoadError(true);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    getProjectData();

    return () => {
      cancelled = true;
    };
  }, [id]);

  async function postMilestone(postMilestone) {
    const milestonePosting = await update(postMilestone, "POST", "milestones");
    return milestonePosting;
  }

  async function updateMilestone(updatedMilestone) {
    await update(updatedMilestone, "PATCH", "milestones");
  }

  if (loading) {
    return <p>Loading milestones...</p>;
  }

  if (loadError) {
    return <p>Something went wrong...</p>;
  }

  if (!currentProject) {
    return <p>Project not found.</p>;
  }
  const lastMilestonePomodoro =
    milestoneData?.previousMilestones.toSorted(
      (a, b) => b.reachedAt - a.reachedAt,
    )[0]?.reachedAt ?? 0;

  const numberPomodorosSinceLast =
    currentProject.completedPomodoros - lastMilestonePomodoro;

  const sortedMilestones =
    milestoneData?.previousMilestones.toSorted(
      (a, b) => b.reachedAt - a.reachedAt || b._id.localeCompare(a._id),
    ) ?? [];

  const displayedMilestone = sortedMilestones[milestonePage];

  let previousMilestonesList = (
    <div className="card cardDarker previousMilestones one">
      <h2>
        {sortedMilestones.length > 0
          ? "Your previous milestones"
          : "Your great achievements will be displayed here!"}
      </h2>

      <div className="milestoneBoxAndPic">
        {compactMilestones ? (
          <div className="milestoneCarousel">
            {displayedMilestone && (
              <>
                <div className="singleMilestone">
                  <p>{displayedMilestone.title}</p>

                  <div className="singleMilestoneDivider"></div>

                  <p>
                    Reached at pomodoro number {displayedMilestone.reachedAt}
                  </p>
                </div>

                <div className="milestoneNavigation">
                  <button
                    type="button"
                    aria-label="Previous milestone"
                    style={{
                      visibility: milestonePage > 0 ? "visible" : "hidden",
                    }}
                    onClick={() => setMilestonePage((prev) => prev - 1)}>
                    ←
                  </button>

                  <span>
                    {milestonePage + 1} / {sortedMilestones.length}
                  </span>

                  <button
                    type="button"
                    aria-label="Next milestone"
                    style={{
                      visibility:
                        milestonePage < sortedMilestones.length - 1
                          ? "visible"
                          : "hidden",
                    }}
                    onClick={() => setMilestonePage((prev) => prev + 1)}>
                    →
                  </button>
                </div>
              </>
            )}
          </div>
        ) : (
          <>
            <ul ref={milestoneListRef} onScroll={checkOverflow}>
              {sortedMilestones.map((milestone) => (
                <li key={milestone._id} id="milestoneItem">
                  <div className="milestonesListBody">
                    <span>{milestone.title}</span>
                    <span>
                      reached at pomodoro number {milestone.reachedAt}
                    </span>
                  </div>
                </li>
              ))}
            </ul>

            <div className="milestoneScrollArrowArea">
              <button
                type="button"
                className="milestoneScrollArrow"
                aria-label="Scroll down to more milestones"
                style={{
                  visibility: showScrollArrow ? "visible" : "hidden",
                }}
                onClick={() => {
                  milestoneListRef.current?.scrollBy({
                    top: 80,
                    behavior: "smooth",
                  });
                }}>
                ⌄
              </button>
            </div>
          </>
        )}

        <div className="milestonePicture">
          <div className="milestoneStone">
            <img src={MilestoneImg} alt="A hand drawn picture of a milestone" />
            <span>{numberPomodorosSinceLast}</span>
          </div>

          <p>
            {sortedMilestones.length > 0
              ? "Pomodoros since last milestone"
              : "Pomodoros since project start"}
          </p>
        </div>
      </div>
    </div>
  );

  return (
    <div id="milestoneBody">
      <div className="mileStoneProject">
        <h1>Milestones for project</h1>
        <h1 className="projectTitle">{currentProject.name}</h1>
      </div>

      <div className="currentMilestoneAndUpdate">
        <div className="card cardDarker currentMilestone two">
          {milestoneData?.currentMilestone !== null && (
            <h2>Current milestone:</h2>
          )}

          {milestoneData?.currentMilestone === null && (
            <>
              <h2>Ready for a new milestone?</h2>
              <p>
                A milestone is something to strive towards. Set a reasonable
                goal, work hard, and feel the satisfaction of reaching it!
              </p>
            </>
          )}

          {milestoneData?.currentMilestone && (
            <>
              <h3 className="projectTitle">
                {milestoneData.currentMilestone.title}
              </h3>

              <button
                onClick={async () => {
                  const addedMilestone = {
                    milestoneId: milestoneData.currentMilestone._id,
                    finished: true,
                    pomodoros: currentProject.completedPomodoros,
                  };

                  await updateMilestone(addedMilestone);
                  setShowFinishedCard(true);
                }}>
                Mark as finished
              </button>
            </>
          )}
        </div>

        <div className="card cardDarker changeMilestone three">
          <h2>
            {milestoneData?.currentMilestone
              ? "Would you like to change it?"
              : "Set a milestone"}
          </h2>

          <form action="">
            <input type="text" placeholder="Milestone" id="input" />

            <br />

            {milestoneData?.currentMilestone === null && (
              <button
                onClick={async () => {
                  const addedMilestone = {
                    projectId: currentProject._id,
                    newTitle: document.getElementById("input").value,
                  };

                  await postMilestone(addedMilestone);
                }}>
                Submit
              </button>
            )}

            {milestoneData?.currentMilestone && (
              <button
                onClick={async () => {
                  const updatedMilestone = {
                    milestoneId: milestoneData.currentMilestone._id,
                    newTitle: document.getElementById("input").value,
                  };

                  await updateMilestone(updatedMilestone);
                }}>
                Update
              </button>
            )}
          </form>
        </div>
      </div>

      {milestoneData && previousMilestonesList}

      <div className="linkBackMilestone">
        <Link className="getBackLink" to="/">
          ← Get back
        </Link>
      </div>

      {showFinishedCard === true && (
        <div className="milestoneOverlay">
          <div id="milestoneFinished" className="newProjectCard">
            <h3>YO DID IT!</h3>
            <p>Why not set another milestone?</p>

            <button onClick={() => location.reload()}>
              I'm down to clown!
            </button>

            <Link to={"/"}>
              <button>Maybe later...</button>
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
