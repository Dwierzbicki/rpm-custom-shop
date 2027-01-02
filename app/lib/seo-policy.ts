/** Fail closed: public release and indexing require separate explicit approvals. */
type Env=Record<string,string|undefined>;
export function seoEnabled(env:Env=process.env){return env.SHOP_AVAILABILITY_ENABLED!=='1'&&env.SITE_LOCK_ENABLED==='0'&&env.SEO_INDEXING_ENABLED==='1'}
export function seoRobots(eligible:boolean,env:Env=process.env){const index=eligible&&seoEnabled(env);return {index,follow:index}}
export function hasOnlyTrackingParams(params:Record<string,string|string[]|undefined>){
 return Object.keys(params).every(k=>/^(utm_[a-z0-9_]+|gclid|fbclid|msclkid)$/i.test(k));
}
export function productParamsIndexable(params:Record<string,string|string[]|undefined>,querySku:boolean){
 const remaining={...params};if(querySku)delete remaining.sku;return hasOnlyTrackingParams(remaining);
}
export function publicRobots(env:Env=process.env){
 if(!seoEnabled(env))return {rules:{userAgent:'*',disallow:'/',allow:['/konfigurator-kolektora','/konfigurator','/optimized/social-card.jpg$','/manifold-workshop-social.jpg$']}};
 return {rules:{userAgent:'*',disallow:['/admin/','/api/admin/','/api/health','/site-access','/rpm-office','/office-assets/']},sitemap:'https://rpmcustom.pl/sitemap.xml'};
}
