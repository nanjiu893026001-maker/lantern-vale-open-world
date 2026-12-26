// Lantern Vale — shared tuning: world size, speeds, colours and the day cycle.
export const WORLD = {
  radius: 118,          // playable island radius in metres
  waterY: -1.15,        // lake / sea surface height
  terrainStep: 6,       // terrain mesh resolution
  dayLength: 300,       // seconds for a full dawn-to-dawn cycle
  startTime: 0.30,      // 0 = dawn, 0.5 = dusk; start in golden morning
};

export const PLAYER = {
  walkSpeed: 7.5,
  runSpeed: 12.5,
  turnSpeed: 2.6,
  jumpSpeed: 6.4,
  gravity: 17,
  staminaMax: 100,
};

export const CART = {
  topSpeed: 26,
  offRoadSpeed: 13,
  accel: 16,
  brake: 30,
  turnSpeed: 1.55,
};

export const PALETTE = {
  skyTop: '#5ea9dd', skyMid: '#a8d4ef', skyLow: '#f7e3b0',
  duskTop: '#3d4a7a', duskMid: '#c96f4a', duskLow: '#f2a65a',
  nightTop: '#101a33', nightMid: '#22345c', nightLow: '#3a4a72',
  grass: '#74b357', grassDry: '#a3c165', meadow: '#8ac46a',
  forest: '#579550', sand: '#e6d29a', rock: '#8d8a94',
  snow: '#f4f7fa', water: '#3f8fb8', road: '#c9a86a', roadEdge: '#a98850',
  wood: '#8a5a36', woodDark: '#654026', roofRed: '#b8503c',
  roofBlue: '#40608a', cream: '#f2e4c4', gold: '#f5c542',
  lantern: '#ffb347', cloak: '#2e6f6a', scarf: '#e4572e',
};

export const CONTROLS_TEXT =
  'WASD move · Shift run · Space jump · E talk / cart · Mouse drag camera · Wheel zoom · M map · P pause';
