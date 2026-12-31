/* The journeys. Each one is a road from a starting point to a real place.
   A piece of road is: length, curve (1/radius, + is right), slope, surface (0 dirt, 1 pavement), feature.
   Features: gate = a question on the road, pit = charging stop, r1 = easy ramp, r2 = big ramp, surf = a wave to ride, snow = a run to snowboard down. Any other name marks a landmark. */
const p = (len, k = 0, g = 0, surf = 0, f = '') => [len, k, g, surf, f];
const GATE = s => p(185, 0, 0, s, 'gate'), PIT = p(130, 0, 0, 1, 'pit'), MEGA = (s, len = 300) => p(len, 0, 0, s, 'mega'), LOOP = p(195, 0, 0, 1, 'loop'), SURF = p(480, 0, 0, 0, 'surf'), SNOW = p(500, 0, -0.1, 0, 'snow');

/* What he works on is his choice before each ride (learn.js), so no road belongs to one subject.
   secret: opens when every question on a ride has been answered right. No questions on it, only tricks. */
/* n: the number this place has in his saved list. It never changes, even when the order on the screen does. */
export const LEVELS = [
  {
    id: 'canyon', n: 0, name: 'Canyon Run', to: 'to the Mesa Diner', need: 0, theme: 'canyon',
    road: [p(120, 0, 0, 1), p(80, 1 / 150, 0, 1), p(150, 0, 0, 0, 'r1'), GATE(0), p(115, 1 / 74, 0.012), p(30), p(120, -1 / 70, 0.012), GATE(0),
      p(190, 0, 0, 1, 'arch'), p(75, 1 / 130, -0.12), p(85, -1 / 115, -0.14), p(40, 0, -0.08), GATE(0), PIT,
      p(90, -1 / 85, 0, 1), p(235, 0, 0, 0, 'r2'), GATE(0), p(120, 1 / 72, 0.02), p(150, 0, 0, 0, 'r1'), GATE(0), PIT,
      p(110, 1 / 95, -0.05, 1), p(105, -1 / 80, -0.05, 1), GATE(1), MEGA(0, 310), p(50, 0, 0, 1), p(150, 0, 0, 1)],
    secret: { id: 'storm', name: 'Thunder Gap', to: 'through the lightning', theme: 'canyon', look: 'storm', opt: { free: true },
      road: [p(120, 0, 0, 1), MEGA(1), p(120, 1 / 80, 0.02, 1), p(235, 0, 0, 0, 'r2'), LOOP, p(120, -1 / 75, -0.04, 1), MEGA(1), p(110, -1 / 85, 0, 1), p(150, 0, 0, 0, 'r1'), MEGA(1, 310), p(50, 0, 0, 1), p(150, 0, 0, 1)] }
  },
  {
    id: 'coast', n: 1, name: 'Coast Road', to: 'to the Surf Shack', need: 60, theme: 'coast',
    road: [p(120, 0, 0, 1), p(110, -1 / 130, 0.03, 1), GATE(1), p(130, -1 / 80, 0.03, 1), p(150, 0, 0, 1, 'r1'), GATE(1),
      p(120, 1 / 75, 0.03, 1), p(290, 0, 0, 1, 'bridge'), GATE(1), PIT,
      p(100, 1 / 90, -0.05, 0), p(110, -1 / 85, -0.05, 0), p(240, 0, 0, 0, 'r2'), GATE(0), p(125, 1 / 78, -0.04, 1), p(60, 0, 0, 1), p(115, -1 / 72, -0.03, 1), GATE(1), PIT,
      p(115, 1 / 100, -0.055, 1), SURF, p(125, -1 / 95, 0.055, 1), GATE(0), MEGA(1, 310), p(50, 0, 0, 1), p(150, 0, 0, 1)],
    secret: { id: 'sunset', name: 'Golden Leap', to: 'across the sunset sea', theme: 'coast', look: 'sunset', opt: { free: true },
      road: [p(120, 0, 0, 1), MEGA(1), p(120, -1 / 85, 0.03, 1), MEGA(1), p(120, 1 / 90, -0.065, 1), SURF, p(125, -1 / 85, 0.065, 1), LOOP, p(100, 1 / 100, -0.03, 1), MEGA(1, 310), p(50, 0, 0, 1), p(150, 0, 0, 1)] }
  },
  {
    id: 'frost', n: 3, name: 'Frost Peak', to: 'to the Sky Lodge', need: 100, theme: 'frost',
    road: [p(130, 0, 0, 1), p(105, 1 / 90, 0.03, 1), GATE(1), p(150, 0, 0, 0, 'r1'), p(110, -1 / 78, 0.03, 0), GATE(0), p(200, 0, 0, 1, 'cave'), p(100, -1 / 95, 0.02, 1), GATE(1), PIT,
      MEGA(1), p(115, 1 / 76, -0.05, 0), GATE(0), SNOW, p(105, 1 / 84, -0.05, 1), GATE(1), p(110, -1 / 80, -0.02, 1), GATE(1), PIT,
      p(190, 0, 0, 1, 'lake'), p(100, -1 / 92, -0.03, 1), MEGA(1, 310), p(50, 0, 0, 1), p(150, 0, 0, 1)],
    secret: { id: 'aurora', name: 'Aurora Road', to: 'over the northern lights', theme: 'sky', look: 'aurora', opt: { free: true, thin: true, grav: 11, mega: 15 },
      road: [p(130, 0, 0, 1), LOOP, p(120, 1 / 80, 0.06, 1), MEGA(1, 310), p(130, -1 / 72, -0.06, 1), p(235, 0, 0, 1, 'r2'), LOOP, p(110, 1 / 76, 0, 1), MEGA(1, 320), p(50, 0, 0, 1), p(150, 0, 0, 1)] }
  },
  {
    id: 'city', n: 2, name: 'Neon City', to: 'to the Rooftop Arcade', need: 180, theme: 'city',
    road: [p(140, 0, 0, 1), GATE(1), p(110, 1 / 70, 0, 1), p(150, 0, 0, 1, 'r1'), GATE(1), p(110, -1 / 70, 0.02, 1), p(170, 0, 0, 1, 'rings'), GATE(1), PIT,
      LOOP, p(105, -1 / 68, 0, 1), GATE(1), p(235, 0, 0, 1, 'r2'), p(110, 1 / 70, -0.02, 1), GATE(1), PIT,
      p(110, 1 / 72, 0, 1), p(90, 0, 0, 1, 'rail'), p(110, -1 / 72, 0, 1), GATE(1), MEGA(1, 310), p(50, 0, 0, 1), p(150, 0, 0, 1)],
    secret: { id: 'circuit', name: 'Sky Circuit', to: 'above the clouds', theme: 'sky', look: 'neon', opt: { free: true, thin: true },
      road: [p(130, 0, 0, 1), LOOP, MEGA(1), p(125, -1 / 74, 0.05, 1), p(235, 0, 0, 1, 'r2'), p(120, 1 / 70, -0.05, 1), LOOP, p(100, 1 / 90, 0, 1), MEGA(1), LOOP, MEGA(1, 310), p(50, 0, 0, 1), p(150, 0, 0, 1)] }
  },
  {
    id: 'moon', n: 4, name: 'Moon Base', to: 'to the Star Dome', need: 260, theme: 'moon', opt: { grav: 7, mega: 13 },
    road: [p(140, 0, 0, 1), GATE(1), p(110, -1 / 82, 0.02, 1), p(200, 0, 0, 0, 'r1'), GATE(1), p(120, 1 / 76, 0.03, 1), GATE(1), PIT,
      MEGA(1, 360), p(110, 1 / 88, -0.03, 0), GATE(0), p(180, 0, 0, 1, 'domes'), p(110, -1 / 78, -0.03, 1), GATE(1), LOOP, GATE(1), PIT,
      p(110, -1 / 90, 0, 1), MEGA(1, 370), p(50, 0, 0, 1), p(150, 0, 0, 1)],
    secret: { id: 'comet', name: 'Comet Trail', to: 'past the ringed planet', theme: 'sky', look: 'space', opt: { free: true, thin: true, grav: 7, mega: 13 },
      road: [p(130, 0, 0, 1), MEGA(1, 360), p(125, 1 / 76, 0.06, 1), LOOP, p(120, -1 / 72, -0.06, 1), MEGA(1, 360), p(110, -1 / 86, 0, 1), LOOP, MEGA(1, 370), p(50, 0, 0, 1), p(150, 0, 0, 1)] }
  }
];
export const BY_N = Object.fromEntries(LEVELS.map((L, i) => [L.n, i]));
export const WORLDS = LEVELS.flatMap((L, i) => [{ ...L, i, open: false }, { ...L.secret, i, isSecret: true }]);

/* Rides. The numbers change how each one feels. All are original designs. */
export const RIDES = [
  { id: 'fang', name: 'Fang', kind: 'Electric dirt bike', top: 1.06, acc: 1.15, jump: 1.04, spin: 1, turn: 1, say: 'Fast. No pedals.' },
  { id: 'boulder', name: 'Boulder', kind: 'Fat-tire cruiser', top: 0.98, acc: 1, jump: 1, spin: 0.95, turn: 1.08, say: 'Steady in the curves.' },
  { id: 'zip', name: 'Zip', kind: 'Electric scooter', top: 0.95, acc: 1.1, jump: 1.02, spin: 1.2, turn: 1.14, say: 'Quickest tricks.' },
  { id: 'ridge', name: 'Ridgeback', kind: 'Electric quad', top: 1.02, acc: 1.2, jump: 1.02, spin: 0.92, turn: 1.1, grip: true, say: 'Rolls over rough ground.' },
  { id: 'switchback', name: 'Switchback', kind: 'Pedal e-bike', top: 1, acc: 1, jump: 1.08, spin: 1.05, turn: 1, say: 'Jumps the highest.' }
];

export const PAINTS = [['Lime', '#c8f032', 0], ['Coral', '#ff5a3c', 0], ['Night', '#23222f', 0], ['Ice', '#bfe9f5', 15], ['Royal', '#2747d9', 15], ['Grape', '#7a3df0', 25], ['Gold', '#e8a91c', 40], ['Chrome', '#dfe4ea', 60]];
export const LIGHTS = [['Cyan', '#4df0ff', 0], ['Red', '#ff3b52', 0], ['Green', '#5dff7a', 15], ['Pink', '#ff5fd2', 15], ['Violet', '#9a6bff', 25], ['Sun', '#ffd23d', 40]];
export const HELMETS = [['Cream', '#fff3dc', 0], ['Black', '#1b1a2b', 0], ['Blue', '#2747d9', 10], ['Coral', '#ff5a3c', 10], ['Lime', '#c8f032', 20], ['Gold', '#e8a91c', 40]];
