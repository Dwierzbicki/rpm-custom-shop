# ITB / MotoLab – controlled cutover

## Baseline

- Shop: `rpm-custom-shop`, Render service `srv-dbgq81rbc2fs73bcqa8g`, auto-deploy from `main`.
- Old ITB: `rpm-custom-itb-designer`, Render service `srv-dbucr5qjnfac73crs7pg`, separate origin `https://rpm-custom-itb-designer.onrender.com`.
- Old live commit: `858cca170a3687c862d6b3ecdd58b94a6d6d8785`. The staged text snapshot matches its upstream blob SHAs. The native workspace intentionally does not migrate the unused Google ITB login, archived CAM handoff or experimental CFD/SimScale viewer/model. The upstream snapshot remains for reference.
- Native ITB keeps the same canonical shop path. Project and library keys are per-account browser storage, not server-synced or a security boundary. Existing same-origin shared local records can be explicitly copied; old-origin records must be exported/imported by the user. Do not copy data silently.
- Beta access is native customer session based; no billing or subscription is active. Client bundles are not confidential and local exports cannot be revoked retroactively.

## Release gates

1. Verify both required workflows on the exact final PR HEAD, including isolated native session and browser regressions. Inspect desktop and mobile screenshots. Confirm native route build and protected Fusion assets.
2. Check shop environment has customer accounts enabled and working native registration/login/password reset; do not print secret values. Confirm the login return path and logout, revoked/expired/blocked session behavior. Do not weaken the global pilot gate.
3. Before merging (which triggers auto-deploy), confirm the production rollback target and access to Render. Keep old service running for rollback until the new shop deploy is live and validated.
4. Smoke-test canonical shop paths, guest denial, authenticated ITB, 3D picking, PDF/STL/3MF/Fusion export and unaffected shopping/checkout. Verify account-specific local saves and manual legacy import.
5. Suspend the old public ITB service after the new version is proven. Verify its direct URL can no longer run ITB. Do not delete the repository or service; preserve rollback. Do not retire Road Assistance.
6. If new release fails, restore previous shop deploy and old ITB service together as needed. This rollback returns to the previous access policy; record the incident and do not claim MotoLab is protected while the old origin remains accessible.

Record actual CI, production deploy IDs and smoke evidence in the PR before marking the migration complete. No production changes are performed by this document.
