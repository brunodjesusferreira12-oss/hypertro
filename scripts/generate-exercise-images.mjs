import { Buffer } from "node:buffer";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const ROOT = process.cwd();
const SEED_PATH = path.join(ROOT, "supabase", "seed_system_exercises.sql");
const OUTPUT_DIR = path.join(ROOT, "public", "exercise-images");
const PROMPTS_PATH = path.join(OUTPUT_DIR, "prompts.jsonl");
const MANIFEST_PATH = path.join(OUTPUT_DIR, "manifest.json");
const SQL_PATH = path.join(ROOT, "supabase", "update_system_exercise_images.sql");

const DEFAULT_MODEL = "gpt-image-2";
const DEFAULT_QUALITY = "high";
const DEFAULT_SIZE = "1024x1024";

function parseArgs(argv) {
  const args = {
    delay: 1500,
    dryRun: false,
    force: false,
    limit: undefined,
    model: DEFAULT_MODEL,
    offset: 0,
    only: "",
    quality: DEFAULT_QUALITY,
    size: DEFAULT_SIZE
  };

  for (let index = 0; index < argv.length; index += 1) {
    const item = argv[index];
    const next = argv[index + 1];

    if (item === "--dry-run") args.dryRun = true;
    if (item === "--force") args.force = true;
    if (item === "--delay" && next) {
      args.delay = Number(next);
      index += 1;
    }
    if (item === "--limit" && next) {
      args.limit = Number(next);
      index += 1;
    }
    if (item === "--offset" && next) {
      args.offset = Number(next);
      index += 1;
    }
    if (item === "--only" && next) {
      args.only = next;
      index += 1;
    }
    if (item === "--model" && next) {
      args.model = next;
      index += 1;
    }
    if (item === "--quality" && next) {
      args.quality = next;
      index += 1;
    }
    if (item === "--size" && next) {
      args.size = next;
      index += 1;
    }
  }

  return args;
}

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
  const rowPattern = /^\s*\('((?:''|[^'])*)',\s*'((?:''|[^'])*)',\s*array\[[^\]]*\]::?text\[\]|\s*\('((?:''|[^'])*)',\s*'((?:''|[^'])*)',/gm;
  let match;

  while ((match = rowPattern.exec(sql)) !== null) {
    const name = unescapeSqlString(match[1] || match[3] || "");
    const primaryMuscle = unescapeSqlString(match[2] || match[4] || "");

    if (!name || rows.some((row) => row.name === name)) continue;

    const lineEnd = sql.indexOf("\n", match.index);
    const line = sql.slice(match.index, lineEnd === -1 ? undefined : lineEnd);
    const columns = line.split(/,\s*(?=(?:[^']*'[^']*')*[^']*$)/);
    const equipment = columns[3]?.trim()?.replace(/^'|'$/g, "").replace(/''/g, "'") || "";

    rows.push({
      name,
      primaryMuscle,
      equipment,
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

function buildSql(exercises) {
  const values = exercises
    .map((exercise) => {
      const name = exercise.name.replace(/'/g, "''");
      const url = `/exercise-images/${exercise.slug}.png`;
      return `  ('${name}', '${url}')`;
    })
    .join(",\n");

  return `-- Hypertro generated exercise images
-- Run this only after generating the files in public/exercise-images
-- and deploying the app, so the public URLs exist.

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

async function fileExists(filePath) {
  try {
    await readFile(filePath);
    return true;
  } catch {
    return false;
  }
}

async function sleep(ms) {
  await new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

async function generateImage({ apiKey, args, exercise, prompt, outputPath }) {
  const response = await fetch("https://api.openai.com/v1/images/generations", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model: args.model,
      prompt,
      quality: args.quality,
      size: args.size,
      output_format: "png",
      background: "opaque"
    })
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Failed to generate ${exercise.name}: ${response.status} ${errorText}`);
  }

  const result = await response.json();
  const imageBase64 = result?.data?.[0]?.b64_json;

  if (!imageBase64) {
    throw new Error(`No image data returned for ${exercise.name}`);
  }

  await writeFile(outputPath, Buffer.from(imageBase64, "base64"));
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const sql = await readFile(SEED_PATH, "utf8");
  const allExercises = parseSeedRows(sql);

  if (allExercises.length === 0) {
    throw new Error("No exercise rows found in supabase/seed_system_exercises.sql");
  }

  await mkdir(OUTPUT_DIR, { recursive: true });

  const filtered = allExercises.filter((exercise) => {
    if (!args.only) return true;
    return exercise.name.toLowerCase().includes(args.only.toLowerCase());
  });

  const selected = filtered.slice(args.offset, args.limit ? args.offset + args.limit : undefined);
  const promptRows = allExercises.map((exercise) => ({
    name: exercise.name,
    slug: exercise.slug,
    primary_muscle: exercise.primaryMuscle,
    equipment: exercise.equipment,
    output: `/exercise-images/${exercise.slug}.png`,
    prompt: buildPrompt(exercise)
  }));

  await writeFile(PROMPTS_PATH, `${promptRows.map((row) => JSON.stringify(row)).join("\n")}\n`);
  await writeFile(SQL_PATH, buildSql(allExercises));

  if (args.dryRun) {
    console.log(`Prepared ${allExercises.length} prompts at ${path.relative(ROOT, PROMPTS_PATH)}`);
    console.log(`Prepared SQL at ${path.relative(ROOT, SQL_PATH)}`);
    console.log(`Dry run selected ${selected.length} exercise(s).`);
    return;
  }

  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    throw new Error("OPENAI_API_KEY is missing. Set it locally before running image generation.");
  }

  const manifest = [];

  for (const [index, exercise] of selected.entries()) {
    const outputPath = path.join(OUTPUT_DIR, `${exercise.slug}.png`);
    const prompt = buildPrompt(exercise);
    const alreadyExists = await fileExists(outputPath);

    if (alreadyExists && !args.force) {
      console.log(`[${index + 1}/${selected.length}] skipped existing ${exercise.name}`);
      manifest.push({ ...exercise, image_url: `/exercise-images/${exercise.slug}.png`, status: "existing" });
      continue;
    }

    console.log(`[${index + 1}/${selected.length}] generating ${exercise.name}`);
    await generateImage({ apiKey, args, exercise, outputPath, prompt });
    manifest.push({ ...exercise, image_url: `/exercise-images/${exercise.slug}.png`, status: "generated" });

    if (args.delay > 0 && index < selected.length - 1) {
      await sleep(args.delay);
    }
  }

  await writeFile(
    MANIFEST_PATH,
    `${JSON.stringify(
      {
        generated_at: new Date().toISOString(),
        model: args.model,
        quality: args.quality,
        size: args.size,
        items: manifest
      },
      null,
      2
    )}\n`
  );

  console.log(`Done. Generated manifest at ${path.relative(ROOT, MANIFEST_PATH)}`);
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
