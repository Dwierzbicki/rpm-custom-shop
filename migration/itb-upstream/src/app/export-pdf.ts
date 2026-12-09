"use client";
import type * as THREE from "three";
import type {ItbParams} from "../lib/itb-design";
import {drawingPdf} from "../lib/technical-drawing";
export function createTechnicalPdf(geometry:THREE.BufferGeometry,p:ItbParams):Blob{return drawingPdf(p,geometry);}
