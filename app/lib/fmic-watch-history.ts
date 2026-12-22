import {getDbPool} from './db';
import type {Snapshot} from './fmic-watch';

let ready:Promise<void>|undefined;
function setup(){
 if(!ready)ready=getDbPool().query(`CREATE TABLE IF NOT EXISTS rpm_fmic_competitor_daily(
  sku text NOT NULL,shop text NOT NULL,day date NOT NULL,checked timestamptz NOT NULL,
  cents bigint NOT NULL CHECK(cents>0),rpm bigint CHECK(rpm>0),
  PRIMARY KEY(sku,shop,day))`).then(()=>{}).catch(error=>{ready=undefined;throw error});
 return ready;
}
export async function savePrices(rows:Snapshot[]){
 await setup();
 await getDbPool().query(`INSERT INTO rpm_fmic_competitor_daily(sku,shop,day,checked,cents,rpm)
  SELECT r.sku,r.shop,(r.checked AT TIME ZONE 'Europe/Warsaw')::date,r.checked,r.cents,round(c.proposed_gross*100)::bigint
  FROM jsonb_to_recordset($1::jsonb) r(sku text,shop text,checked timestamptz,cents bigint)
  JOIN rpm_fmic_catalog c ON c.sku=r.sku
  WHERE r.cents>0 AND c.available AND c.proposed_gross>0 AND c.data->>'feed_missing' IS DISTINCT FROM 'true'
  AND (CASE WHEN r.shop='Sidovski' THEN starts_with(c.name,c.sku||':') ELSE c.name ILIKE '%Turbosmart%' END)
  ON CONFLICT(sku,shop,day) DO UPDATE SET checked=excluded.checked,cents=excluded.cents,rpm=excluded.rpm
  WHERE excluded.checked>rpm_fmic_competitor_daily.checked`,[JSON.stringify(rows)]);
}
export async function priceHistory(sku:string,shop:string){
 await setup();
 return (await getDbPool().query(`SELECT to_char(day,'YYYY-MM-DD') AS day,cents::float8 AS cents,rpm::float8 AS rpm
  FROM rpm_fmic_competitor_daily WHERE sku=$1 AND shop=$2
  AND day>=(now() AT TIME ZONE 'Europe/Warsaw')::date-29 ORDER BY day`,[sku,shop])).rows;
}
