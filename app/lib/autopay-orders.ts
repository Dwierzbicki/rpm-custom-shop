import {getDbPool} from './db';
import type {AutopayNotification} from './autopay';

let autopayIndex:Promise<unknown>|undefined;
export async function ensureAutopayOrderIndex(){
 autopayIndex??=getDbPool().query(
  "CREATE UNIQUE INDEX IF NOT EXISTS rpm_orders_autopay_reference ON rpm_orders ((customer#>>'{payment,reference}')) WHERE customer#>>'{payment,method}'='autopay'");
 try{await autopayIndex;}catch(error){autopayIndex=undefined;throw error;}
}

export async function applyAutopayNotification(event:AutopayNotification){
 const next=event.status==='SUCCESS'?'paid':event.status==='FAILURE'?'failed':'pending';
 const result=await getDbPool().query(
  `UPDATE rpm_orders SET customer=jsonb_set(customer,'{payment}',(customer->'payment')||
     jsonb_build_object('status',
       CASE WHEN customer#>>'{payment,status}'='paid' THEN 'paid'
            WHEN $4='pending' AND customer#>>'{payment,status}'='failed' THEN 'failed'
            ELSE $4 END,
       'remoteId', CASE WHEN customer#>>'{payment,status}'='paid'
                        THEN customer#>>'{payment,remoteId}' ELSE $3 END))
   WHERE customer#>>'{payment,method}'='autopay'
     AND customer#>>'{payment,reference}'=$1 AND total=$2::numeric
     AND ($4<>'paid' OR customer#>>'{payment,status}'<>'paid' OR customer#>>'{payment,remoteId}'=$3)`,
  [event.reference,event.amount,event.remoteId,next]);
 return result.rowCount===1;
}

export async function getAutopayOrder(reference:string){
 const result=await getDbPool().query<{id:string;total:string;email:string;status:string}>(
  `SELECT id,total,customer->>'email' AS email,customer#>>'{payment,status}' AS status
   FROM rpm_orders WHERE customer#>>'{payment,method}'='autopay' AND customer#>>'{payment,reference}'=$1`,
  [reference]);
 return result.rows[0]??null;
}
