# Tenant-scoped stock integrity and conflict-aware spreadsheet sync

## Problem

Inventory data crosses organizations and warehouses, while spreadsheet edits
can race with the application or bypass the stock movement ledger. A plain
read-modify-write can lose concurrent updates; direct spreadsheet quantity
updates can also change the balance without a corresponding movement record.
Separately, long-lived JWT claims can retain a previous role or organization
after an account is disabled or changed.

## Architecture decision

```text
Login -> Supabase password authentication -> scoped local account profile
                                           -> short-lived API JWT
API request -> verify JWT -> load active account/role/org -> tenant-filtered service
Stock adjustment -> org-scoped product + warehouse checks
                 -> Postgres row lock + expected quantity check
                 -> atomic product balance update + stock movement

Spreadsheet row -> source-row/base snapshot -> three-way merge
               -> metadata CAS update OR durable conflict queue
               -> quantity changes remain with the stock ledger
```

The API JWT includes a subject, role, organization, issuer, and audience.
`JwtStrategy.validate` compares those claims against the current active user
profile using the server-only Supabase service-role client on each request.
The stock adjustment RPC locks the product, verifies its organization, checks
the expected current balance, updates available/on-hand quantities, and writes
the adjustment movement in the same PostgreSQL transaction.

Spreadsheet sync tracks a source row, base version, and base snapshot. Disjoint
edits merge, simultaneous changes to the same metadata field are queued as a
conflict, and stock quantity changes are rejected as conflicts rather than
applied through the product table. A trigger increments `sync_version` on
product updates; an update with a stale expected version becomes a conflict.
The scheduled global sheet job is intentionally disabled because it lacked a
tenant-specific sheet and warehouse configuration.

## Verification

At base SHA `158a89451c5cbae2c880640b944e7406d09606dd`, the feature branch
contains the local changes described above. Observed verification:

- `npm run build` in `backend/`: passed.
- `npm test -- --runInBand` in `backend/`: **5 suites, 24 tests passed**,
  including fail-closed active-account checks and owner-role privilege tests.
- Two new migrations were applied to a disposable local PostgreSQL 16 schema
  fixture. A local SQL exercise verified the service-role RPC, adjustment
  quantity and movement row, reserved-quantity arithmetic, stale expected-
  quantity rejection (`40001`), invalid negative adjustment rejection with
  no extra ledger row, version-trigger increments, and conflict-hash
  deduplication.
- Initial `npm audit --omit=dev` baseline: **33 advisories** (12 moderate,
  19 high, 2 critical). A later targeted dependency refresh reduced the latest
  backend audit to **13 advisories** (12 moderate, 1 high, 0 critical); details
  and raw evidence are in [`EVIDENCE.md`](EVIDENCE.md).

The disposable schema was a minimal synthetic fixture for the columns those
migrations touch; it was not a clone of the complete Supabase application
schema. No real tenant data, live Supabase project, real Google Sheet, or
payment service was accessed.

## Trade-offs and limits

- Per-request account revalidation adds a database lookup and requires
  `SUPABASE_SERVICE_ROLE_KEY` to be configured securely on the server.
- Organization isolation still depends on consistently scoped service
  queries; this work does not establish a complete RLS policy audit for every
  pre-existing table.
- Admins cannot grant or mutate owner accounts; owner role mutations are fenced
  by the target's observed role to avoid a concurrent role-change bypass.
- The two SQL migrations have been exercised against a local minimal schema,
  but not against a disposable full Supabase schema or Supabase Auth.
- Spreadsheet state updates and product updates are separate requests, not one
  cross-table transaction. A lost state write is detected on a later pass by
  version/snapshot comparison, but needs full-schema integration coverage.
- Role checks are enforced at user administration routes; no independent
  tenant-level review or owner bootstrap workflow is established here.
- The latest backend `npm audit --omit=dev` reports 13 production advisories
  (12 moderate, 1 high, 0 critical). The remaining high is `tar@7.5.24` through
  bcrypt's install-time dependency path; its fixed release is in major version
  8, so it was not forced without compatibility testing.
- The Google Sheets scheduled sync is disabled; manual integration behavior
  with live credentials is untested.

No external OSS implementation or dependency was added for this slice. Code,
tests, and documentation were AI-assisted and require repository-owner review.
