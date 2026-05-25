import { copyFile, mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const ROOT = process.cwd();
const SEED_PATH = path.join(ROOT, "supabase", "seed_system_exercises.sql");
const IMAGE_DIR = path.join(ROOT, "public", "exercise-images");
const INBOX_DIR = path.join(IMAGE_DIR, "inbox");
const SQL_PATH = path.join(ROOT, "supabase", "update_imported_exercise_images.sql");
const REPORT_PATH = path.join(IMAGE_DIR, "import-report.json");
const VALID_EXTENSIONS = new Set([".png", ".jpg", ".jpeg", ".webp"]);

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

    if (!name || rows.some((row) => row.name === name)) continue;

    rows.push({
      name,
      slug: slugify(name)
    });
  }

  return rows;
}

function normalizeFileBase(fileName) {
  return path
    .basename(fileName, path.extname(fileName))
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/^\d+[-_\s]+/, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function buildSql(imported) {
  const values = imported
    .map((item) => {
      const name = item.name.replace(/'/g, "''");
      const imageUrl = item.image_url.replace(/'/g, "''");
      return `  ('${name}', '${imageUrl}')`;
    })
    .join(",\n");

  return `-- Hypertro imported exercise images
-- Generated from files in public/exercise-images/inbox.

with image_map(name, image_url) as (
  values
${values}
)
update public.exercises e
set
  image_url = image_map.image_url,
  updated_at = now()
from image_map
where e.is_system = true
  and e.name = image_map.name;
`;
}

async function main() {
  await mkdir(INBOX_DIR, { recursive: true });

  const sql = await readFile(SEED_PATH, "utf8");
  const exercises = parseSeedRows(sql);
  const inboxFiles = await readdir(INBOX_DIR);
  const candidates = inboxFiles
    .filter((fileName) => VALID_EXTENSIONS.has(path.extname(fileName).toLowerCase()))
    .map((fileName) => ({
      fileName,
      base: normalizeFileBase(fileName),
      extension: path.extname(fileName).toLowerCase()
    }));

  const imported = [];
  const missing = [];

  for (const exercise of exercises) {
    const match = candidates.find((candidate) => candidate.base === exercise.slug);

    if (!match) {
      missing.push(exercise);
      continue;
    }

    const extension = match.extension === ".jpeg" ? ".jpg" : match.extension;
    const outputName = `${exercise.slug}${extension}`;
    const sourcePath = path.join(INBOX_DIR, match.fileName);
    const outputPath = path.join(IMAGE_DIR, outputName);
    const imageUrl = `/exercise-images/${outputName}`;

    await copyFile(sourcePath, outputPath);
    imported.push({ ...exercise, source: match.fileName, output: outputName, image_url: imageUrl });
  }

  if (imported.length > 0) {
    await writeFile(SQL_PATH, buildSql(imported));
  }

  await writeFile(
    REPORT_PATH,
    `${JSON.stringify(
      {
        imported_count: imported.length,
        missing_count: missing.length,
        imported,
        missing
      },
      null,
      2
    )}\n`
  );

  console.log(`Imported ${imported.length} image(s). Missing ${missing.length}.`);
  console.log(`Report: ${path.relative(ROOT, REPORT_PATH)}`);
  if (imported.length > 0) console.log(`SQL: ${path.relative(ROOT, SQL_PATH)}`);
  if (imported.length === 0) {
    console.log("Place downloaded images in public/exercise-images/inbox using names like 001-supino-reto-barra.png.");
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
