# Database boundary and local verification

Phase 1 keeps the application disconnected. The migration owner creates tables in `app_private`. Only `api` is configured for Data API exposure and it has no relations or RPCs. The matching [Supabase configuration](../../../supabase/config.toml) applies locally. Human operators must verify the hosted exposed schema list, default privileges and role capabilities before any hosted migration.

## Phase 3 changes

The fourth migration adds owner catalogue, inventory and image operations and an anonymous published projection. Install the two test Storage tables only in disposable clusters. The real migration requires Supabase Storage. See [Phase 3 checks and failure recovery](../../../tests/PHASE3.md).

## Phase 2 changes

The third migration exposes four authenticated RPCs for reading and saving the current profile, logging a recovery exchange and checking owner access. Only service_role can call the limiter. No client has direct table grants. The non-login atelier_routines role receives limited access to identity and factor columns, profile fields, membership, rate counters and audit insertion. Its Auth reads are restricted by caller and session. Hosted Auth schema ownership and the right to apply these policies need verification before staging. See [local Auth checks](../../../tests/auth/README.md).

## Phase 1 effective privileges before the Auth migration

| Principal | API | Private tables | Private functions |
|---|---|---|---|
| anon, authenticated including owner at AAL1 and AAL2 | Schema usage only | No privileges | No execution |
| service_role | Schema usage only | No grants even with BYPASSRLS | No execution |
| atelier_worker, atelier_routines | No grants | No privileges | No execution |
| Migration owner | DDL | Owns all 30 tables and bypasses RLS by ownership | Invoker helpers and triggers |

All application tables have RLS enabled with zero policies. The default is denial. The two reserved roles have no login or bypass. No program uses the migration account. Apply both migrations in timestamp order as the same trusted schema owner with permission to create roles and reference Auth. Do not run test bootstrap SQL on a Supabase project. Avoid copying cluster roles into an already provisioned instance. Review global default EXECUTE revocation for the migrating role before managed deployment.

The [generated row types](../../types/database/index.ts) describe private PostgreSQL results with the test driver's defaults. Never send a whole private row to a browser. Use narrow projections and separately validated input types in each later phase. The Phase 2 app connects to local services via the test harness.

## Reproduce on Windows x64

Use the pinned Phase 0 Node and npm. From the root of a clean working copy run the following setup once. The existing workspace already has these tools. PostgreSQL 17.12 is supplied by the versioned Windows binary package. The beta suffix belongs to the wrapper. Scripts stay disabled. PostgREST 16.8 requires libpq from the same PostgreSQL directory.

```powershell
$ErrorActionPreference = "Stop"
New-Item -ItemType Directory -Path .tools/db -Force
Copy-Item -LiteralPath tests/db/tools/package.json,tests/db/tools/package-lock.json -Destination .tools/db
npm.cmd ci --prefix .tools/db --ignore-scripts
Invoke-WebRequest -UseBasicParsing -Uri https://github.com/PostgREST/postgrest/releases/download/v16.8/postgrest-v16.8-windows-x86-64.zip -OutFile .tools/db/postgrest.zip
if ((Get-FileHash .tools/db/postgrest.zip).Hash -ne 'e78d098287053bd4cdc81158a96028f45257210a2509e4f47828c22ac648e750') { throw 'Checksum mismatch' }
Expand-Archive -LiteralPath .tools/db/postgrest.zip -DestinationPath .tools/db/postgrest
npm.cmd run test:db
```

The [test runner](../../../tests/db/run.mjs) creates two new loopback clusters on temporary ports with random SCRAM credentials. It never takes a database URL. Use trusted test binaries only. It stops the processes after testing and leaves the isolated data directories and logs under ignored `.tools/db/cluster-*` for diagnosis. Each run uses fresh directories and consumes disk space. No automatic resets or deletions of existing databases.

One path loads fixtures after both migrations. The second loads two buyers, the owner, a product and two memberships before the commerce migration. Both check that data survives, compare catalogs and test SQL access. A separate role receives temporary table permissions within a rollback to exercise RLS independently. HTTP discovery and direct private schema tests use synthetic signed tokens. Auth users and platform roles are local substitutes. This does not verify Supabase Auth, Storage, hosted gateway or actual MFA.

After intentional schema edits run `node tests/db/run.mjs --generate` to regenerate row types after both paths pass. Review the generated changes and rerun `npm.cmd run test:db` without generation to detect drift.

## Recovery scope

Keep migration history, database schema, grants, policies and data together. Record the migration head and restore roles before dependent objects. Include Auth identities and dependencies in a protected, provider-compatible recovery process. Storage metadata requires a matching copy of object bytes, including approved derivatives and private PDFs. No buckets, production keys, backup jobs or retention actions are created here. Verify encryption, retention, restore isolation, row counts, grants, access denials and reconciliation under B5/B6 before launch.

Later migrations must authorize individual operations, validate transitions under locks and cover cross-row accounting, active holds, aggregate refund limits and publication rules. Actor unlinking and mail redaction are intentionally blocked until separately audited paths exist. No CA rates, dispute actions, customer cart sync or retention jobs are activated.
