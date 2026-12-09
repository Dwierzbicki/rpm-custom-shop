export type ItbParams = {
  diameter: number;
  length: number;
  bell: number;
  ribs: number;
  ribHeight: number;
  ribWidth: number;
  twist: number;
  wall: number;
  flareStart: number;
  flareCurve: number;
  ribStart: number;
  ribEnd: number;
  lipRoll: number;
  lipRecess: number;
  lipBlendLength: number;
  bendAngle: number;
  bendDirection: number;
  bendStart: number;
  bendEnd: number;
  meshQuality: number;
  mountType: number;
  sleeveLength: number;
  flangeThickness: number;
  flangeDiameter: number;
  boltCircle: number;
  boltDiameter: number;
  boltCount: number;
};

export type NumericItbKey = keyof ItbParams;

export const DEFAULT_ITB: Readonly<ItbParams> = {
  diameter: 50, length: 70, bell: 80, ribs: 6,
  ribHeight: 2.5, ribWidth: 7, twist: 90, wall: 3,
  flareStart: 46, flareCurve: 2.15, ribStart: 0, ribEnd: 100,
  lipRoll: 0, lipRecess: 0, lipBlendLength: 10,
  bendAngle: 0, bendDirection: 0, bendStart: 0, bendEnd: 100, meshQuality: 1,
  mountType: 0, sleeveLength: 15, flangeThickness: 6, flangeDiameter: 90, boltCircle: 74, boltDiameter: 6.5, boltCount: 2,
};

export type ItbField = {
  key: NumericItbKey;
  label: string;
  min: number;
  max: number;
  step: number;
  unit: string;
  group: "shape" | "profile" | "lip" | "ribs" | "bend" | "mount" | "mesh";
};

export const ITB_FIELDS: readonly ItbField[] = [
  {key:"diameter",label:"Kanał Ø (wew.)",min:20,max:110,step:1,unit:" mm",group:"shape"},
  {key:"length",label:"Długość",min:30,max:150,step:1,unit:" mm",group:"shape"},
  {key:"bell",label:"Kielich Ø (zew.)",min:35,max:220,step:1,unit:" mm",group:"shape"},
  {key:"wall",label:"Grubość ścianki",min:2,max:6,step:0.5,unit:" mm",group:"shape"},
  {key:"bendAngle",label:"Kąt wygięcia osi",min:0,max:90,step:1,unit:"°",group:"bend"},
  {key:"bendDirection",label:"Kierunek wygięcia",min:-180,max:180,step:1,unit:"°",group:"bend"},
  {key:"bendStart",label:"Początek gięcia",min:0,max:90,step:1,unit:"%",group:"bend"},
  {key:"bendEnd",label:"Koniec gięcia",min:10,max:100,step:1,unit:"%",group:"bend"},
  {key:"meshQuality",label:"Dokładność siatki",min:0,max:2,step:1,unit:"",group:"mesh"},
  {key:"mountType",label:"Typ mocowania",min:0,max:2,step:1,unit:"",group:"mount"},
  {key:"sleeveLength",label:"Długość tulei",min:3,max:50,step:0.1,unit:" mm",group:"mount"},
  {key:"flangeThickness",label:"Grubość kołnierza",min:3,max:20,step:0.1,unit:" mm",group:"mount"},
  {key:"flangeDiameter",label:"Ø kołnierza",min:35,max:180,step:0.1,unit:" mm",group:"mount"},
  {key:"boltCircle",label:"Rozstaw śrub PCD",min:25,max:170,step:0.1,unit:" mm",group:"mount"},
  {key:"boltDiameter",label:"Ø otworów",min:3,max:12,step:0.1,unit:" mm",group:"mount"},
  {key:"boltCount",label:"Liczba otworów",min:2,max:6,step:1,unit:"",group:"mount"},
  {key:"flareStart",label:"Początek rozszerzenia",min:15,max:80,step:1,unit:"%",group:"profile"},
  {key:"flareCurve",label:"Krzywizna kielicha",min:1,max:4.5,step:0.05,unit:"",group:"profile"},
  {key:"lipRoll",label:"Wywinięcie na zewnątrz",min:0,max:10,step:0.25,unit:" mm",group:"lip"},
  {key:"lipRecess",label:"Wklęsłość od środka",min:0,max:10,step:0.25,unit:" mm",group:"lip"},
  {key:"lipBlendLength",label:"Przejście rantu (+/−)",min:-25,max:25,step:1,unit:" mm",group:"lip"},
  {key:"ribs",label:"Liczba prowadnic",min:0,max:12,step:1,unit:"",group:"ribs"},
  {key:"ribHeight",label:"Wysokość",min:0,max:5,step:0.1,unit:" mm",group:"ribs"},
  {key:"ribWidth",label:"Szerokość",min:1,max:15,step:0.5,unit:" mm",group:"ribs"},
  {key:"twist",label:"Skręt spirali",min:-180,max:180,step:1,unit:"°",group:"ribs"},
  {key:"ribStart",label:"Prowadnice od",min:0,max:85,step:1,unit:"%",group:"ribs"},
  {key:"ribEnd",label:"Prowadnice do",min:15,max:100,step:1,unit:"%",group:"ribs"},
];

/** Legacy projects can omit the new profile controls and contain retired sleeve fields. */
const OPTIONAL_ADVANCED_KEYS: readonly NumericItbKey[] = ["flareStart","flareCurve","ribStart","ribEnd","lipRoll","lipRecess","lipBlendLength","bendAngle","bendDirection","bendStart","bendEnd","meshQuality","mountType","sleeveLength","flangeThickness","flangeDiameter","boltCircle","boltDiameter","boltCount"];
/** Conservative limit: keep every swept ring outside the bend's center of curvature. */
export function maxBendAngle(p:ItbParams):number {
  const radius=Math.max(p.bell/2,p.diameter/2+p.wall+2)+p.lipRoll;
  return Math.max(0,Math.floor(Math.min(90,0.85*p.length*Math.max(.1,(p.bendEnd-p.bendStart)/100)/Math.max(radius,1)*180/Math.PI)));
}
export function withSafeBend(p:ItbParams):ItbParams {
  const bendStart=Math.max(0,Math.min(90,p.bendStart));
  const bendEnd=Math.max(bendStart+10,Math.min(100,p.bendEnd));
  const next={...p,bendStart,bendEnd};
  return {...next,bendAngle:Math.max(0,Math.min(p.bendAngle,maxBendAngle(next)))};

}
/** Straight / circular arc / straight, continuously tangent; t is normalized arc length. */
export function bendFrame(p:ItbParams,t:number){
  const angle=Math.min(p.bendAngle,maxBendAngle(p))*Math.PI/180;
  const start=p.length*p.bendStart/100,end=p.length*p.bendEnd/100,at=p.length*t;
  if(!angle||at<=start)return {x:0,z:at,theta:0};
  const radius=(end-start)/angle,q=Math.min(angle,(at-start)/radius),tail=Math.max(0,at-end);
  return {x:radius*2*Math.sin(q/2)**2+tail*Math.sin(q),z:start+radius*Math.sin(q)+tail*Math.cos(q),theta:q};
}
export function bendDimensions(p:ItbParams){
 const end=bendFrame(p,1),angle=end.theta;
 return {radius:angle?p.length*(p.bendEnd-p.bendStart)/100/angle:Infinity,offset:end.x,projection:end.z};
}
export function hasPartialBend(p:ItbParams){return p.bendAngle>0&&(p.bendStart!==0||p.bendEnd!==100);}
export const MESH_PRESETS=[{label:"Lekka",radial:120,axial:72,cap:12},{label:"Standard",radial:192,axial:110,cap:16},{label:"Precyzyjna",radial:384,axial:220,cap:24}] as const;
export function withSafeMount(p:ItbParams):ItbParams {
  // At least 2 mm material between the bore body, bolt holes and flange edge.
  const bodyOD=p.diameter+2*p.wall;
  const boltDiameter=p.boltDiameter;
  const boltCount=Math.max(2,Math.min(6,Math.round(p.boltCount)));
  const minPCD=Math.ceil(Math.max(bodyOD+boltDiameter+4,(boltDiameter+4)/Math.sin(Math.PI/boltCount))*10)/10;
  const flangeDiameter=Math.max(p.flangeDiameter,Math.ceil((minPCD+boltDiameter+4)*10)/10);
  return {...p,mountType:Math.max(0,Math.min(2,Math.round(p.mountType))),boltCount,flangeDiameter,boltCircle:Math.max(minPCD,Math.min(p.boltCircle,flangeDiameter-boltDiameter-4))};
}
export function normalizeItbParams(value: unknown): ItbParams {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("Plik nie zawiera parametrów trąbki.");
  }
  const raw = value as Record<string,unknown>;
  const result = {...DEFAULT_ITB};
  for (const field of ITB_FIELDS) {
    const input = raw[field.key];
    if (input === undefined && OPTIONAL_ADVANCED_KEYS.includes(field.key)) continue;
    if (typeof input !== "number" || !Number.isFinite(input)) {
      throw new Error(`Nieprawidłowy parametr: ${field.label}.`);
    }
    if (input < field.min || input > field.max ||
        (["ribs","mountType","boltCount","meshQuality"].includes(field.key) && !Number.isInteger(input))) {
      throw new Error(`Parametr „${field.label}” jest poza dozwolonym zakresem.`);
    }
    result[field.key] = input;
  }
  // Keep old saved projects readable. The physical bell must be wider than
  // the throat plus both walls and a minimal 2 mm flare on each side.
  const minimumBell=result.diameter+2*result.wall+4;
  if(result.bell < minimumBell)result.bell=minimumBell;
  // Recess is a hollowed inner transition, never an extra hole through the lip.
  // It must not exceed the additional exterior lip material.
  result.lipRecess=Math.min(result.lipRecess,result.lipRoll);
  if (result.ribEnd - result.ribStart < 10) {
    throw new Error("Prowadnice muszą obejmować co najmniej 10% długości trąbki.");
  }
  return withSafeMount(withSafeBend(result));
}

export function serializeItbParams(params: ItbParams): string {
  return JSON.stringify(normalizeItbParams(params), null, 2) + "\n";
}

export function itbFileStem(params: ItbParams) {
  return `RPM_ITB_${params.diameter}mm_${params.length}mm_${params.ribs}ribs${params.mountType===1?"_sleeve":params.mountType===2?"_flange":""}${params.bendAngle>0?`_bend${params.bendAngle}deg_dir${params.bendDirection}deg${hasPartialBend(params)?`_arc${params.bendStart}-${params.bendEnd}`:""}`:""}`;
}
