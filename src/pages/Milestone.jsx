import { Link, useParams } from "react-router-dom";
import { useState, useEffect, useRef } from "react";
import { update } from "../helpers/update";
import MilestoneImg from "../assets/milestone.svg";

const data = await update(null, "GET", "projects");

export default function Milestone() {
  const { name, id } = useParams();
  const currentProject = data.find((project) => project._id === id);

  let [milestoneData, setMilestoneData] = useState();
  let [newMilestone, setNewMilestone] = useState("");

  const [showFinishedCard, setShowFinishedCard] = useState(false);

  const milestoneListRef = useRef(null);
  const [showScrollArrow, setShowScrollArrow] = useState(false);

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
  }, [milestoneData]);

  async function getId() {
    setMilestoneData(await update(null, "GET", `milestones/${id}`));
  }

  useEffect(() => {
    getId();
  }, []);

  async function postMilestone(postMilestone) {
    const milestonePosting = await update(postMilestone, "POST", "milestones");
    return milestonePosting;
  }

  async function updateMilestone(updatedMilestone) {
    await update(updatedMilestone, "PATCH", "milestones");
  }

  const lastMilestonePomodoro =
    milestoneData?.previousMilestones.toSorted(
      (a, b) => b.reachedAt - a.reachedAt,
    )[0]?.reachedAt ?? 0;

  const numberPomodorosSinceLast =
    currentProject.completedPomodoros - lastMilestonePomodoro;

  let previousMilestonesList = (
    <div className="card cardDarker previousMilestones one">
      <h2>
        {milestoneData?.previousMilestones.length > 0
          ? "Your previous milestones"
          : "Your great achievements will be displayed here!"}
      </h2>

      <div className="milestoneBoxAndPic">
        <ul ref={milestoneListRef} onScroll={checkOverflow}>
          {milestoneData?.previousMilestones
            .toSorted(
              (a, b) => b.reachedAt - a.reachedAt || b._id.localeCompare(a._id),
            )
            .map((milestone) => (
              <li key={milestone._id} id="milestoneItem">
                <div className="milestonesListBody">
                  <span>{milestone.title}</span>
                  <span>reached at pomodoro number {milestone.reachedAt}</span>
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
        <div className="milestonePicture">
          <div className="milestoneStone">
            <img src={MilestoneImg} alt="A hand drawn picture of a milestone" />
            <span>{numberPomodorosSinceLast}</span>
          </div>
          <p>
            {milestoneData?.previousMilestones.length > 0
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
