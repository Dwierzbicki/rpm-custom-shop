import {getDbPool} from './db';
import {COMPONENT_SEED,validateComponents,type ComponentRow} from './engine-components';
const KEY='engine_geometry_components_v1';
export async function getComponents():Promise<ComponentRow[]>{
 const r=await getDbPool().query('SELECT data FROM rpm_shop_settings WHERE key=$1',[KEY]);
 if(!r.rows.length)return COMPONENT_SEED;
 const rows=r.rows[0].data;
 if(!validateComponents(rows))throw Error('Invalid stored component catalog');
 return rows;
}
export async function saveComponents(rows:ComponentRow[]){
 await getDbPool().query('INSERT INTO rpm_shop_settings(key,data,updated_at) VALUES($1,$2::jsonb,NOW()) ON CONFLICT(key) DO UPDATE SET data=EXCLUDED.data,updated_at=NOW()',[KEY,JSON.stringify(rows)]);
}
