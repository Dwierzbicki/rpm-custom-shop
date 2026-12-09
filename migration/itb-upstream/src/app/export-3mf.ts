import * as THREE from "three";
import { zipStored } from "../lib/zip";

export function export3MF(geometry: THREE.BufferGeometry): Blob {
  const encoder = new TextEncoder();
  const pos = geometry.getAttribute("position");
  const index = geometry.getIndex();
  if (!pos || pos.itemSize !== 3) throw new Error("Brak poprawnych wierzchołków");
  const vertices: string[] = [], triangles: string[] = [];
  let minZ = Infinity;
  for (let i=0;i<pos.count;i++) minZ = Math.min(minZ,pos.getZ(i));
  // Orient the printed model on the slicer build plate (z=0).
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    if (![x, y, z].every(Number.isFinite)) throw new Error("Nieprawidłowe współrzędne");
    vertices.push(`<vertex x="${x}" y="${y}" z="${z-minZ}"/>`);
  }
  const count = index ? index.count : pos.count;
  if (count % 3) throw new Error("Nieprawidłowa liczba indeksów");
  const edges = new Map<string,{count:number;orientation:number}>();
  const addEdge = (from:number,to:number) => {
    const key = `${Math.min(from,to)}:${Math.max(from,to)}`;
    const edge = edges.get(key) ?? {count:0,orientation:0};
    edge.count++;
    edge.orientation += from<to ? 1 : -1;
    edges.set(key,edge);
  };
  for (let i = 0; i < count; i += 3) {
    const a = index ? index.getX(i) : i;
    const b = index ? index.getX(i + 1) : i + 1;
    const c = index ? index.getX(i + 2) : i + 2;
    if (a===b || b===c || c===a || ![a,b,c].every(v=>Number.isInteger(v)&&v>=0&&v<pos.count)) throw new Error("Nieprawidłowe indeksy trójkąta");
    addEdge(a,b); addEdge(b,c); addEdge(c,a);
    triangles.push(`<triangle v1="${a}" v2="${b}" v3="${c}"/>`);
  }
  for (const edge of edges.values()) {
    if (edge.count!==2 || edge.orientation!==0) throw new Error("Siatka 3D nie jest szczelna (otwarta krawędź lub odwrócone ściany).");
  }
  const model = `<?xml version="1.0" encoding="UTF-8"?>
<model xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02" unit="millimeter" xml:lang="en-US">
<metadata name="Title">RPM Custom ITB</metadata>
<resources><object id="1" type="model" name="ITB trumpet"><mesh><vertices>${vertices.join("")}</vertices><triangles>${triangles.join("")}</triangles></mesh></object></resources>
<build><item objectid="1"/></build></model>`;
  return zipStored([
    { name: "[Content_Types].xml", data: encoder.encode(`<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>`) },
    { name: "_rels/.rels", data: encoder.encode(`<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>`) },
    { name: "3D/3dmodel.model", data: encoder.encode(model) }
  ], "model/3mf");
}
