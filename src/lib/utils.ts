type ClassValue = string | false | null | undefined;

export function cn(...inputs: ClassValue[]) {
  return inputs.filter(Boolean).join(" ");
}

export const weekDays = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sab"];
export const muscleGroups = ["Peito", "Costas", "Pernas", "Ombros", "Biceps", "Triceps", "Abdomen", "Gluteos"];
export const equipmentOptions = ["Barra", "Halteres", "Maquina", "Cabo", "Peso corporal", "Esteira", "Bike", "Elastico"];

export function splitTextList(value?: string | null) {
  if (!value) return [];
  return value
    .split(/[\n,]/)
    .map((item) => item.trim())
    .filter(Boolean);
}

export function formatMinutes(totalSeconds?: number | null) {
  if (!totalSeconds) return "0m";
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}m`;
}

export function formatDate(date: string | Date) {
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric"
  }).format(new Date(date));
}

export function getGoalProgress(start: number, current: number, target: number) {
  const total = target - start;
  if (total === 0) return 100;
  const progress = ((current - start) / total) * 100;
  return Math.max(0, Math.min(100, Math.round(progress)));
}

export function estimateKcal(durationSeconds: number, intensity = 7) {
  return Math.round((durationSeconds / 60) * intensity);
}
