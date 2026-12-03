# Phase 2 — ChatGPT prescription import candidate
Status: contract and catalog matching only; no deployed import endpoint.
The production export remains unchanged. Branch auto-deploy disabled.
Use a separate private Drive inbox, never the executed-session directory.
A prescription is not a workout session. Source chatgpt_prescription, version 1.0, UUID prescription_id and positive revision. Identity comes exclusively from the authenticated server session or configured pilot, not JSON.
Import is create-only, after explicit review; never overwrite trainer prescriptions or existing workouts. Unknown or ambiguous names require human mapping; never guess equipment or create an exercise silently. Preserve individual prescriptions and null weights. The existing editor applies shared parameters, so do not route imported workouts through its bulk overwrite logic without a separate regression fix.
Next: confirm Drive write transport (connector upload accepts file reference, not arbitrary local path), isolated inbox, signed receiver with distinct secret, transactional approval with unique owner/prescription/revision and content hash, review UI, stage tests. Do not reuse production export secret. No live migrations yet.
Advanced techniques, warmup prescriptions, RIR/RPE and periodization are not supported by this strict v1 contract; reject unknown fields instead of silently discarding them. Notes are advisory text, never executable instructions.

## Phase 2.2 database candidate
Private inbox, immutable receipt payload, owner-scoped revision idempotency, explicit review mapping, atomic creation of native workouts and workout_exercises, no trainer attribution. Only service role executes RPCs; a future authenticated server action must verify the pilot and user intent. Original exercise IDs preserve the media. Older pending revisions cannot be approved after a newer revision. Existing imported revision cannot be overwritten. No live deployment.
