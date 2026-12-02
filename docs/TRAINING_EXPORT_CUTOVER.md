# Controlled production cutover (candidate, not authorization)
 
## Preconditions
- Separate staging and production receivers verified; both environment tokens stay private.
- Production export flag false; no data sent until pilot identity and in-app consent confirmed.
- Supabase Free has no automatic downloadable backups: obtain off-site logical backup via Supabase CLI, including schema, data and roles per official instructions. Retain private backup and validate contents/restore procedure without exposing athlete data to CI, chat or public GitHub. Storage objects need separate preservation if relevant. No production backup has yet been verified through available tools.
- Real Strava OAuth and Personal Trainer authenticated regression remain release gates. Do not assume the SQL tests cover the external provider and full UI.
- Coordinate maintenance window; stop training completion during application switch. Keep current deployed version recorded. Do not enable any paid resource.
 
## Phase A: preparation
Run 01_prepare_compatible_CANDIDATE.sql ONLY on a verified target after approval and backup. It contains the same snapshot/outbox/atomic RPC logic as the tested proposals; preserves legacy session insert/update on original columns, retains series permissions and old Strava permissions temporarily. The new idempotency fields cannot be written by clients. The exercise FK prevents deleting exercises with historic series; old exercise deletion can be rejected before cutover (intentional data protection). The legacy client is still nontransactional during this brief transition. Lock timeouts abort transaction rather than wait indefinitely.
 
## Application switch
Deploy verified app with production service role and flag false; verify authenticated login, existing history, new completion, catalog/archive, trainer UI, Strava OAuth/refresh and export disabled. Verify deployed environment and actual pilot identity without logging secrets. Keep legacy deployments from accepting new work before enforcing restrictions. If application fails, remain in Phase A and use old deployment with known legacy limitations; do not remove tables or snapshots.
 
## Phase B: enforce
Only after smoke tests and explicit release authorization, apply 02_enforce_security_CANDIDATE.sql. It revokes phase A column grants and enforces the previously tested restrictions. Verify fresh auth, completion and Strava again. Old app cannot safely run against final ACL. Do not automatically restore broad token grants or re-enable cascade deletion in an emergency. Prefer forward fix; if unavoidable, coordinate a separately reviewed compatibility rollback/maintenance and credential security response. Never drop newly recorded data.
 
## Activation
Enable only the intended pilot after identity check, receiver verification, fresh production deploy and consent; complete one real authorized workout and compare private Drive file and snapshot. Configure periodic worker with separate secret, verify and install single trigger. Validate historical export and dedup before updating scheduled reports. 
