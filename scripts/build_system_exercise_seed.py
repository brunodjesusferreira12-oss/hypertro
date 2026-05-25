from __future__ import annotations

from pathlib import Path
import re
from urllib.parse import quote

from pypdf import PdfReader

ROOT = Path(__file__).resolve().parents[1]
PDF_PATH = Path(
    r"C:\Users\bruno\Downloads\ilide.info-117-ilustracoes-de-exercicios-fisicos-pr_a87fab294d084baf5ebcd767c833370d.pdf"
)
OUT_PATH = ROOT / "supabase" / "seed_system_exercises.sql"


def normalize(value: str) -> str:
    import unicodedata

    return "".join(
        char for char in unicodedata.normalize("NFD", value.lower()) if unicodedata.category(char) != "Mn"
    )


def slugify(value: str) -> str:
    normalized = normalize(value)
    normalized = normalized.replace("°", "")
    normalized = re.sub(r"[^a-z0-9]+", "-", normalized)
    return normalized.strip("-")


def clean_line(line: str) -> str:
    return " ".join(line.replace("\u00a0", " ").split()).strip()


def read_pdf_items() -> list[str]:
    reader = PdfReader(str(PDF_PATH))
    found: dict[int, str] = {}
    for page in reader.pages:
        text = page.extract_text() or ""
        for raw_line in text.splitlines():
            line = clean_line(raw_line)
            match = re.match(r"^(\d{1,3})\.\s+(.+)$", line)
            if match:
                number = int(match.group(1))
                name = clean_line(match.group(2))
                if not name.lower().startswith("juan henrique"):
                    found.setdefault(number, name)
    return [name for _, name in sorted(found.items())]


def primary_muscle(name: str) -> str:
    s = normalize(name)
    if any(key in s for key in ["abs", "abdominal", "giro russo", "prancha", "superman", "suspensao", "mountain climber"]):
        return "Abdomen"
    if any(key in s for key in ["glute", "ponte", "elevacao pelvica"]):
        return "Gluteos"
    if any(key in s for key in ["agachamento", "afundo", "cadeira", "leg press", "flexora", "posterior", "panturrilha", "stiff", "wall sit", "passada", "nordica"]):
        return "Pernas"
    if any(key in s for key in ["supino", "crossover", "crucifixo", "flexao", "peck deck", "voador"]) and "invert" not in s and "inverso" not in s:
        return "Peito"
    if any(key in s for key in ["desenvolvimento", "elevacao frontal", "elevacao lateral", "encolhimento", "rotacao lateral", "voador invertido", "crucifixo inverso", "remada alta"]):
        return "Ombros"
    if any(key in s for key in ["barra fixa", "pulldown", "puxada", "remada", "serrote", "terra", "good morning", "extensao de tronco"]):
        return "Costas"
    if "rosca" in s:
        return "Biceps"
    if "triceps" in s or "paralelas" in s:
        return "Triceps"
    return "Funcional"


def secondary_muscles(name: str, primary: str) -> list[str]:
    s = normalize(name)
    groups: list[str] = []
    if primary in {"Peito", "Ombros"} and any(key in s for key in ["supino", "desenvolvimento", "flexao"]):
        groups.extend(["Triceps", "Ombros"] if primary == "Peito" else ["Triceps"])
    if primary in {"Costas", "Biceps"} and any(key in s for key in ["puxada", "remada", "barra fixa", "serrote"]):
        groups.append("Biceps")
    if primary == "Pernas" and any(key in s for key in ["agachamento", "afundo", "passada", "leg press", "stiff"]):
        groups.append("Gluteos")
    if primary == "Gluteos":
        groups.append("Pernas")
    if primary != "Abdomen" and any(key in s for key in ["terra", "stiff", "agachamento", "mountain"]):
        groups.append("Abdomen")
    return sorted(set(group for group in groups if group != primary))


def equipment(name: str) -> str:
    s = normalize(name)
    if "smith" in s:
        return "Smith"
    if "cross" in s or "polia" in s or "pulley" in s:
        return "Cabo"
    if "halter" in s:
        return "Halteres"
    if "barra" in s:
        return "Barra"
    if "maquina" in s or "hack" in s or "cadeira" in s or "mesa" in s or "voador" in s or "peck" in s:
        return "Maquina"
    if "leg press" in s:
        return "Maquina"
    if "bola" in s:
        return "Bola"
    if "banco" in s:
        return "Banco"
    if any(key in s for key in ["abs", "abdominal", "flexao", "prancha", "mountain", "superman", "wall sit", "barra fixa", "paralelas", "suspensao"]):
        return "Peso corporal"
    return "Peso corporal"


def exercise_type(name: str) -> str:
    s = normalize(name)
    if any(key in s for key in ["mountain climber", "prancha", "wall sit", "superman", "suspensao"]):
        return "functional"
    return "strength"


def level(name: str) -> str:
    s = normalize(name)
    if any(key in s for key in ["barra fixa", "terra", "nordica", "suspensao", "stiff unilateral"]):
        return "advanced"
    if any(key in s for key in ["smith", "maquina", "cadeira", "mesa", "pulley", "leg press", "prancha", "flexao"]):
        return "beginner"
    return "intermediate"


def mechanics(name: str, primary: str) -> str:
    s = normalize(name)
    if any(key in s for key in ["crucifixo", "crossover", "rosca", "triceps", "elevacao", "cadeira", "mesa", "panturrilha", "pulldown", "encolhimento", "rotacao"]):
        return "Isolado"
    if primary == "Abdomen":
        return "Estabilidade" if any(key in s for key in ["prancha", "wall sit", "superman"]) else "Core"
    return "Composto"


def defaults(name: str, primary: str) -> tuple[int, int | None, int | None, int | None, int]:
    s = normalize(name)
    if any(key in s for key in ["prancha", "wall sit", "suspensao"]):
        return 3, 30, 60, 0, 45
    if primary == "Abdomen":
        return 3, 12, 20, 0, 45
    if any(key in s for key in ["terra", "agachamento", "supino", "desenvolvimento"]):
        return 4, 6, 10, 40, 90
    if any(key in s for key in ["panturrilha", "elevacao", "rosca", "triceps", "crucifixo", "crossover"]):
        return 3, 10, 15, 15, 60
    return 4, 8, 12, 30, 75


def tips(name: str, primary: str) -> list[str]:
    s = normalize(name)
    if "supino" in s:
        return ["Mantenha as escápulas encaixadas", "Desça com controle", "Empurre sem perder estabilidade"]
    if any(key in s for key in ["agachamento", "afundo", "passada"]):
        return ["Mantenha joelhos alinhados", "Controle a descida", "Empurre o chão com firmeza"]
    if any(key in s for key in ["puxada", "remada", "barra fixa"]):
        return ["Puxe com os cotovelos", "Contraia as escápulas", "Evite balançar o tronco"]
    if "rosca" in s:
        return ["Cotovelos próximos ao corpo", "Evite impulso", "Controle a fase negativa"]
    if "triceps" in s:
        return ["Mantenha os cotovelos estáveis", "Estenda completamente", "Controle a volta"]
    if primary == "Abdomen":
        return ["Mantenha o abdômen ativo", "Evite puxar o pescoço", "Controle a respiração"]
    return ["Mantenha postura estável", "Controle a amplitude", "Priorize técnica antes da carga"]


def description(name: str, primary: str) -> str:
    return f"Exercício pré-prescrito da biblioteca Hypertro para {primary.lower()}."


def sql_string(value: str | None) -> str:
    if value is None:
        return "null"
    return "'" + value.replace("'", "''") + "'"


def sql_array(values: list[str]) -> str:
    if not values:
        return "array[]::text[]"
    return "array[" + ",".join(sql_string(value) for value in values) + "]"


def nullable_number(value: int | None) -> str:
    return "null" if value is None else str(value)


def build_row(name: str) -> str:
    muscle = primary_muscle(name)
    secondaries = secondary_muscles(name, muscle)
    equip = equipment(name)
    kind = exercise_type(name)
    lvl = level(name)
    mech = mechanics(name, muscle)
    sets, reps_min, reps_max, weight, rest = defaults(name, muscle)
    image_url = f"/exercise-art/{slugify(name)}?muscle={quote(muscle)}&type={kind}&title={quote(name)}"

    values = [
        sql_string(name),
        sql_string(muscle),
        sql_array(secondaries),
        sql_string(equip),
        sql_string(kind),
        sql_string(lvl),
        sql_string(mech),
        sql_string(description(name, muscle)),
        sql_string(image_url),
        sql_array(tips(name, muscle)),
        str(sets),
        nullable_number(reps_min),
        nullable_number(reps_max),
        nullable_number(weight),
        str(rest),
    ]
    return "  (" + ", ".join(values) + ")"


def main() -> None:
    names = read_pdf_items()
    rows = ",\n".join(build_row(name) for name in names)
    sql = f"""-- Hypertro system exercise catalog.
-- Generated from the local PDF exercise list, without reproducing protected PDF images.
-- Run after supabase/schema.sql. It is safe to run more than once.

with catalog (
  name,
  primary_muscle,
  secondary_muscles,
  equipment,
  exercise_type,
  level,
  mechanics,
  description,
  image_url,
  tips,
  default_sets,
  default_reps_min,
  default_reps_max,
  default_weight_kg,
  default_rest_seconds
) as (
  values
{rows}
)
insert into public.exercises (
  user_id,
  is_system,
  name,
  primary_muscle,
  secondary_muscles,
  equipment,
  exercise_type,
  level,
  mechanics,
  description,
  image_url,
  video_url,
  tips,
  default_sets,
  default_reps_min,
  default_reps_max,
  default_weight_kg,
  default_rest_seconds
)
select
  null,
  true,
  c.name,
  c.primary_muscle,
  c.secondary_muscles,
  c.equipment,
  c.exercise_type::public.exercise_type,
  c.level::public.exercise_level,
  c.mechanics,
  c.description,
  c.image_url,
  null,
  c.tips,
  c.default_sets,
  c.default_reps_min,
  c.default_reps_max,
  c.default_weight_kg,
  c.default_rest_seconds
from catalog c
where not exists (
  select 1
  from public.exercises e
  where e.is_system = true
    and lower(e.name) = lower(c.name)
);
"""
    OUT_PATH.write_text(sql, encoding="utf-8")
    print(f"wrote {OUT_PATH} with {len(names)} exercises")


if __name__ == "__main__":
    main()
