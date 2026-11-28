import {families} from './catalog';
import {oeQuotes,industrialCandidates,industrialQuotes,QUOTE_DATE,type OeQuote,type IndustrialQuote} from './m54-purchase-quotes';
import {aftermarketQuotes,AFTERMARKET_DATE,type AftermarketQuote} from './m54-aftermarket-quotes';
export type PurchaseResearchProfile={engine:string;oeQuotes:Record<string,OeQuote>;industrialQuotes:Record<string,IndustrialQuote>;industrialCandidates:ReadonlySet<string>;aftermarketQuotes:Record<string,AftermarketQuote>;excludedOems:ReadonlySet<string>;exclusionNote:string;quoteDate:string;aftermarketDate:string;oeLabel:string;oeSupplier:string;sourceSummary:string};
const profiles:Record<string,PurchaseResearchProfile>={
 M54B30:{engine:'M54B30',oeQuotes,industrialQuotes,industrialCandidates,aftermarketQuotes,excludedOems:new Set(['07119905739']),exclusionNote:'OEM 07119905739: możliwe powtórzenie 16 i 8 szt. w schematach.',quoteDate:QUOTE_DATE,aftermarketDate:AFTERMARKET_DATE,oeLabel:'BMW OE',oeSupplier:'BMWstore',sourceSummary:'BMWstore, WERDO, Motostacja, AUTODOC, Auto Partner, Deler'}
};
export const procurementFamilies=families;
export function getPurchaseResearch(engine:string):PurchaseResearchProfile|undefined{return Object.prototype.hasOwnProperty.call(profiles,engine)?profiles[engine]:undefined}
