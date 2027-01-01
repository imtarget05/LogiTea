# LogiTea repository guidance

- Read the repo-specific plans and existing documentation before changing product scope.
- Authentication must fail closed; organization and role claims must be checked against the current active account.
- Scope every tenant-owned read, update, and delete by the authenticated organization. Never accept organization identity from a request body when claims are available.
- Stock changes must use the stock ledger transaction. Do not write spreadsheet quantities directly to product balances; use a conflict/review path.
- Use synthetic/local fixtures only. Do not connect this repository to customer databases, real payment systems, live Sheets, or paid infrastructure without separate authorization.
- Apply SQL changes only to a disposable database for validation; record schema assumptions and migration output.
- Record exact commands, outputs, skips, and security limitations. Never claim production readiness from a local build or mock test.
- Preserve existing ownership and attribution; no unrelated repository edits, automatic merges, deployments, or force pushes.
