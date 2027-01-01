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
6. **What is actually proven?** A Nest build, four backend Jest suites, and
   migration/RPC checks against a disposable minimal local PostgreSQL schema.
   There is no live Supabase, full-schema migration, or deployed tenant-isolation
   evidence.
7. **What remains a release blocker?** The production dependency audit has 33
   advisories, including two critical; full RLS review, sync persistence
   concurrency, and live integration behavior remain unverified.

The implementation and tests were AI-assisted; the repository owner should
review the branch before any publication.
