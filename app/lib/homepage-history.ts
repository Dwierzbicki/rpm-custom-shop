import {parseHomepage,type HomepageSettings} from './homepage-settings';
export const HOMEPAGE_HISTORY_PAGE_SIZE=20;
export type HomepageHistoryEntry={homepage:HomepageSettings;publishedAt:string;current:boolean};
export type HomepageHistoryPage={entries:HomepageHistoryEntry[];nextBefore:number|null};
export function parseHomepageHistoryBefore(value:string):number|null{
 if(value!==value.trim()||!/^[1-9][0-9]{0,15}$/.test(value))return null;
 const n=Number(value);return Number.isSafeInteger(n)&&n<Number.MAX_SAFE_INTEGER?n:null;
}
/** Reuse the current optimistic concurrency revision, never publish an older revision number. */
export function homepageRestoreDraft(snapshot:unknown,currentRevision:number):HomepageSettings|null{
 const parsed=parseHomepage(snapshot);
 if(!parsed||parsed.revision>=currentRevision)return null;
 return parseHomepage({...parsed,revision:currentRevision});
}
