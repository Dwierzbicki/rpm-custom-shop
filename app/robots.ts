import type {MetadataRoute} from 'next';
export default function robots():MetadataRoute.Robots{return {rules:{userAgent:'*',disallow:'/',allow:['/konfigurator-kolektora', '/optimized/social-card.jpg$', '/manifold-workshop-social.jpg$']}}}
