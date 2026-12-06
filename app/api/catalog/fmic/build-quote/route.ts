import {respondToFmicQuotes} from '../../../../lib/fmic-quote-route';
import {BUILD_QUOTE_LIMIT} from '../../../../lib/fmic-quote-limits';

export const runtime='nodejs';
export const dynamic='force-dynamic';

export async function POST(request:Request){
 return respondToFmicQuotes(request,BUILD_QUOTE_LIMIT);
}
