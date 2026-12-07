/** Conservative feed policy. A suspicious snapshot must not replace the last known good catalogue. */
export const FMIC_SYNC_INTERVAL_HOURS=24;
export const FMIC_STALE_HOURS=48;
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
