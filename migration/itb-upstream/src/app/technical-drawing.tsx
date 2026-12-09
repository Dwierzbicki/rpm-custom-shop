"use client";
import {useMemo} from "react";
import type * as THREE from "three";
import type {ItbParams} from "../lib/itb-design";
import {drawingSvg} from "../lib/technical-drawing";
export default function TechnicalDrawing({params,geometry}:{params:ItbParams;geometry:THREE.BufferGeometry}){
 const svg=useMemo(()=>drawingSvg(params,geometry),[params,geometry]);
 const src="data:image/svg+xml;charset=utf-8,"+encodeURIComponent(svg);
 return <div className="overflow-auto rounded bg-white"><img src={src} className="block h-auto w-full min-w-[700px]" alt="Arkusz A3: przekrój A-A, plan mocowania i widok wlotu z wymiarami"/></div>;
}
