# Handoff — LogiTea auth, tenant scoping, and stock integrity

- Repository: https://github.com/imtarget05/LogiTea
- Base SHA: `158a89451c5cbae2c880640b944e7406d09606dd`
- Branch: `feat/auth-tenant-stock-safety`
- Feature HEAD at start of this uncommitted dependency refresh: `19159854ff7a19262207f968ca2a7af312e61f3f`
- Review PR: [#1](https://github.com/imtarget05/LogiTea/pull/1), open; not merged.
- Scope: fail-closed authentication, current profile/role/org JWT validation,
  tenant-scoped service access, user-administration role gate, atomic stock
  adjustment, spreadsheet version/conflict handling, and owner-role escalation
  prevention.
- Build/tests: `npm run build` passed; `npm test -- --runInBand` passed **5
  suites / 24 tests**, including null/missing active-account and owner-role
  escalation negative cases.
- Raw build, test, and psql success output is preserved under
  `docs/evidence/`.
- SQL evidence: two migrations applied and synthetic stock/CAS/trigger/conflict
  checks passed on disposable PostgreSQL 16.15. The fixture was minimal, not
  the complete Supabase schema.
- Security status: the current backend production audit is **13 advisories**
  (12 moderate, 1 high, 0 critical), down from 26 (10 moderate, 16 high,
  0 critical). The remaining high is `tar@7.5.24` through
  `bcrypt@5.1.1 -> @mapbox/node-pre-gyp@2.0.3`; its fix requires a `tar` 8
  upgrade at 8.2.1 or later and was not forced. Backend-only unused ExcelJS/Puppeteer
  dependencies were removed; same-major patched Nest transitive dependencies
  were selected.
- Lockfile reproducibility: `npm ci` exited 0 and left `backend/package-lock.json`
  byte-for-byte unchanged (SHA-256 before and after:
  `54b96b05f7ecd10643f4b8b5029112a6918af9407a14e3565b80387b0d916e63`).
  After that clean install, `npm test -- --runInBand` passed **5 suites / 24
  tests**, and the local bcrypt hash/compare smoke passed.
- Sanitized before/after audit and test proof:
  [`backend-lock-reproducibility-summary.json`](evidence/backend-lock-reproducibility-summary.json).
  Raw clean-install, test, and production-audit outputs:
  [`backend-lockfile-ci-reproducibility.log`](evidence/backend-lockfile-ci-reproducibility.log),
  [`backend-tests-lock-reproducibility.log`](evidence/backend-tests-lock-reproducibility.log),
  [`backend-production-audit-lock-reproducibility.json`](evidence/backend-production-audit-lock-reproducibility.json).
- The production audit command exits 1 because 13 advisories remain; the
  separate `npm ci` output reports a full-tree count that includes development
  dependencies. No credentials or environment values are included in the
  sanitized summary.
- The package and documentation changes are uncommitted at the HEAD above;
  nothing was pushed, merged, or deployed.
- Current tracked local diff paths: `backend/package.json`,
  `backend/package-lock.json`, `README.md`, `ORIGINAL_CONTRIBUTIONS.md`,
  `docs/CASE_STUDY.md`, `docs/EVIDENCE.md`, `docs/HANDOFF.md`, and
  `docs/INTERVIEW.md`. Dependency-lock pruning accounts for most line changes;
  no application-source changes were made in this batch. The targeted Jest
  log is an untracked local evidence file.
- Additional S1 local cases at the same HEAD:
  `npm test -- --runInBand --runTestsByPath src/auth/jwt.strategy.spec.ts src/inventory/inventory.service.spec.ts -t 'uses the current active organization profile for authorization|surfaces optimistic concurrency conflicts instead of overwriting newer stock'`
  passed **2 tests** (8 nonmatching tests skipped). These are isolated tests
  using mocked Supabase/profile and stock RPC responses, not live service or
  E2E proof. Raw output is
  [`backend-local-batch-cases-20270102.log`](evidence/backend-local-batch-cases-20270102.log).
- Integrations: no live Supabase, Google Sheets, customer data, payment
  services, deploy, or paid resources. Scheduled global sheet sync is disabled
  pending tenant-specific configuration.
- Repo-specific `PLAN.md`: not present in the checkout.
- SupportDesk #4/#5 are unrelated and remain Copilot-owned.
- AI assistance: source/tests/docs were AI-assisted; owner review remains
  required.
- Next action: test a `tar` 8 compatibility path for bcrypt's install-time
  dependency in a separate branch/change; assess the 12 moderate findings
  separately. Do not deploy until the remaining audit findings and prior
  application-schema/RLS limitations are addressed.

## 2027-01-02 local dependency gate

- Exact branch/HEAD: `feat/auth-tenant-stock-safety`,
  `19159854ff7a19262207f968ca2a7af312e61f3f`. Lock SHA-256:
  `54b96b05f7ecd10643f4b8b5029112a6918af9407a14e3565b80387b0d916e63`.
- Fresh local backend verification passed: `npm test -- --runInBand` =
  **5 suites / 24 tests**; `npm run build` exited 0. Raw logs:
  `docs/evidence/backend-tests-current-20270102.log`,
  `docs/evidence/backend-build-current-20270102.log`.
- Installed chain remains `bcrypt@5.1.1 -> @mapbox/node-pre-gyp@2.0.3 ->
  tar@7.5.24`. Exact-lock audit evidence remains 13 production advisories
  (12 moderate, 1 high, 0 critical); no advisories are claimed cleared.
- The offline audit attempt returned zero with exit 0, contradicting the
  saved exact-lock audit. It is cache-only and non-authoritative; raw output
  is preserved at
  `docs/evidence/backend-production-audit-offline-current-20270102.json`.
  No online audit/registry access was made under the local-only constraint.
- Dependency/package and prior documentation edits were preserved; no source
  change, install, or lock regeneration occurred. Existing untracked
  `backend/tsconfig.tsbuildinfo` was restored to its pre-build hash.
- Blocker/next gate: validate a bcrypt-compatible `tar` 8 path without forcing
  a major upgrade in the current branch; assess 12 moderate findings. Full
  RLS/schema integration limitations remain. No push, merge, or deploy.
