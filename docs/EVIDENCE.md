# LogiTea evidence

## Revision and worktree

- Repository: `imtarget05/LogiTea`
- Base branch: `main`
- Base SHA: `158a89451c5cbae2c880640b944e7406d09606dd`
- Feature branch: `feat/auth-tenant-stock-safety`
- Tested source HEAD: `e553a19944a6567c5f32b7642d037f8aa4b5730b`
- Review PR: [#1](https://github.com/imtarget05/LogiTea/pull/1), open; not merged.

## Commands and observed results

| Command | Result |
|---|---|
| `cd backend && npm run build` | Exit 0 |
| `cd backend && npm test -- --runInBand` | **5 suites passed, 24 tests passed** |
| `cd backend && npm audit --omit=dev` | **33 advisories**: 12 moderate, 19 high, 2 critical |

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
- Full RLS, complete application-schema migrations, live tenant integration,
  major-upgrade runtime compatibility and complete advisory removal remain
  unverified.

Raw build and Jest output is preserved in
[`docs/evidence/backend-build.log`](evidence/backend-build.log) and
[`docs/evidence/backend-tests.log`](evidence/backend-tests.log). The psql
success output is preserved in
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
recovery are not proven. Production dependency audit findings remain open.
