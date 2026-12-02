# Training export — test gates

Run npm ci, npm run lint, npx tsc --noEmit, npm run build on a clean checkout. Execute tests with two synthetic accounts and anonymous role: safe summary, no credential read/write, owner checks, OAuth callback state/account, reconnect, refresh concurrency, disconnect, no token-bearing logs; verify service role operation and Strava regression. Later: atomicity, duplicate request, owner relationships, historical snapshots, retry/lease, revocation, revision ordering, Apps Script acknowledgement, export isolation, end-to-end reader. Isolated mock tests are not substitutes for these gates. Do not run write tests in production.

Phase 1C unit test: Node 22+ `node --experimental-strip-types --test tests/completion-request.test.mjs`. This tests request construction only; database and integrated tests remain pending. See phase-specific acceptance gates.

## Candidate verification
Run: node --experimental-strip-types --test tests/*.test.mjs. The contract and receiver have been exercised in an isolated JavaScript simulation with synthetic data: 13 contract checks and 10 receiver checks passed at b8266d1. The checked-in receiver suite groups the latter checks into 6 Node tests. The 5 completion request tests and SQL integration suite require execution in a clean checkout. SQL fixture instructions: tests/sql/README.md. No actual PostgreSQL transaction, full application build or real Apps Script delivery has been validated in this environment. No production data used. 
