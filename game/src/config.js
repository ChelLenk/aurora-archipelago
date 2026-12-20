// Aurora Archipelago — mission table, palettes, medals and scoring constants.
// Five sorties for the Wren W-2 seaplane over one glowing island chain:
// dawn mail, a volcano thermal climb, a dusk carrier deck, an aurora
// lighthouse night run and a golden lagoon slalom past the whale sharks.

export const SEG = 180;            // world units per track segment
export const DRAW = 90;            // segments drawn ahead of the camera
export const CAM_H = 1150;         // camera height above the waterline datum
export const CAM_D = 0.84;         // camera depth (focal length factor)

export const DIFFICULTIES = [
  { name: 'Cadet', wind: 0.4, gust: 0.3, burn: 0.7, mult: 0.8 },
  { name: 'Pilot', wind: 1.0, gust: 1.0, burn: 1.0, mult: 1.0 },
  { name: 'Ace',   wind: 1.7, gust: 1.9, burn: 1.35, mult: 1.45 },
];

export const MISSIONS = [
  {
    id: 'dawn-mail', name: 'Dawn Archipelago Mail', short: 'DAWN MAIL',
    brief: 'Thread 8 mail rings over palm islands, then grease the lagoon strip.',
    rings: 8, ringAlt: [420, 900], length: 210, par: 58, wind: 0.25,
    curve: 1.0, hills: 0.55, strip: 'lagoon', objects: ['palm', 'house', 'boat', 'buoy'],
    sky: ['#2b4a8f', '#7fb2e8', '#ffd9a0'], sun: '#fff3c4', sunY: 0.34,
    sea: ['#1d6f9e', '#2a93c4'], sand: '#f2d492', land: ['#3e9e5f', '#2f7d4a'],
    rock: '#7a6a58', fog: 'rgba(255,217,160,', accent: '#ffb347', night: 0,
    medals: [7800, 11600, 15400],
  },
  {
    id: 'volcano', name: 'Volcano Thermal Climb', short: 'VOLCANO',
    brief: 'Ride the visible thermals over the caldera: 6 high rings, lava below.',
    rings: 6, ringAlt: [900, 1700], length: 200, par: 62, wind: 0.5,
    curve: 1.25, hills: 1.5, strip: 'ash', objects: ['pine', 'rock', 'thermal', 'buoy'],
    sky: ['#3a2b5e', '#b0526b', '#ffb37a'], sun: '#ffe9b8', sunY: 0.3,
    sea: ['#274b73', '#35648f'], sand: '#8a7a68', land: ['#5d6b4a', '#43523a'],
    rock: '#4c4038', fog: 'rgba(255,179,122,', accent: '#ff7a3c', night: 0.15,
    medals: [6200, 9400, 12600],
  },
  {
    id: 'carrier', name: 'Carrier Deck at Dusk', short: 'CARRIER',
    brief: 'Six low gates down the fleet line, then trap the deck of the Kestrel Bay.',
    rings: 6, ringAlt: [300, 620], length: 195, par: 54, wind: 0.7,
    curve: 0.8, hills: 0.25, strip: 'carrier', objects: ['ship', 'buoy', 'boat', 'balloon'],
    sky: ['#232a5e', '#7a4a8f', '#ff9e6b'], sun: '#ffd9a0', sunY: 0.42,
    sea: ['#1c3f6e', '#2a5a8f'], sand: '#c9a877', land: ['#4a7d5f', '#38634a'],
    rock: '#5e5a6b', fog: 'rgba(255,158,107,', accent: '#ffd166', night: 0.3,
    medals: [6400, 9800, 13200],
  },
  {
    id: 'aurora', name: 'Aurora Lighthouse Night', short: 'AURORA',
    brief: 'Seven lit rings under the aurora, guided home by the lighthouse beam.',
    rings: 7, ringAlt: [500, 1150], length: 215, par: 64, wind: 0.45,
    curve: 1.1, hills: 0.8, strip: 'lagoon', objects: ['pine', 'lighthouse', 'house', 'buoy'],
    sky: ['#060b2e', '#12305e', '#1d5e6b'], sun: '#e8f4ff', sunY: 0.2,
    sea: ['#0d2b4a', '#17456e'], sand: '#9db3c4', land: ['#1f4a3e', '#17382f'],
    rock: '#3e4a5e', fog: 'rgba(90,220,190,', accent: '#5ee8c4', night: 1,
    medals: [7000, 10600, 14200],
  },
  {
    id: 'lagoon', name: 'Lagoon Whale Slalom', short: 'LAGOON',
    brief: 'Low and fast: 9 buoy gates over turquoise water and whale sharks.',
    rings: 9, ringAlt: [220, 520], length: 205, par: 56, wind: 0.35,
    curve: 1.45, hills: 0.35, strip: 'lagoon', objects: ['palm', 'whale', 'boat', 'buoy'],
    sky: ['#1d5e8f', '#5ec4e8', '#ffe3a3'], sun: '#fff8d6', sunY: 0.26,
    sea: ['#159e9e', '#2ec4b6'], sand: '#f7e3a1', land: ['#4ab06b', '#358551'],
    rock: '#8a7a5e', fog: 'rgba(255,227,163,', accent: '#ffe45e', night: 0,
    medals: [8400, 12400, 16600],
  },
];

export const SCORE = {
  ring: 500, centreBonus: 350, lowFast: 12, knifeEdge: 20,
  nearMiss: 180, thermal: 6, landing: { greased: 1800, smooth: 1200, firm: 700, heavy: 250 },
  fuelHome: 9, hullHome: 7, parBonus: 22,
};

export function medalFor(mission, score) {
  if (score >= mission.medals[2]) return 'GOLD';
  if (score >= mission.medals[1]) return 'SILVER';
  if (score >= mission.medals[0]) return 'BRONZE';
  return '—';
}
