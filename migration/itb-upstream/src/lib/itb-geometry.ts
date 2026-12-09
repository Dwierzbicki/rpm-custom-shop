import * as THREE from "three";
import { bendFrame, MESH_PRESETS, withSafeMount, type ItbParams } from "./itb-design";

const TAU=Math.PI*2;
export const ITB_RADIAL_SEGMENTS=192;
export const ITB_AXIAL_SEGMENTS=110;

function smoothstep(x:number) {
  const t=Math.max(0,Math.min(1,x));
  return t*t*(3-2*t);
}

export function baseBoreRadius(params:ItbParams,t:number):number {
  const base=params.diameter/2;
  const outerBell=Math.max(params.bell/2,base+params.wall+2);
  const start=params.flareStart/100;
  const progress=Math.max(0,Math.min(1,(t-start)/(1-start)));
  const flare=Math.pow(progress,params.flareCurve);
  return base+(outerBell-base-params.wall)*flare;
}

/**
 * Signed lip transition:
 *  positive (+mm): original long, gentle external shoulder;
 *  negative (-mm): delayed curl with a pronounced undercut immediately
 *  behind the lip. The two concentric skins share the SAME easing, so
 *  the original wall thickness is preserved throughout the shoulder.
 *  0 means a very short transition (1 mm), not a division by zero.
 */
function lipBlend(params:ItbParams,t:number):number {
  if(params.lipRoll<=0)return 0;
  const signedLength=params.lipBlendLength;
  // Negative positions use a fixed shoulder zone; only the strength of
  // the return curl increases as the control moves farther below zero.
  const span=signedLength<0?Math.min(15,params.length):Math.max(1,signedLength);
  const blendStart=Math.max(0,1-span/params.length);
  const eased=smoothstep((t-blendStart)/(1-blendStart));
  if(signedLength>=0)return eased;
  // Negative values tuck the shoulder back beneath the rolled mouth.
  // Larger negative magnitude gives a more defined return edge.
  const returnPower=1+5*Math.min(span/25,1);
  return Math.pow(eased,returnPower);
}

/**
 * A real hollow/concave entry on the INNER face of the bellmouth.
 * A smooth outward relief removes the visually thick block at the rim
 * and maintains at least the original wall thickness along the blend.
 */
export function innerLipRadius(params:ItbParams,t:number):number {
  const recess=Math.min(params.lipRoll,Math.max(0,params.lipRecess));
  return baseBoreRadius(params,t)+recess*lipBlend(params,t);
}

/** Exterior wall curl. The inner relief and outer lip use the same axial blend. */
export function outerWallRadius(params:ItbParams,t:number):number {
  return baseBoreRadius(params,t)+params.wall+params.lipRoll*lipBlend(params,t);
}

/** Rounded axial bulge of the rolled entrance edge in mm (zero for flat rims). */
export function lipAxialDepth(params:ItbParams):number {
  return params.lipRoll>0 ? (params.wall+params.lipRoll)/2 : 0;
}

export function boreRadius(params:ItbParams, t:number, angle:number):number {
  let inner=innerLipRadius(params,t);
  if (params.ribs>0 && params.ribHeight>0) {
    const start=params.ribStart/100;
    const end=params.ribEnd/100;
    const envelope=smoothstep((t-start)/.13)*smoothstep((end-t)/.13);
    const phase=angle-(params.twist*Math.PI/180)*t;
    const sector=Math.atan2(Math.sin(phase*params.ribs),Math.cos(phase*params.ribs))/params.ribs;
    const arc=inner*Math.abs(sector);
    const q=arc/Math.max(.5,params.ribWidth/2);
    if(q<1) inner-=params.ribHeight*envelope*Math.pow(.5+.5*Math.cos(Math.PI*q),1.2);
  }
  return inner;
}

/** Closed wall thickness, open bore and a flat annular outlet ready for CAD mounting. */
export function createItbGeometry(params:ItbParams):THREE.BufferGeometry {
  const preset=MESH_PRESETS[params.meshQuality]??MESH_PRESETS[1];
  const radial=preset.radial, axial=preset.axial;
  const positions:number[]=[];
  const indices:number[]=[];
  // Sweep circular sections perpendicular to a constant-curvature centerline.
  // Length is measured along the centerline; the mounting plane stays fixed.
  const frames=Array.from({length:axial+1},(_,i)=>bendFrame(params,i/axial));
  const direction=params.bendDirection*Math.PI/180;
  const dx=Math.cos(direction),dy=Math.sin(direction);
  const pushPoint=(x:number,y:number,t:number,capDepth=0)=>{
    const frame=frames[Math.round(t*axial)];
    if(!frame.theta){positions.push(x,y,frame.z-params.length/2+capDepth);return;}
    const c=Math.cos(frame.theta),s=Math.sin(frame.theta),u=x*dx+y*dy;
    const shift=frame.x+(c-1)*u+capDepth*s;
    positions.push(x+shift*dx,y+shift*dy,-params.length/2+frame.z-u*s+capDepth*c);
  };
  // Both skins use the same angular index at the seam for a watertight solid.
  for(let skin=0;skin<2;skin++) {
    for(let i=0;i<=axial;i++) {
      const t=i/axial;
      for(let j=0;j<radial;j++) {
        const angle=j/radial*TAU;
        const inner=boreRadius(params,t,angle);
        const radius=skin===0?inner:outerWallRadius(params,t);
        pushPoint(radius*Math.cos(angle),radius*Math.sin(angle),t);
      }
    }
  }
  const skinCount=(axial+1)*radial;
  for(let skin=0;skin<2;skin++) {
    for(let i=0;i<axial;i++) for(let j=0;j<radial;j++) {
      const a=skin*skinCount+i*radial+j;
      const b=skin*skinCount+i*radial+(j+1)%radial;
      const c=a+radial, d=b+radial;
      if(skin===0) indices.push(a,c,b,b,c,d);
      else indices.push(a,b,c,b,d,c);
    }
  }
  // Replace only the outlet annular face when a mount is enabled.
  // Shared indices join the mount and original body into a single closed mesh.
  const mount=withSafeMount(params);
  const baseInner=Array.from({length:radial},(_,j)=>j);
  const baseOuter=Array.from({length:radial},(_,j)=>skinCount+j);
  const ring=(radius:number,z:number,count:number=radial,cx=0,cy=0)=>{
    const start=positions.length/3;
    for(let j=0;j<count;j++){
      const a=j/count*TAU;
      positions.push(cx+radius*Math.cos(a),cy+radius*Math.sin(a),z);
    }
    return Array.from({length:count},(_,j)=>start+j);
  };
  const walls=(top:number[],bottom:number[],outside:boolean)=>{
    for(let j=0;j<top.length;j++){
      const k=(j+1)%top.length,a=top[j],b=top[k],c=bottom[j],d=bottom[k];
      if(outside)indices.push(a,c,b,b,c,d);
      else indices.push(a,b,c,b,d,c);
    }
  };
  const face=(outer:number[],holes:number[][],up:boolean)=>{
    const xy=(i:number)=>new THREE.Vector2(positions[3*i],positions[3*i+1]);
    const ids=[...outer,...holes.flat()];
    const triangles=THREE.ShapeUtils.triangulateShape(outer.map(xy),holes.map(h=>h.map(xy)));
    for(const tri of triangles){
      const [a,b,c]=tri.map(i=>ids[i]);
      const cross=(positions[3*b]-positions[3*a])*(positions[3*c+1]-positions[3*a+1])-(positions[3*b+1]-positions[3*a+1])*(positions[3*c]-positions[3*a]);
      if((cross>0)===up)indices.push(a,b,c);else indices.push(a,c,b);
    }
  };
  if(mount.mountType===0){
    // Identical topology and vertex order for legacy projects.
    for(let j=0;j<radial;j++){
      const a=j,b=(j+1)%radial,c=skinCount+a,d=skinCount+b;
      indices.push(a,b,c,b,d,c);
    }
  }else if(mount.mountType===1){
    const z=-params.length/2-mount.sleeveLength;
    const inner=ring(params.diameter/2,z);
    const outer=ring(params.diameter/2+params.wall,z);
    walls(baseOuter,outer,true);walls(baseInner,inner,false);
    for(let j=0;j<radial;j++){
      const k=(j+1)%radial;indices.push(inner[j],inner[k],outer[j],inner[k],outer[k],outer[j]);
    }
  }else{
    const topZ=-params.length/2, bottomZ=topZ-mount.flangeThickness;
    const top=ring(mount.flangeDiameter/2,topZ);
    const bottom=ring(mount.flangeDiameter/2,bottomZ);
    const inner=ring(params.diameter/2,bottomZ);
    const topHoles:number[][]=[],bottomHoles:number[][]=[];
    for(let k=0;k<mount.boltCount;k++){
      const a=k/mount.boltCount*TAU,x=mount.boltCircle/2*Math.cos(a),y=mount.boltCircle/2*Math.sin(a);
      topHoles.push(ring(mount.boltDiameter/2,topZ,48,x,y));
      bottomHoles.push(ring(mount.boltDiameter/2,bottomZ,48,x,y));
    }
    face(top,[baseOuter,...topHoles],true);
    face(bottom,[inner,...bottomHoles],false);
    walls(top,bottom,true);walls(baseInner,inner,false);
    topHoles.forEach((h,i)=>walls(h,bottomHoles[i],false));
  }

  if(params.lipRoll<=0) {
    // Original flat lip, preserved for existing designs.
    for(let j=0;j<radial;j++) {
      const a=axial*radial+j, b=axial*radial+(j+1)%radial;
      const c=skinCount+a, d=skinCount+b;
      indices.push(a,c,b,b,c,d);
    }
  } else {
    // A curved semi-elliptical bead joins the inner and outer tip rings.
    // Shared vertices across the bead and skins keep the STL/3MF manifold.
    const capSegments=preset.cap;
    const innerR=innerLipRadius(params,1);
    const outerR=outerWallRadius(params,1);
    const bulge=lipAxialDepth(params);
    const capBase=positions.length/3;
    for(let k=1;k<capSegments;k++) {
      const phi=k*Math.PI/capSegments;
      const radius=innerR+(outerR-innerR)*(1-Math.cos(phi))/2;
      const depth=bulge*Math.sin(phi);
      for(let j=0;j<radial;j++) {
        const angle=j/radial*TAU;
        pushPoint(radius*Math.cos(angle),radius*Math.sin(angle),1,depth);
      }
    }
    const at=(k:number,j:number):number=>{
      const wrapped=j%radial;
      if(k===0)return axial*radial+wrapped;
      if(k===capSegments)return skinCount+axial*radial+wrapped;
      return capBase+(k-1)*radial+wrapped;
    };
    for(let k=0;k<capSegments;k++) for(let j=0;j<radial;j++) {
      const a=at(k,j), b=at(k,j+1);
      const cc=at(k+1,j), d=at(k+1,j+1);
      indices.push(a,cc,b,b,cc,d);
    }
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute("position",new THREE.Float32BufferAttribute(positions,3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}
