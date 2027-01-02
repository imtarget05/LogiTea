# Interview notes: tenant-scoped inventory consistency

1. **Why check the database on each JWT request?** Role and organization
   assignments can change after token issue. Current account state prevents a
   disabled user or stale token claim from retaining access.
2. **How is a stock adjustment atomic?** A PostgreSQL function locks the
   organization-owned product, compares the expected balance, updates balance
   fields, and inserts the stock movement in one transaction.
3. **What does a stale client see?** A changed expected quantity returns SQL
   state `40001`, mapped to HTTP conflict; it must reload instead of silently
   overwriting newer stock.
4. **How does spreadsheet reconciliation work?** It compares the stored base,
   current database snapshot, and incoming sheet snapshot. Disjoint metadata
   changes can merge; divergent edits enter a deduplicated conflict queue.
5. **Why not sync stock quantity from a sheet?** A stock balance is a
   ledger-backed domain fact. A metadata sync should not bypass stock movement
   history or transaction controls.
6. **What is actually proven?** The backend build, 5 Jest suites / 24 tests,
   and migration/RPC checks against a disposable minimal local PostgreSQL
   schema. The latest focused batch also passed two isolated Jest cases for
   current-organization authorization and stale-stock conflict handling; both
   use mocked Supabase/profile and RPC responses, not live integrations.
7. **What remains a release blocker?** The latest production audit has 13
   advisories (12 moderate, 1 high, 0 critical); the remaining high `tar`
   remediation requires a major upgrade and stays unapplied. Full RLS review,
   sync persistence concurrency, and live integration behavior remain
   unverified.
8. **What is the review gate?** PR #1 remains open and unmerged. This local
   batch made no source change, push, or deployment.

The implementation and tests were AI-assisted; the repository owner should
review the branch before any publication.
