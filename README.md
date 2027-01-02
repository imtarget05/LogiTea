# LogiTea / InvenTrack

A repository for inventory operations across organizations and warehouses. This
engineering case study focuses on tenant-scoped API access, ledger-backed stock
adjustments, and safe reconciliation of spreadsheet edits.

> **Status: prototype, not production-ready.** The verified work is local and
> synthetic. Dependency advisories, full-schema migration validation, complete
> RLS review, and live integration behavior remain open.

## Engineering problem

Inventory changes need to remain attributable and consistent while API users
belong to different organizations and spreadsheet copies can be edited
concurrently. Updating a balance by ordinary read-modify-write risks lost
updates; importing sheet quantities directly risks bypassing the stock
movement ledger. JWTs can also outlive role, organization, or account-status
changes.

## Design

```mermaid
flowchart TD
  Login[Password login] --> Profile[Load active account and organization]
  Profile --> Token[Issue API JWT with issuer and audience]
  Request[API request] --> Verify[Verify JWT and current account state]
  Verify --> Scope[Use organization from authenticated user]
  Scope --> Stock[Stock adjustment RPC]
  Stock --> Lock[Lock product and compare expected quantity]
  Lock --> Atomic[Update balance and insert stock movement]
  Sheet[Spreadsheet row] --> Base[Base snapshot and sync version]
  Base --> Merge[Three-way metadata merge]
  Merge -->|Divergent edit or stock field| Queue[Deduplicated conflict queue]
  Merge -->|Disjoint metadata| CAS[Conditional version update]
```

### Verified slice

- Password login is delegated to Supabase Auth. The API token includes subject,
  role, organization, issuer, and audience. Authenticated requests reload the
  active account and reject stale organization or role claims.
- Tenant-owned service queries use the organization from the authenticated
  request context. User administration is restricted to organization owners
  and admins; only an owner can grant, update, or remove an owner account.
- Stock adjustment validates a finite nonnegative target, scopes product and
  warehouse, then calls a PostgreSQL function that locks the product, compares
  its expected quantity, updates balances, and writes a movement in one
  transaction. A concurrent change becomes HTTP conflict instead of overwrite.
- Spreadsheet metadata uses base/current/incoming comparison and a conditional
  `sync_version` update. Spreadsheet quantities are not applied as ledger
  changes; conflicts are recorded for review. The global scheduled Sheets job
  is disabled until tenant-specific credentials/configuration exist.

The historical repository attribution for its KPI/AI reporting merge from
`Factory-Data-Automation-v-AI-Reporting-Platform` is retained. That legacy
feature set is outside this verified slice and was not live-tested here.

## Local checks

The backend requires Node.js and the locked npm dependencies. Install and run
the offline build/tests:

```bash
cd backend
npm ci
npm run build
npm test -- --runInBand
```

Starting the API additionally requires valid Supabase URL, anon key, service
role key, and a random `JWT_SECRET` of at least 32 bytes. Never commit `.env`
files. No live Supabase project or customer data was used for this checkpoint.

## Evidence and limits

The latest recorded local run passed the backend build and 5 Jest suites / 24
tests. Two migrations also passed a disposable local PostgreSQL 16.15 exercise
against a minimal synthetic schema; this is not a full application-schema or
Supabase Auth migration test. The latest backend production audit reported 13
advisories (12 moderate, 1 high, 0 critical). The remaining high finding is
`tar` in bcrypt's install-time dependency path; its available fix requires
`tar` 8, which was not forced as a major upgrade. Do not deploy based on these
checks.

- [Case study](docs/CASE_STUDY.md)
- [Evidence and limitations](docs/EVIDENCE.md)
- [Interview notes](docs/INTERVIEW.md)
- [Engineering handoff](docs/HANDOFF.md)
- [Original contributions](ORIGINAL_CONTRIBUTIONS.md)

The auth/tenant/stock/sync changes were AI-assisted and require owner review.
No live Sheets sync, payment service, deployment, or paid infrastructure was
used. The repo-specific `PLAN.md` was not present in the checkout.
