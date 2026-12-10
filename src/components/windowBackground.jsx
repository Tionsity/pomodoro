import { useState, useEffect } from "react";

import clouds from "../assets/clouds.svg";

import left1 from "../assets/cars/car_accent1_left.svg";
import left2 from "../assets/cars/car_accent2_left.svg";
import left3 from "../assets/cars/car_background_left.svg";
import left4 from "../assets/cars/car_text_left.svg";
import right1 from "../assets/cars/car_accent1_right.svg";
import right2 from "../assets/cars/car_accent2_right.svg";
import right3 from "../assets/cars/car_background_right.svg";
import right4 from "../assets/cars/car_text_right.svg";

const CarArray = [left1, left2, left3, left4, right1, right2, right3, right4];

function getRandomCar() {
  const index = Math.floor(Math.random() * CarArray.length);

  return {
    randomCar: CarArray[index],
    direction: index >= CarArray.length / 2 ? "right" : "left",
  };
}

const maxTime = 20 * 1000;
const minTime = 5 * 1000;

function timeToNextCar() {
  let nextCar = Math.floor(Math.random() * (maxTime - minTime + 1) + minTime);

  return nextCar;
}

export default function WindowBackground({ active }) {
  const [car, setCar] = useState(null);

  useEffect(() => {
    if (!active) {
      setCar(null);
      return;
    }

    const timeout = setTimeout(() => {
      setCar(getRandomCar());
    }, timeToNextCar());

    return () => clearTimeout(timeout);
  }, [active, car]);

  return (
    <div className="windowBackground">
      <div className="cloudTrack">
        <img src={clouds} alt="" />
        <img src={clouds} alt="" />
      </div>

      {car && active && (
        <img
          src={car.randomCar}
          className={`passingCar ${car.direction}`}
          onAnimationEnd={() => setCar(null)}
          alt=""
        />
      )}
    </div>
  );
}
