import {productResponse} from '../../../../lib/fmic-catalog-http';

export const runtime='nodejs';
export const dynamic='force-dynamic';

export function GET(request:Request){
 return productResponse(new URL(request.url).searchParams,'storefront');
}
