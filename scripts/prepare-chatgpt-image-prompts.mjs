import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const ROOT = process.cwd();
const SEED_PATH = path.join(ROOT, "supabase", "seed_system_exercises.sql");
const OUTPUT_DIR = path.join(ROOT, "public", "exercise-images", "chatgpt-prompts");

function slugify(value) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function unescapeSqlString(value) {
  return value.replace(/''/g, "'");
}

function parseSeedRows(sql) {
  const rows = [];
  const rowPattern = /^\s*\('((?:''|[^'])*)',\s*'((?:''|[^'])*)',/gm;
  let match;

  while ((match = rowPattern.exec(sql)) !== null) {
    const name = unescapeSqlString(match[1]);
    const primaryMuscle = unescapeSqlString(match[2]);

    if (!name || rows.some((row) => row.name === name)) continue;

    rows.push({
      name,
      primaryMuscle,
      slug: slugify(name)
    });
  }

  return rows;
}

function buildPrompt(exercise) {
  return `Create a premium realistic 3D fitness exercise illustration for a dark modern workout app.

Style:
- cinematic
- dark black background
- neon green accent light
- realistic muscular athlete
- modern gym aesthetic
- highly detailed anatomy
- realistic shadows
- mobile fitness app style
- centered subject
- no text
- no watermark
- isolated composition
- premium UI illustration style

Exercise:
${exercise.name}`;
}

function groupByMuscle(exercises) {
  const groups = new Map();
  for (const exercise of exercises) {
    const key = exercise.primaryMuscle || "Outros";
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(exercise);
  }

  return Array.from(groups.entries()).sort(([a], [b]) => a.localeCompare(b, "pt-BR"));
}

async function main() {
  const sql = await readFile(SEED_PATH, "utf8");
  const exercises = parseSeedRows(sql);
  const groups = groupByMuscle(exercises);

  await mkdir(OUTPUT_DIR, { recursive: true });

  const indexLines = [
    "# Hypertro - prompts para ChatGPT Plus",
    "",
    "Use estes arquivos para gerar as imagens manualmente no ChatGPT Plus.",
    "Gere uma imagem por exercicio, baixe o arquivo e coloque em `public/exercise-images/inbox/` com o nome sugerido.",
    "",
    "Depois rode:",
    "",
    "```powershell",
    "npm.cmd run exercise-images:import",
    "```",
    ""
  ];

  let globalIndex = 1;

  for (const [groupIndex, [muscle, items]] of groups.entries()) {
    const fileName = `${String(groupIndex + 1).padStart(2, "0")}-${slugify(muscle)}.md`;
    const lines = [`# ${muscle}`, ""];

    for (const exercise of items) {
      const suggestedFile = `${String(globalIndex).padStart(3, "0")}-${exercise.slug}.png`;
      lines.push(`## ${globalIndex}. ${exercise.name}`);
      lines.push("");
      lines.push(`Arquivo sugerido: \`${suggestedFile}\``);
      lines.push("");
      lines.push("Prompt:");
      lines.push("");
      lines.push("```text");
      lines.push(buildPrompt(exercise));
      lines.push("```");
      lines.push("");

      globalIndex += 1;
    }

    await writeFile(path.join(OUTPUT_DIR, fileName), `${lines.join("\n")}\n`);
    indexLines.push(`- [${muscle}](./${fileName}) - ${items.length} exercicio(s)`);
  }

  await writeFile(path.join(OUTPUT_DIR, "index.md"), `${indexLines.join("\n")}\n`);

  console.log(`Prepared ${exercises.length} ChatGPT Plus prompts in ${path.relative(ROOT, OUTPUT_DIR)}`);
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
