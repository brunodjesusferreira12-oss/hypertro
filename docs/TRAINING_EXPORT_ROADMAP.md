# Training export — roadmap

0 audit; 1A branch and documentation; 1B credential isolation candidate; 1C transactional completion and idempotency; 1D historical snapshots; 1E authorization and outbox; 1F security and regression; 2 automatic export; 3 profile integration; 4 history; 5 integrated validation; 6 controlled release. Each step needs evidence and review. No production merge, migration or deployment without separate approval. Detailed live audit is kept privately.

Phase 1C candidate: see TRAINING_EXPORT_PHASE_1C.md and supabase/proposals. No SQL or production deployment applied. Staging and complete application validation remain required.

Phases 1D/1E, 2, 3 and 4: candidate implemented on feature branch, not released. Phase 5: synthetic unit checks executed, reproducible SQL/Node suites prepared, isolated real integration gates pending. Phase 6: deployment and rollback runbook prepared; no staging or production release performed. History requests enqueue all eligible history incrementally, bounded per worker invocation. Provider revision ordering supported, correction/revision publishing workflow remains pending. Actual external setup requires dedicated Apps Script deployment, private secrets and owner consent. No scheduled ChatGPT tasks modified.
