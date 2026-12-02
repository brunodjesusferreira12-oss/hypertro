import "server-only";
export function getTrainingExportPilot() {
  const owner=process.env.TRAINING_EXPORT_PILOT_USER_ID || "";
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(owner) ? owner.toLowerCase() : null;
}
export function getTrainingExportConfig() {
  if (process.env.TRAINING_EXPORT_ENABLED !== "true") return null;
  const owner=getTrainingExportPilot() || "";
  const secret=process.env.TRAINING_EXPORT_SECRET || "";
  const workerSecret=process.env.TRAINING_EXPORT_WORKER_SECRET || "";
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(owner)
    || secret.length<32 || workerSecret.length<32 || secret===workerSecret
    || !process.env.SUPABASE_SERVICE_ROLE_KEY || !process.env.NEXT_PUBLIC_SUPABASE_URL) return null;
  try {
    const url=new URL(process.env.TRAINING_EXPORT_URL || "");
    if (url.protocol!=="https:" || url.hostname!=="script.google.com" || url.port || url.username || url.password ||
      url.search || url.hash || !/^\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(url.pathname)) return null;
    return {owner:owner.toLowerCase(),secret,workerSecret,url:url.toString()};
  } catch { return null; }
}
