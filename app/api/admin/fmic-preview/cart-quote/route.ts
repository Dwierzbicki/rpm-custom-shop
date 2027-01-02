import {respondToFmicQuotes} from '../../../../lib/fmic-quote-route';
import {CART_QUOTE_LIMIT} from '../../../../lib/fmic-quote-limits';
// The existing admin-session and trusted-origin middleware protects this read-only quote.
export const runtime='nodejs';
export const dynamic='force-dynamic';
export async function POST(request:Request){return respondToFmicQuotes(request,CART_QUOTE_LIMIT,true)}
