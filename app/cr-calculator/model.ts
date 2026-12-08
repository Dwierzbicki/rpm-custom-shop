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

export type EnginePresetId = "m50b20" | "m50b25" | "m50b30-stroker" | "m52b20" | "m52b25" | "m52b25tu" | "m52b28" | "m54b22" | "m54b25" | "m54" | "2jz-gte" | "2jz-ge" | "2jz-ge-vvti" | "custom";

type EnginePreset = { label: string; params: EngineParams; note?: string };

// Example chamber split, not measured OEM geometry. Derive effective piston
// correction from the reference compression ratio so the initial calculation
// is consistent with the chosen illustrative setup. Always replace with measured values.
// Reference dimensions: BMW TIS engine data and piston/rod catalogs; verify variant.
// https://www.bmwman.ru/en/3er/E46_g/power/engine-6/tehnicheskie-dannye
// https://www.eatsleepboost.lt/tech-info/bmw-tech-info/bmw-engine-bore-stroke-and-rod-lengths/
// https://www.nsbconcept.com/en/5l-24v-m50b25tu-with-vanos/147823-forged-connecting-rods-bmw-2-5l-24v-m50b25-m52b25-single-vanos-for-forged-pistons-1.html
function exampleBmw(bore: number, stroke: number, rodLength: number, referenceCR: number, chamber = bore === 80 ? 35 : 45, gasketBore = bore + 1, gasketThickness = 1.7): EngineParams {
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
    params: exampleBmw(84, 89.6, 135, 10.2),
    note: "Nominalne CR 10,2:1 (BMW TIS); objętości składowe są przykładowe, nie pomiarowe.",
  },
  "2jz-ge": {
    label: "Toyota 2JZ-GE non-VVT-i",
    params: exampleBmw(86, 86, 142, 10, 45, 87, 1.3),
    note: "Przykład GE non-VVT-i, nominalne CR 10,0. Sprawdź wersję i pomiary.",
  },
  "2jz-ge-vvti": {
    label: "Toyota 2JZ-GE VVT-i",
    params: exampleBmw(86, 86, 142, 10.5, 45, 87, 1.3),
    note: "Przykład GE VVT-i, nominalne CR 10,5; zależnie od rynku i wersji.",
  },
  "2jz-gte": {
    label: "Toyota 2JZ-GTE",
    params: exampleBmw(86, 86, 142, 8.5, 47, 87, 1.3),
    note: "Nominalne CR 8,5:1 (Toyota Supra); geometria komory i denka jest przykładowa.",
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
  const geometryValid = validEngineParams(p) && p.gasketBore >= p.bore && nominalSquish(p) > 0;
  const valid = geometryValid && Number.isFinite(clearance) && clearance > 0;
  return {
    swept,
    gasket,
    deck,
    clearance,
    displacement: swept * p.cylinders,
    ratio: valid ? (swept + clearance) / clearance : NaN,
    valid,
    geometryValid,
  };
}

export function pistonTravel(p: EngineParams, angleDeg: number) {
  if (!Number.isFinite(p.stroke) || p.stroke <= 0 || !Number.isFinite(p.rodLength) || p.rodLength <= p.stroke / 2 || !Number.isFinite(angleDeg)) return NaN;
  const r = p.stroke / 2;
  const angle = angleDeg * Math.PI / 180;
  const projected = r * Math.sin(angle);
  const underRoot = p.rodLength * p.rodLength - projected * projected;
  return r * (1 - Math.cos(angle)) + p.rodLength - Math.sqrt(Math.max(0, underRoot));
}

export function volumeAtAngle(p: EngineParams, angleDeg: number) {
  const c = calculateCompression(p);
  if (!c.valid) return NaN;
  return c.clearance + (Math.PI * p.bore * p.bore / 4) * pistonTravel(p, angleDeg) / 1000;
}

export function requiredPistonCc(p: EngineParams, targetRatio: number) {
  if (!Number.isFinite(targetRatio) || targetRatio <= 1) return NaN;
  const c = calculateCompression(p);
  if (!c.geometryValid) return NaN;
  return c.swept / (targetRatio - 1) - p.chamber - c.gasket - c.deck;
}

// Shared input bounds for import, validation and the UI.
export const PARAM_BOUNDS: Record<keyof EngineParams, readonly [number, number]> = {
  bore:[45,130],stroke:[40,130],rodLength:[90,230],cylinders:[1,12],chamber:[15,120],
  pistonCc:[-30,40],gasketBore:[45,135],gasketThickness:[.3,5],deckClearance:[-2,4],
};
export function validEngineParams(value: unknown): value is EngineParams {
  if(!value || typeof value !== "object") return false;
  const p=value as EngineParams;
  return (Object.keys(PARAM_BOUNDS) as (keyof EngineParams)[]).every(k=>
    typeof p[k]==="number" && Number.isFinite(p[k]) && p[k]>=PARAM_BOUNDS[k][0] && p[k]<=PARAM_BOUNDS[k][1]
  ) && Number.isInteger(p.cylinders) && p.rodLength>p.stroke/2;
}
export function geometryDeck(blockHeight:number, stroke:number, rodLength:number, compressionHeight:number) {
  return blockHeight-stroke/2-rodLength-compressionHeight;
}
export function nominalSquish(p:EngineParams) { return p.gasketThickness+p.deckClearance; }
// IVC is in crankshaft degrees after intake BDC (ABDC); the geometric DCR
// approximation ignores pressure waves, leakage, valve ramp and boost.
export function dynamicCompression(p:EngineParams, ivcAbdc:number) {
  const c=calculateCompression(p);
  if(!c.valid||!Number.isFinite(ivcAbdc)||ivcAbdc<0||ivcAbdc>180)return NaN;
  return volumeAtAngle(p,180+ivcAbdc)/c.clearance;
}
export function milledParams(p:EngineParams, blockCut:number, headCut:number, chamberArea:number):EngineParams {
  return {...p,deckClearance:p.deckClearance-blockCut,chamber:p.chamber-headCut*chamberArea/1000};
}


// Ideal centered slider-crank, constant crank speed, no pin offset.
// Positive travel, velocity and acceleration point from TDC toward BDC.
// Lengths in mm at the interface, SI internally. Mass in grams.
export function pistonKinematics(p: Pick<EngineParams,"stroke"|"rodLength">, angleDeg:number, rpm:number, massGrams:number=NaN) {
  const valid=Number.isFinite(p.stroke)&&p.stroke>0&&Number.isFinite(p.rodLength)&&p.rodLength>p.stroke/2&&Number.isFinite(angleDeg)&&Number.isFinite(rpm)&&rpm>=0;
  if(!valid)return {travel:NaN,velocity:NaN,acceleration:NaN,rodAngle:NaN,inertiaForce:NaN};
  const r=p.stroke/2000,L=p.rodLength/1000,theta=angleDeg*Math.PI/180,omega=rpm*2*Math.PI/60;
  const s=Math.sin(theta),c=Math.cos(theta),q=Math.sqrt(L*L-r*r*s*s);
  const velocity=(r*s+r*r*s*c/q)*omega;
  const acceleration=(r*c+r*r*(c*c-s*s)/q+r**4*s*s*c*c/q**3)*omega**2;
  return {travel:1000*(r*(1-c)+L-q),velocity,acceleration,rodAngle:Math.asin(r*s/L)*180/Math.PI,
    inertiaForce:Number.isFinite(massGrams)&&massGrams>=0?-(massGrams/1000)*acceleration:NaN};
}

export function kinematicSummary(p:Pick<EngineParams,"stroke"|"rodLength">, rpm:number, massGrams:number=NaN) {
  const samples=Array.from({length:721},(_,i)=>({angle:i/2,...pistonKinematics(p,i/2,rpm,massGrams)}));
  const peak=(key:"velocity"|"acceleration"|"rodAngle"|"inertiaForce")=>samples.reduce((a,b)=>Math.abs(b[key])>Math.abs(a[key])?b:a);
  const v=peak("velocity"),a=peak("acceleration"),r=peak("rodAngle"),f=peak("inertiaForce");
  return {samples,meanSpeed:2*p.stroke/1000*rpm/60,rodRatio:p.rodLength/p.stroke,
    peakSpeed:Math.abs(v.velocity),peakSpeedAngle:v.angle,peakAcceleration:Math.abs(a.acceleration),peakAccelerationAngle:a.angle,
    maxRodAngle:Math.abs(r.rodAngle),peakInertia:Math.abs(f.inertiaForce),tdc:pistonKinematics(p,0,rpm,massGrams),bdc:pistonKinematics(p,180,rpm,massGrams)};
}
