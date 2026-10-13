import { Link, useParams } from "react-router-dom";
import { useState, useEffect, createElement } from "react";
import { update } from "../helpers/update";

const data = await update(null, "GET", "projects");

export default function Milestone() {
  const { name, id } = useParams();
  const currentProject = data.find((project) => project._id === id);
  let [milestoneData, setMilestoneData] = useState();
  let [newMilestone, setNewMilestone] = useState("");

  const [showFinishedCard, setShowFinishedCard] = useState(false);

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

  let previousMilestonesList = (
    <>
      <h2>Your previous milestones</h2>
      <ul>
        {milestoneData?.previousMilestones.map((milestone) => (
          <li key={milestone._id} id="milestoneItem">
            {milestone.title}, reached at pomodoro number {milestone.reachedAt}
          </li>
        ))}
      </ul>
    </>
  );

  return (
    <div id="body">
      <h1>{currentProject.name}</h1>
      {milestoneData?.currentMilestone === null && (
        <p>Here, you can set a milestone for your project</p>
      )}
      {milestoneData?.currentMilestone !== null && (
        <>
          <p>Current milestone: {milestoneData?.currentMilestone.title}</p>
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
          <br />
          <br />
          <br />
          <p>Would you like to change it?</p>
        </>
      )}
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
      <br />
      {milestoneData?.previousMilestones.length > 0 && previousMilestonesList}
      <Link to="/">Get back</Link>
      {showFinishedCard === true && (
        <div id="milestoneFinished">
          <h2>YO DID IT!</h2>
          <p>Why not set another milestone?</p>
          <button onClick={() => location.reload()}>I'm down to clown!</button>
          <Link to={"/"}>
            <button>Maybe later...</button>
          </Link>
        </div>
      )}
    </div>
  );
}
