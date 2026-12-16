# Phase 3 local review

Use the pinned tools in the [database guide](../src/server/db/README.md) and [Auth guide](auth/README.md). All data must be synthetic. These PowerShell commands build with a test marker, check browser output and run isolated services.

```powershell
$env:Path="$PWD\.tools\node_modules\node-win-x64\bin;$PWD\.tools\node_modules\.bin;$env:Path"
$env:APP_ENV="local"
$env:APP_ORIGIN="http://127.0.0.1:3000"
$env:SUPABASE_SECRET_KEY="synthetic-sentinel-ci"
npm.cmd run lint
npm.cmd run typecheck
npm.cmd test
npm.cmd run build
npm.cmd run check:client
npm.cmd run test:db
npm.cmd run test:auth
```

The Auth harness supplies its own random test credentials. The browser test creates a disposable owner with two simulated witnesses. For supervised local inspection run `npm.cmd run test:auth -- --inspect-owner`. Chrome pauses after [the browser scenario](auth/catalogue.mjs) with the synthetic owner signed in. Use a new slug for your checks. Resume through Playwright Inspector to finish the recovery tests. No account in the generic manual harness can promote itself.

1. Open /admin/categories. Make Rings visible. Save the group. Check that a buyer cannot open the page.
2. Open /admin/products. Enter a synthetic description and material, a unique slug, size 6, tags, 69900 paise and five units. Select Rings, Earrings and two collections. Save the draft. Check the opening entry. Zero stock is recorded in the save audit without a zero movement.
3. Try a disguised text file and a valid synthetic PNG with alt text. Confirm only the second previews. The server accepts still JPEG, PNG and WebP up to 900000 bytes, 12 MP and 6000 pixels per side. It strips metadata and stages a WebP up to 1600 pixels and 1 MiB. A new upload replaces the primary photo and returns the listing to private visibility.
4. Review the saved image, listing and group visibility. Approve and publish the test product. Confirm one public result in api.listings. Change stock by −1 for damage. Verify a balance of four, event key and reason. A second tab with the previous stock revision must fail on a different event. Review history before retrying an interrupted operation.
5. Archive the listing. Check the public projection and inspect the retained movement and audit. Try a separate fixed-size listing and an adjustable listing. Saving a published edit requires another explicit publication.

## Boundaries and failure recovery

The [migration](../supabase/migrations/20261216000400_catalogue.sql) checks live owner membership and MFA. Only the published projection is anonymous. Owner RPCs use the session. Only the isolated media client has privileged Storage access. Direct writes are blocked by restrictive policies. The local Storage HTTP substitute stores bytes in memory and inserts test metadata. SQL exercises policies even with a broad permissive policy. Verify real Storage bucket configuration, policy privileges, object access and failure recovery in an approved isolated Supabase environment before promotion.

The owner panel reads the full local catalogue and audit. The public projection returns up to 50 listings. Review pagination with the storefront. The local app blocks hosted product publication. Keep real products out until N1 and B4 are resolved. Group visibility can restore listings. A previously public image may remain cached.

If the public copy succeeds and the database write fails, refresh the saved record before retrying. An identical copy can be reused. Do not overwrite a different object. For storage reconciliation compare both bucket inventories to product_images.object_path and publication history in admin_audit. Preserve current, historical and in-flight references. Review unreferenced paths after an approved grace period and recheck references immediately before any approved Storage cleanup. Do not delete metadata directly. Automated deletion is disabled pending retention and deletion approval. No external project is needed for these tests.
