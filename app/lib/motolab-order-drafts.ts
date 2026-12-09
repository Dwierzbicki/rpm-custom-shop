import {parseMotoLabCheckout,type MotoLabCheckoutInput} from './motolab-checkout';
import {isValidIdempotencyKey} from './order-idempotency';
export const MOTOLAB_DRAFT_LIMIT=100;
export const MOTOLAB_DRAFT_PAGE_SIZE=20;
export type MotoLabDraftInput=MotoLabCheckoutInput&{requestKey:string;expectedRevision:number;expectedTotalMinor:number};
export type MotoLabOrderDraft={id:string;period:30|365;currency:'PLN';revision:string;baseMinor:number;totalMinor:number;discountPercent:number;createdAt:string;status:'test_only'};
export function parseMotoLabDraftInput(value:unknown):MotoLabDraftInput|null{
 const checkout=parseMotoLabCheckout(value);if(!checkout)return null;
 const v=value as Record<string,unknown>,{requestKey,expectedRevision,expectedTotalMinor}=v;
 if(!isValidIdempotencyKey(requestKey)||typeof expectedRevision!=='number'||!Number.isSafeInteger(expectedRevision)||expectedRevision<0||typeof expectedTotalMinor!=='number'||!Number.isInteger(expectedTotalMinor)||expectedTotalMinor<1||expectedTotalMinor>1000000)return null;
 return {...checkout,requestKey:requestKey.toLowerCase(),expectedRevision,expectedTotalMinor};
}
export function motolabDraftsEnabled(){return process.env.MOTOLAB_CHECKOUT_PREVIEW_ENABLED==='1'&&process.env.MOTOLAB_ORDER_PILOT_ENABLED==='1'}
