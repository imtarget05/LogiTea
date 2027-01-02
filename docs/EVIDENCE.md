# LogiTea evidence

## Revision and worktree

- Repository: `imtarget05/LogiTea`
- Base branch: `main`
- Base SHA: `158a89451c5cbae2c880640b944e7406d09606dd`
- Feature branch: `feat/auth-tenant-stock-safety`
- Feature HEAD at start of this dependency refresh: `19159854ff7a19262207f968ca2a7af312e61f3f`
- Dependency and documentation changes below are uncommitted on that branch.
- Review PR: [#1](https://github.com/imtarget05/LogiTea/pull/1), open; not merged.

## Commands and observed results

| Command | Result |
|---|---|
| `cd backend && npm run build` | Exit 0 |
| `cd backend && npm test -- --runInBand` | **5 suites passed, 24 tests passed** |
| Initial `cd backend && npm audit --omit=dev` baseline | **33 advisories**: 12 moderate, 19 high, 2 critical |

### 2027-01-02 production advisory refresh

- Scope: in-range production dependency refresh in `backend/package-lock.json`;
  no application source or live-service configuration changed.
- Re-audit after `npm update --omit=dev`: **27 advisories** — 10 moderate,
  16 high, 1 critical.
- Targeted follow-up: overriding only transitive
  `@mapbox/node-pre-gyp` to 2.0.3 replaced `tar` 6.2.1 with patched `tar`
  7.5.24. Production audit: **26 advisories** — 10 moderate, 16 high,
  0 critical.
- `npm ls tar @mapbox/node-pre-gyp bcrypt --all` confirmed:
  `bcrypt@5.1.1 -> @mapbox/node-pre-gyp@2.0.3 -> tar@7.5.24`.
- The in-range refresh reduced production advisories by 6. Remaining direct
  package fixes require major migrations (including NestJS 12, ExcelJS 3.4,
  Puppeteer 26 and UUID 14); those were not forced without compatibility
  evidence.
- Repeated verification after restoring the lock with `npm ci`:
  `npm test -- --runInBand` passed 5 suites / 24 tests and `npm run build`
  passed.
- Re-ran the same full suite after the targeted override:
  5 suites / 24 tests passed and `npm run build` passed.
- Follow-up on the current branch HEAD removed backend `exceljs` and
  `puppeteer` dependencies after confirming neither is imported by backend
  source or tests (`exceljs` remains declared by the separate web app). Added
  same-major overrides for patched `body-parser@1.20.9`, `js-yaml@4.3.3`,
  `lodash@4.18.1`, and `multer@2.5.0`.
- After `npm ci`, the latest `npm audit --omit=dev` reported **13 advisories**:
  12 moderate, 1 high, 0 critical. This removes 15 high findings and 13 total
  findings compared with the immediately preceding audit (26 total, 16 high).
- The sole remaining high is `tar@7.5.24` via
  `bcrypt@5.1.1 -> @mapbox/node-pre-gyp@2.0.3 -> tar`. The fixed `tar` range
  starts at 8.2.1, a major change from the dependency's current 7.x range;
  that override was intentionally not forced. Twelve moderate advisories
  remain for separate assessment.
- Latest exact-lock verification: `npm test -- --runInBand` passed 5 suites /
  24 tests; `npm run build` passed; `npm ci` passed; a local-only bcrypt
  hash/compare smoke passed. `npm audit --omit=dev` exits 1 because the 13
  advisories remain.
- Full RLS, complete application-schema migrations, live tenant integration,
  major-upgrade runtime compatibility and complete advisory removal remain
  unverified.

Raw current build and Jest output is preserved in
[`backend-build-dependency-refresh.log`](evidence/backend-build-dependency-refresh.log)
and
[`backend-tests-dependency-refresh.log`](evidence/backend-tests-dependency-refresh.log).
The machine-readable current audit is preserved in
[`backend-production-audit-dependency-refresh.json`](evidence/backend-production-audit-dependency-refresh.json).
Earlier raw build/test output remains in `docs/evidence/`. The psql success output is preserved in
[`docs/evidence/sql-migrations.log`](evidence/sql-migrations.log).

Both `backend/supabase/migrations/20270101000000_adjust_inventory_stock.sql`
and `20270102000000_spreadsheet_sync_conflicts.sql` were applied successfully
to a disposable local PostgreSQL 16.15 instance. The synthetic fixture then
verified:

- `service_role` can call the stock-adjustment RPC.
- An expected quantity of 10 adjusted to 12 wrote a movement of 2 and left
  quantity available at 10 when reserved quantity was 2.
- A stale expected quantity raised SQLSTATE `40001`.
- A negative target raised SQLSTATE `22023` and created no extra movement.
- The version trigger incremented `sync_version` on updates.
- Repeating an identical `conflict_hash` kept one conflict row.

This fixture defined only the minimal synthetic base tables/columns touched by
the migrations. It did not clone or validate the complete application schema.
The short first validation attempt expected version 2 after both the RPC
update and a later explicit update; the observed version 3 was correct and the
assertion was corrected before the successful run. Two disposable-cluster
bootstrap attempts also used the wrong default role/database name and were
cleaned up; no repository files or external data were changed.

## 2027-01-02 S1 local batch

- Branch/head: `feat/auth-tenant-stock-safety` at
  `19159854ff7a19262207f968ca2a7af312e61f3f`; the dependency and portfolio
  documentation changes remain local and uncommitted.
- Focused cases:
  `npm test -- --runInBand --runTestsByPath src/auth/jwt.strategy.spec.ts src/inventory/inventory.service.spec.ts -t 'uses the current active organization profile for authorization|surfaces optimistic concurrency conflicts instead of overwriting newer stock'`
  passed **2 tests**; Jest skipped 8 nonmatching tests in the two selected
  files. These are isolated unit tests with mocked profile/Supabase and stock
  RPC responses, not HTTP E2E, live Supabase, or database concurrency tests.
- Raw output: `docs/evidence/backend-local-batch-cases-20270102.log`.
- This verification found no new correctness failure in the selected tenant
  authorization and optimistic stock conflict cases. It does not change the
  prior audit count or resolve the remaining major-version `tar` blocker.

## Source-to-proof

- `backend/src/auth/auth.service.ts`: password authentication and scoped
  profile lookup.
- `backend/src/auth/jwt.strategy.ts`: issuer/audience checks plus current
  active-user role/org comparison; the active flag must be exactly `true`.
- `backend/src/users/users.controller.ts`: organization-admin gate for user
  creation, role changes, and deletion; owner-level mutations are owner-only.
- `backend/src/inventory/inventory.service.ts`: finite nonnegative adjustment
  validation, organization/warehouse scope, expected quantity, RPC/error map.
- `backend/supabase/migrations/20270101000000_adjust_inventory_stock.sql`:
  row lock, compare-and-set condition, balance/movement transaction.
- `backend/src/sync/sync.service.ts` and `three-way-merge.ts`: base/current/
  incoming snapshot comparison, version CAS, stock conflict, tombstones, and
  deduplicated conflict queue.
- `backend/src/auth/jwt.strategy.spec.ts`, `auth.service.spec.ts`,
  `inventory.service.spec.ts`, and `sync/three-way-merge.spec.ts`: offline
  tests for account status/role/org changes, validation, stock conflict, and
  merge behavior.

## Limitations

No real Supabase/Auth, customer records, Sheets API, payment service, or paid
deployment was used. Full RLS coverage, full application-schema migrations,
database-level concurrent clients, and spreadsheet-state transaction
recovery are not proven. The production dependency audit still has 12
moderate and 1 high advisory.

## 2027-01-02 local dependency gate

- LogiTea branch/HEAD remains `feat/auth-tenant-stock-safety` /
  `19159854ff7a19262207f968ca2a7af312e61f3f`; package-lock SHA-256 remains
  `54b96b05f7ecd10643f4b8b5029112a6918af9407a14e3565b80387b0d916e63`.
- With existing local `node_modules` and no install step:
  `cd backend && npm test -- --runInBand` passed **5 suites / 24 tests**;
  `cd backend && npm run build` exited 0. Raw output is in
  `docs/evidence/backend-tests-current-20270102.log` and
  `docs/evidence/backend-build-current-20270102.log`.
- `npm ls tar @mapbox/node-pre-gyp bcrypt --all --depth=6` confirms the
  remaining path is `bcrypt@5.1.1 -> @mapbox/node-pre-gyp@2.0.3 -> tar@7.5.24`.
  Existing exact-lock `npm audit --omit=dev` evidence remains **13 advisories:
  12 moderate, 1 high, 0 critical**; the sole high is `tar`. The lock digest
  matches the reproducibility record.
- A new `npm audit --omit=dev --offline --json` attempt exited 0 and returned
  zero advisories, but offline/cache-only output contradicts the exact-lock
  audit report. It is preserved in
  `docs/evidence/backend-production-audit-offline-current-20270102.json` and
  explicitly treated as **non-authoritative**; it is not evidence that
  advisories cleared. No registry access was made for this check. A fresh
  online registry audit was not run under the local-only constraint.
- Existing local dependency changes remain untouched: backend-only
  `exceljs`/`puppeteer` removal and same-major transitive overrides. No
  source-code change, install, or lock regeneration occurred in this gate.
- Build generated/used the already-untracked `backend/tsconfig.tsbuildinfo`;
  its pre-run SHA-256 was restored and verified unchanged.
- Remaining release gate: `tar` 8.2.1+ requires a major-version compatibility
  change from the current 7.x path; do not force it without a tested bcrypt
  install/runtime path. The 12 moderate advisories and full RLS/application
  schema coverage also remain open. No production readiness is claimed.
