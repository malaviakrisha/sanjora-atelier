# Phase 2 local Auth checks

This test environment runs on Windows x64 with installed Chrome and Node 24. It uses real Supabase Auth 2.199.0, PostgreSQL 17.12, PostgREST 16.8, Mailpit 1.35.1 and a test-only HTTP gateway on IPv4 loopback. There is no production connection. Go 1.27.5 builds a local copy of the Auth source using the default Windows listener in place of Unix port reuse. Playwright Core 1.66.0 drives Chrome. These tools stay under ignored `.tools`. The checkouts of the app use pinned MIT packages @supabase/ssr 0.12.7, @supabase/supabase-js 2.120.1 and server-only 0.0.1.

## Run the checks

The original workspace already has the tools. For a fresh copy follow [database setup](../../src/server/db/README.md) first and run `./tests/auth/setup.ps1` once in PowerShell. Use the Node and npm versions in the plan. In the original workspace run the following from the repository root.

```powershell
$env:Path="$PWD\.tools\node_modules\node-win-x64\bin;$PWD\.tools\node_modules\.bin;$env:Path"
npm.cmd run build
npm.cmd run test:db
npm.cmd run test:auth
npm.cmd run dev:auth
```

The last command serves the local build for manual review. Rebuild after edits. Visit http://127.0.0.1:3100/auth/register and http://127.0.0.1:8100 for the local inbox. Use synthetic addresses such as alice@example.test and bob@example.test with unique disposable passwords. Anyone on this machine may be able to see the test inbox. Never use a real password or scan a test setup key into a production authenticator. Ctrl+C stops the session. Each run starts with a new database. Old local cluster files remain under ignored `.tools/db` for diagnosis.

1. Open separate private browser profiles. Register each address. Check that the account requires confirmation. Visiting the link in the local inbox opens a form. Enter the eight-digit code with the same email to confirm. The link alone never consumes the code.
2. Save different display names. Reload both accounts and check isolation. A normal account must receive a missing page for /admin even after enrolling an authenticator.
3. Sign out everywhere and revisit /account. Use Forgot password, enter the recovery code and set a new password. Sign in again. Retrying the old code should fail. The resend pause is 60 seconds in manual mode. The disposable automation shortens this pause to one second.
4. For owner checks use the browser suite. There is no self-promotion or bootstrap endpoint. Test witnesses and factor loss are simulated entirely inside the disposable fixture. The synthetic database operations are not a production recovery procedure.

The [Phase 3 scenario](../PHASE3.md) runs in the owner session with in-memory Storage. Use the supervised inspection option for a manual catalogue review.

## Boundaries and remaining human checks

The ordinary dev server on port 3000 does not start Auth. The harness supplies APP_ORIGIN, SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, SUPABASE_SECRET_KEY and AUTH_RATE_SECRET only to its child app. The secret credential is used by an isolated server-only limiter call. No real credentials are needed. Only allow approved destinations and use separate secrets per environment before staging.

Account forms post to same-origin Server Actions. The proxy refreshes cookies. Pages and actions call Auth for identity, and the RPCs validate live sessions independently. The signed token, session and verified TOTP factor must agree before the owner probe succeeds. The setup key is visible only during enrollment. The proxy prevents caching and uses a fresh CSP nonce. Profile and login controls use database counters, with HMAC identifiers for email or factor requests. Auth enforces provider limits. No forwarded IP is trusted by this local gateway. Verify direct provider throttling and the deployment's trusted network boundary before hosting. Never enable real sending in this harness.

Before hosted use, check that the migration operator can apply the three narrowly scoped Auth policies. Confirm exact site and redirect URLs, provider settings, sender templates and ownership. Hosted schema permissions, sender delivery, real MFA custody and production recovery are unverified. Require developer review before promotion.

For real bootstrap and recovery follow [the approved procedure](../../implementation_plan.md#authentication-permissions-and-safeguards). Two named humans must verify identity, supervise both owner-controlled devices, review sessions, record approval and audit, and close bootstrap access. Use the remaining verified device when replacing a lost factor. With both lost, suspend membership before the witnessed identity check and approved session and factor reset. Require fresh enrollment and challenge before restoring access. Never collect owner setup keys, codes or credentials in chat.
