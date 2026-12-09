import * as THREE from "three";
import { STLExporter } from "three/examples/jsm/exporters/STLExporter.js";
import { createItbGeometry } from "./itb-geometry";
import type { ItbParams } from "./itb-design";
import { serializeItbParams, hasPartialBend } from "./itb-design";
import { assertValidMesh } from "./mesh-validation";
import { zipStored } from "./zip";

const ASSETS=[
  ["RPM_ITB_Import.py","/fusion/RPM_ITB_Import.py"],
  ["RPM_ITB_Import.manifest","/fusion/RPM_ITB_Import.manifest"],
  ["README.txt","/fusion/README.txt"],
] as const;

/**
 * Packages the actual Fusion API script together with the current CAD parameters.
 * The download is a ZIP containing a runnable Fusion Script, not an .f3d or STEP.
 */
export async function exportFusionPackage(params:ItbParams,mode:"full"|"body-only"="full"):Promise<Blob> {

  const encoder=new TextEncoder();
  const files: {name:string;data:Uint8Array}[] = [];
  for (const [name,url] of ASSETS) {
    const response=await fetch((process.env.NEXT_PUBLIC_ITB_BASE_PATH ?? "") + url,{cache:"no-store"});
    if(!response.ok) throw new Error(`Nie można pobrać skryptu Fusion (${name}, HTTP ${response.status}).`);
    files.push({name:`RPM_ITB_Import/${name}`,data:new Uint8Array(await response.arrayBuffer())});
  }
  files.push({name:"RPM_ITB_Import/rpm-itb-project.json",data:encoder.encode(serializeItbParams(params))});
  files.push({name:"RPM_ITB_Import/fusion-import-options.json",data:encoder.encode(JSON.stringify({mode,quality:"fast"},null,2)+"\n")});
  if(params.bendAngle>0||params.mountType>0){
    const geometry=createItbGeometry(mode==="body-only"?{...params,ribs:0}:params);
    const material=new THREE.MeshBasicMaterial();
    try{
      assertValidMesh(geometry);
      const mesh=new THREE.Mesh(geometry,material);
      // Align mounting plane center to CAD origin; retain bend direction.
      mesh.position.z=params.length/2;
      mesh.updateMatrixWorld(true);
      const data=new STLExporter().parse(mesh,{binary:true});
      if(typeof data==="string")throw new Error("Nie udało się utworzyć referencyjnego STL.");
      files.push({name:"RPM_ITB_Import/RPM_ITB_reference.stl",data:new Uint8Array(data.buffer,data.byteOffset,data.byteLength)});
    }finally{geometry.dispose();material.dispose();}
    if(params.bendAngle>0&&params.mountType===0&&!hasPartialBend(params))files.push({name:"RPM_ITB_Import/README_BEND.txt",data:encoder.encode("Wygięta trąbka: uruchom skrypt Fusion. Tworzy przybliżony gładki model CAD Loft/Cut w nowym dokumencie Direct Modeling, a następnie STEP. Jeśli operacja CAD zawiedzie, skrypt otworzy osobny dokument i zaimportuje referencyjny STL (siatka, nie STEP). STL jest zgodny z podglądem 3D, z podstawą korpusu na Z=0. Można go także wczytać ręcznie Insert Mesh, jednostki mm.\n")});
  }
  if(hasPartialBend(params))files.push({name:"RPM_ITB_Import/README_PARTIAL_BEND.txt",data:encoder.encode("Gięcie odcinkowe: skrypt importuje dokładny referencyjny STL w mm. Natywne CAD/STEP tego wariantu nie jest obsługiwane. W Fusion można użyć Insert Mesh.\n")});
  if(params.mountType>0)files.push({name:"RPM_ITB_Import/README_MOUNT.txt",data:encoder.encode("Model z mocowaniem: zaimportuj RPM_ITB_reference.stl jako siatkę w mm. Skrypt Fusion otwiera tę samą siatkę; natywne CAD/STEP mocowania nie jest jeszcze obsługiwane.\n")});
  return zipStored(files);
}
