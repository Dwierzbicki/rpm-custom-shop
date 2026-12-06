import {listingResponse} from '../../../lib/fmic-catalog-http';

export const runtime='nodejs';
export const dynamic='force-dynamic';

export function GET(request:Request){
 return listingResponse(new URL(request.url).searchParams,'storefront');
}
