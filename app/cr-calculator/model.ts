export type EngineParams = {
  bore: number;
  stroke: number;
  rodLength: number;
  chamber: number;
  gasketBore: number;
  gasketThickness: number;
  deckClearance: number;
  pistonCc: number;
  cylinders: number;
};

export type EnginePresetId = "m50b20" | "m50b25" | "m50b30-stroker" | "m52b20" | "m52b25" | "m52b25tu" | "m52b28" | "m54b22" | "m54b25" | "m54" | "2jz-gte" | "2jz-ge" | "custom";

type EnginePreset = { label: string; params: EngineParams; note?: string };

// Example chamber split, not measured OEM geometry. Derive effective piston
// correction from the reference compression ratio so the initial calculation
// is consistent with the chosen illustrative setup. Always replace with measured values.
// Reference dimensions: BMW TIS engine data and piston/rod catalogs; verify variant.
// https://www.bmwman.ru/en/3er/E46_g/power/engine-6/tehnicheskie-dannye
// https://www.eatsleepboost.lt/tech-info/bmw-tech-info/bmw-engine-bore-stroke-and-rod-lengths/
// https://www.nsbconcept.com/en/5l-24v-m50b25tu-with-vanos/147823-forged-connecting-rods-bmw-2-5l-24v-m50b25-m52b25-single-vanos-for-forged-pistons-1.html
function exampleBmw(bore: number, stroke: number, rodLength: number, referenceCR: number): EngineParams {
  const chamber = bore === 80 ? 35 : 45;
  const gasketBore = bore + 1;
  const gasketThickness = 1.7;
  const swept = Math.PI * bore ** 2 / 4 * stroke / 1000;
  const gasket = Math.PI * gasketBore ** 2 / 4 * gasketThickness / 1000;
  return { bore, stroke, rodLength, chamber, gasketBore, gasketThickness,
    deckClearance: 0, pistonCc: Math.round((swept / (referenceCR - 1) - chamber - gasket) * 100) / 100, cylinders: 6 };
}

export const PRESETS: Record<EnginePresetId, EnginePreset> = {
  m50b20: { label: "BMW M50B20", params: exampleBmw(80, 66, 140, 10.5), note: "Przykład M50 bez VANOS. Wariant TU może mieć inne korbowody i CR." },
  m50b25: { label: "BMW M50B25", params: exampleBmw(84, 75, 135, 10), note: "Przykład bez VANOS (135 mm). W wersji TU sprawdź korbowody 140 mm i pozostałe wymiary." },
  "m50b30-stroker": { label: "BMW M50B30 Stroker", params: exampleBmw(84, 89.6, 135, 9.5), note: "Przykładowy zestaw: wał B30, korbowód 135 mm, CR 9,5. Nie ma jednej fabrycznej geometrii strokera." },
  m52b20: { label: "BMW M52B20", params: exampleBmw(80, 66, 145, 11) },
  m52b25: { label: "BMW M52B25", params: exampleBmw(84, 75, 140, 10.5), note: "Przykład single VANOS; sprawdź rzeczywistą długość korbowodu." },
  m52b25tu: { label: "BMW M52B25TU", params: exampleBmw(84, 75, 140, 10.5), note: "Przykład double VANOS. Długość korbowodu jest wartością startową do weryfikacji." },
  m52b28: { label: "BMW M52B28", params: exampleBmw(84, 84, 135, 10.2) },
  m54b22: { label: "BMW M54B22", params: exampleBmw(80, 72, 145, 10.8), note: "Długość korbowodu przyjęta orientacyjnie; sprawdź przed budową." },
  m54b25: { label: "BMW M54B25", params: exampleBmw(84, 75, 140, 10.5), note: "Przykład na seryjnej długości 140 mm; zestawy tuningowe mogą się różnić." },
  m54: {
    label: "BMW M54B30",
    params: { bore: 84, stroke: 89.6, rodLength: 135, chamber: 45, gasketBore: 85, gasketThickness: 1.7, deckClearance: 0, pistonCc: 0, cylinders: 6 },
  },
  "2jz-ge": {
    label: "Toyota 2JZ-GE",
    params: { bore: 86, stroke: 86, rodLength: 142, chamber: 45, gasketBore: 87, gasketThickness: 1.3, deckClearance: 0, pistonCc: 2, cylinders: 6 },
    note: "Przykładowa geometria GE; wersje VVT-i i non-VVT-i mogą się różnić.",
  },
  "2jz-gte": {
    label: "Toyota 2JZ-GTE",
    params: { bore: 86, stroke: 86, rodLength: 142, chamber: 47, gasketBore: 87, gasketThickness: 1.3, deckClearance: 0, pistonCc: 8, cylinders: 6 },
    note: "Przykładowa geometria GTE; nie jest to pomiar fabrycznego tłoka ani głowicy.",
  },
  custom: {
    label: "Własny silnik",
    params: { bore: 84, stroke: 89.6, rodLength: 135, chamber: 45, gasketBore: 85, gasketThickness: 1.7, deckClearance: 0, pistonCc: 0, cylinders: 4 },
  },
};

// All linear dimensions are millimetres, volumes are cm³. Positive pistonCc
// means a dish / valve pockets; negative pistonCc means a dome.
export function calculateCompression(p: EngineParams) {
  const cylinderArea = Math.PI * p.bore * p.bore / 4;
  const swept = cylinderArea * p.stroke / 1000;
  const gasket = Math.PI * p.gasketBore * p.gasketBore / 4 * p.gasketThickness / 1000;
  const deck = cylinderArea * p.deckClearance / 1000;
  const clearance = p.chamber + gasket + deck + p.pistonCc;
  const valid = Number.isFinite(clearance) && clearance > 0 && p.bore > 0 && p.stroke > 0 && p.rodLength > p.stroke / 2;
  return {
    swept,
    gasket,
    deck,
    clearance,
    displacement: swept * p.cylinders,
    ratio: valid ? (swept + clearance) / clearance : NaN,
    valid,
  };
}

export function pistonTravel(p: EngineParams, angleDeg: number) {
  const r = p.stroke / 2;
  const angle = angleDeg * Math.PI / 180;
  const projected = r * Math.sin(angle);
  const underRoot = p.rodLength * p.rodLength - projected * projected;
  return r * (1 - Math.cos(angle)) + p.rodLength - Math.sqrt(Math.max(0, underRoot));
}

export function volumeAtAngle(p: EngineParams, angleDeg: number) {
  return calculateCompression(p).clearance + (Math.PI * p.bore * p.bore / 4) * pistonTravel(p, angleDeg) / 1000;
}

export function requiredPistonCc(p: EngineParams, targetRatio: number) {
  if (!Number.isFinite(targetRatio) || targetRatio <= 1) return NaN;
  const c = calculateCompression(p);
  return c.swept / (targetRatio - 1) - p.chamber - c.gasket - c.deck;
}
