import type {ProductOptionGroup} from '../data';
import type {ProductTechnical} from './fmic-technical';
import type {StorefrontVariantFamily} from './storefront-variants';

export type FmicCatalogAudience='storefront'|'preview';
export type FmicItem={sku:string;name:string;proposed_gross:string;available:boolean;image:string|null};
export type FmicCatalogDetail={product:Omit<FmicItem,'image'>&{images:string[];target_category:string[];ean:string;mpn:string;brand:string;shipping_weight:string;description?:string;technical?:ProductTechnical;manual_id?:number;manual_stock_status?:'available'|'order'|'unavailable';leadTime?:string;configurable?:boolean;optionGroups?:ProductOptionGroup[];spec_sources?:{label:string;url:string;scope:string}[]};related:FmicItem[];variantFamily?:StorefrontVariantFamily|null};
