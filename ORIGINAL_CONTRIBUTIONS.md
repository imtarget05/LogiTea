# Original contribution record

This branch's session work applies authentication and organization isolation
to the existing LogiTea backend, adds an atomic expected-balance stock
adjustment RPC, prevents spreadsheet quantity from bypassing the ledger, and
adds version/snapshot-based conflict handling for spreadsheet metadata.

The code uses the repository's existing NestJS, Supabase, and PostgreSQL
architecture; no external upstream implementation or new dependency was
introduced for this work. Changes and tests were AI-assisted and have not yet
received owner review. Validation used synthetic local fixtures only. The
latest backend production dependency audit has 13 advisories (12 moderate,
1 high, 0 critical); do not describe the feature branch as production-ready.
The dependency follow-up removes unused backend packages and selects patched
same-major transitive versions; the remaining high `tar` finding requires a
separately tested major upgrade.
