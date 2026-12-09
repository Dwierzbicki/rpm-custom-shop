import {getDbPool} from './db';
import {DEFAULT_MOTOLAB_COMMERCIAL,parseMotoLabCommercial,type MotoLabCommercial} from './motolab-commercial';
const key='motolab-commercial-v1';
export async function getMotoLabCommercial():Promise<MotoLabCommercial>{
 try{
  const result=await getDbPool().query<{data:unknown}>('SELECT data FROM rpm_shop_settings WHERE key=$1',[key]);
  if(!result.rows.length)return DEFAULT_MOTOLAB_COMMERCIAL;
  const parsed=parseMotoLabCommercial(result.rows[0].data);
  if(!parsed)throw Error('Invalid stored MotoLab commercial settings');
  return parsed;
 }catch(error){if((error as {code?:string})?.code==='42P01')return DEFAULT_MOTOLAB_COMMERCIAL;throw error}
}
export async function saveMotoLabCommercial(input:MotoLabCommercial):Promise<MotoLabCommercial|null>{
 const validated=parseMotoLabCommercial(input);
 const next=validated&&parseMotoLabCommercial({...validated,revision:validated.revision+1});
 if(!next||!validated)throw Error('Invalid MotoLab commercial settings');
 const db=getDbPool();
 await db.query('CREATE TABLE IF NOT EXISTS rpm_shop_settings (key TEXT PRIMARY KEY,data JSONB NOT NULL,updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW())');
 const result=validated.revision===0
  ?await db.query('INSERT INTO rpm_shop_settings(key,data,updated_at) VALUES($1,$2::jsonb,NOW()) ON CONFLICT(key) DO NOTHING RETURNING key',[key,JSON.stringify(next)])
  :await db.query("UPDATE rpm_shop_settings SET data=$2::jsonb,updated_at=NOW() WHERE key=$1 AND data->>'revision'=$3 RETURNING key",[key,JSON.stringify(next),String(validated.revision)]);
 return result.rowCount===1?next:null;
}
