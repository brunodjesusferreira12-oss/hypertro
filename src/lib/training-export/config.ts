import "server-only";
export function getTrainingExportPilot() {
  const owner=process.env.TRAINING_EXPORT_PILOT_USER_ID || "";
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(owner) ? owner.toLowerCase() : null;
}
function getDestinationUrl() {
  try {
    const url=new URL(process.env.TRAINING_EXPORT_URL || "");
    if (url.protocol!=="https:" || url.hostname!=="script.google.com" || url.port || url.username || url.password ||
      url.search || url.hash || !/^\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(url.pathname)) return null;
    return url.toString();
  } catch { return null; }
}
// Safe diagnostics for the authenticated pilot only. Never return values,
// lengths, hashes, destination URLs or credentials.
export function getTrainingExportConfigIssues(): string[] {
  const issues:string[]=[];
  if(process.env.TRAINING_EXPORT_ENABLED!=="true") issues.push("TRAINING_EXPORT_ENABLED deve ser true.");
  if(!getTrainingExportPilot()) issues.push("TRAINING_EXPORT_PILOT_USER_ID inválido.");
  const secret=process.env.TRAINING_EXPORT_SECRET || "";
  const worker=process.env.TRAINING_EXPORT_WORKER_SECRET || "";
  if(secret.length<32) issues.push("TRAINING_EXPORT_SECRET ausente ou com menos de 32 caracteres.");
  if(worker.length<32) issues.push("TRAINING_EXPORT_WORKER_SECRET ausente ou com menos de 32 caracteres.");
  if(secret && worker && secret===worker) issues.push("Os dois tokens de integração devem ser diferentes.");
  if(!process.env.SUPABASE_SERVICE_ROLE_KEY) issues.push("SUPABASE_SERVICE_ROLE_KEY ausente.");
  if(!process.env.NEXT_PUBLIC_SUPABASE_URL) issues.push("NEXT_PUBLIC_SUPABASE_URL ausente.");
  if(!getDestinationUrl()) issues.push("TRAINING_EXPORT_URL inválida: deve ser a URL HTTPS /exec do Apps Script.");
  return issues;
}
export function getTrainingExportConfig() {
  if(getTrainingExportConfigIssues().length) return null;
  const owner=getTrainingExportPilot();
  const url=getDestinationUrl();
  if(!owner||!url) return null;
  const environment=process.env.VERCEL_ENV==="production"?"production" as const:"staging" as const;
  return {owner,secret:process.env.TRAINING_EXPORT_SECRET!,workerSecret:process.env.TRAINING_EXPORT_WORKER_SECRET!,url,environment};
}
