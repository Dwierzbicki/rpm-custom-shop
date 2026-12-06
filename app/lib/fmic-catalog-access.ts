/** The password-protected pilot always has access. An open site opts in separately. */
export function isFmicCatalogEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
  return env.SITE_LOCK_ENABLED === '1' || env.FMIC_PUBLIC_CATALOG_ENABLED === '1';
}

/** Activate only after RPM approves FMIC prices and fulfillment terms. */
export function isFmicCheckoutEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
  return env.FMIC_CHECKOUT_ENABLED === '1' && isFmicCatalogEnabled(env);
}
