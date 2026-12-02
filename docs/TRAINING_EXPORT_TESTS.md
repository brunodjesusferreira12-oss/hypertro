# Training export — test gates

Run npm ci, npm run lint, npx tsc --noEmit, npm run build on a clean checkout. Execute tests with two synthetic accounts and anonymous role: safe summary, no credential read/write, owner checks, OAuth callback state/account, reconnect, refresh concurrency, disconnect, no token-bearing logs; verify service role operation and Strava regression. Later: atomicity, duplicate request, owner relationships, historical snapshots, retry/lease, revocation, revision ordering, Apps Script acknowledgement, export isolation, end-to-end reader. Isolated mock tests are not substitutes for these gates. Do not run write tests in production.

Phase 1C unit test: Node 22+ `node --experimental-strip-types --test tests/completion-request.test.mjs`. This tests request construction only; database and integrated tests remain pending. See phase-specific acceptance gates.
