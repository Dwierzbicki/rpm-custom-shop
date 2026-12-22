export class ScheduledFeedDateError extends Error {
 constructor(){super('Import automatyczny wstrzymany. Sprawdź datę Last-Modified pliku FMIC (limit 48 h) i historię importu.');this.name='ScheduledFeedDateError'}
}
export function scheduledFeedDateValid(value:string|null,previous:string|null,now=Date.now()){
 if(!value||feedAge(value,now)!=='fresh')return false;
 const timestamp=Date.parse(value);
 // Require the standard HTTP date, not a permissively parsed string such as "12".
 if(new Date(timestamp).toUTCString()!==value)return false;
 return !previous||timestamp>=Date.parse(previous);
}

/** Conservative feed policy. A suspicious snapshot must not replace the last known good catalogue. */
export const FMIC_SYNC_INTERVAL_HOURS=24;
export const FMIC_STALE_HOURS=48;
export const FMIC_MAX_FEED_BYTES=512*1024*1024;
export function feedSizeIssue(bytes:number,expected:number|null,complete=false){
 if(!Number.isSafeInteger(bytes)||bytes<0||bytes>FMIC_MAX_FEED_BYTES)return 'XML exceeds size limit';
 if(expected!==null&&(!Number.isSafeInteger(expected)||expected<1||expected>FMIC_MAX_FEED_BYTES))return 'Invalid XML Content-Length';
 if(complete&&(bytes===0||expected!==null&&bytes!==expected))return 'Incomplete XML download';
 if(expected!==null&&bytes>expected)return 'XML exceeds declared size';
 return null;
}
export type FeedCounts={total:number;available:number};
export function feedImportIssue(before:FeedCounts,after:FeedCounts):string|null{
 if(![before.total,before.available,after.total,after.available].every(n=>Number.isSafeInteger(n)&&n>=0)||before.available>before.total||after.available>after.total||after.total===0)return 'Niepoprawna liczba produktów.';
 if(before.total>0&&after.total<Math.ceil(before.total*.7))return 'Feed zawiera mniej niż 70% poprzedniego katalogu.';
 if(before.available>0&&after.available<Math.ceil(before.available*.5))return 'Podejrzany spadek dostępności: poniżej 50% poprzedniego stanu.';
 return null;
}
export function feedAge(importedAt:string|null,now=Date.now()):'unknown'|'fresh'|'stale'{
 if(!importedAt)return 'unknown';
 const time=Date.parse(importedAt);
 if(!Number.isFinite(time)||time>now+5*60*1000)return 'unknown';
 return now-time>FMIC_STALE_HOURS*3600000?'stale':'fresh';
}
