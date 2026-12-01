"use client";
import type {Surface} from "./fabrication";
import {workshopPrintFit} from "./print-fit";
import styles from "./tube.module.css";
export default function PrintFitInfo({mesh,lang}:{mesh:Surface;lang:"pl"|"en"}){
 const f=workshopPrintFit(mesh),tr=(pl:string,en:string)=>lang==="pl"?pl:en;
 return <div><p className={styles.hint}>{f.width.toFixed(1)} × {f.depth.toFixed(1)} × {f.height.toFixed(1)} mm · Bambu P1S</p>
 <p className={f.fits?styles.hint:styles.warning}>{f.fits?tr("Mieści się w nominalnym polu 256³ mm.","Fits nominal 256³ mm envelope."):tr("Nie mieści się w żadnej sprawdzonej płaskiej orientacji. Nie skaluj wzornika.","Does not fit any tested flat orientation. Do not scale the jig.")} {f.fits&&f.angle>0&&tr("Eksport obrócony o "+f.angle+"° bez skalowania.","Export rotated "+f.angle+"° without scaling.")} {f.fits&&tr("Sprawdź brim, podpory i strefy wyłączone w slicerze.","Check brim, supports and excluded zones in slicer.")}</p></div>;
}
