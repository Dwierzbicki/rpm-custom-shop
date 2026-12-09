#!/usr/bin/env python3
"""Inspect a generic 3MF ZIP, XML, and triangle manifold using Python stdlib."""
import sys
import zipfile
import xml.etree.ElementTree as ET
from collections import defaultdict
from pathlib import Path

NS = "{http://schemas.microsoft.com/3dmanufacturing/core/2015/02}"

def main(path):
    with zipfile.ZipFile(path) as archive:
        bad = archive.testzip()
        if bad: raise ValueError("Bad ZIP CRC: " + bad)
        names = set(archive.namelist())
        required = {"[Content_Types].xml", "_rels/.rels", "3D/3dmodel.model"}
        if missing := required - names:
            raise ValueError("Missing 3MF files: " + ", ".join(sorted(missing)))
        ET.fromstring(archive.read("[Content_Types].xml"))
        ET.fromstring(archive.read("_rels/.rels"))
        root = ET.fromstring(archive.read("3D/3dmodel.model"))
    mesh = root.find(".//" + NS + "mesh")
    if mesh is None: raise ValueError("No core mesh in 3MF")
    verts = mesh.findall("./" + NS + "vertices/" + NS + "vertex")
    tris = mesh.findall("./" + NS + "triangles/" + NS + "triangle")
    if not verts or not tris: raise ValueError("Empty mesh")
    positions = [tuple(float(v.attrib[a]) for a in ("x","y","z")) for v in verts]
    edges = defaultdict(list)
    for i,tri in enumerate(tris):
        a,b,c = (int(tri.attrib[k]) for k in ("v1","v2","v3"))
        if len({a,b,c})!=3 or min(a,b,c)<0 or max(a,b,c)>=len(verts):
            raise ValueError(f"Invalid triangle {i}: {a} {b} {c}")
        for start,end in ((a,b),(b,c),(c,a)):
            edges[tuple(sorted((start,end)))].append((start,end))
    bad_edges = sum(len(v)!=2 for v in edges.values())
    bad_windings = sum(len(v)==2 and v[0]==v[1] for v in edges.values())
    minz,maxz = min(v[2] for v in positions),max(v[2] for v in positions)
    print(f"ZIP: OK, XML: OK, vertices: {len(verts)}, triangles: {len(tris)}")
    print(f"Bounds Z: {minz:.3f}..{maxz:.3f} mm")
    print(f"Unpaired/nonmanifold edges: {bad_edges}; same-direction edge pairs: {bad_windings}")
    if bad_edges or bad_windings: raise ValueError("Mesh has topology problems")
    print("3MF package and indexed manifold topology: OK")
    print("NOTE: This check does not replace Bambu Studio slice/print verification.")

if __name__ == "__main__":
    if len(sys.argv)!=2: raise SystemExit("Usage: python3 scripts/validate_3mf.py model.3mf")
    try: main(Path(sys.argv[1]))
    except Exception as exc: raise SystemExit(f"3MF INVALID: {exc}")
