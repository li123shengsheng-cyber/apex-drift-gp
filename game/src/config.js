// Balance and layout constants for Apex Drift GP.
export const FIELD = { width: 960, height: 640 };
export const RACE_LAPS = 3;
export const ROAD_WIDTH = 96;
export const STEP = 1 / 120;

export const CAR = {
  accel: 260,          // px/s^2 at full throttle
  brake: 420,
  reverse: 90,
  drag: 0.55,          // proportional speed loss per second at speed
  rollDrag: 26,        // constant rolling resistance px/s^2
  maxSpeed: 335,       // px/s on tarmac
  grassMax: 120,       // px/s cap off track
  grassDrag: 2.6,
  steerRate: 2.65,     // rad/s at full lock, scaled by speed
  grip: 9.0,           // how fast velocity aligns to heading (1/s)
  width: 30,
  height: 16,
};

export const AI_CARS = [
  { name: 'VEX', color: '#3f8cff', accent: '#bcd8ff', skill: 0.90, offset: -22 },
  { name: 'MIRA', color: '#ff9f2e', accent: '#ffe3b3', skill: 0.865, offset: 20 },
  { name: 'ORCA', color: '#b45cff', accent: '#e6ccff', skill: 0.83, offset: 0 },
];

export const PLAYER_STYLE = { name: 'YOU', color: '#e8323f', accent: '#ffd7da' };
