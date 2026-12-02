import type { CompleteWorkoutSessionInput } from "@/lib/schemas";

// Capture once when the athlete presses Finish. Retries use the exact same
// UUID, end time and copied series, not a newly timed workout.
export function makeCompletionRequest(
  requestId: string, workoutId: string, startedAt: Date, endedAt: Date,
  sets: CompleteWorkoutSessionInput["sets"]
): CompleteWorkoutSessionInput {
  const start = startedAt.toISOString();
  const end = endedAt.toISOString();
  const duration = Math.floor((Date.parse(end) - Date.parse(start)) / 1000);
  if (!Number.isFinite(duration) || duration < 0 || sets.length === 0) {
    throw new Error("Invalid workout completion");
  }
  return {
    request_id: requestId, workout_id: workoutId, started_at: start,
    ended_at: end, duration_seconds: duration,
    sets: sets.map((set) => ({ ...set }))
  };
}
