"use client";
import type * as THREE from "three";
import type {ItbParams} from "./itb-design";
import {drawingPdf} from "./technical-drawing";
export function createTechnicalPdf(geometry:THREE.BufferGeometry,p:ItbParams):Blob{return drawingPdf(p,geometry);}
