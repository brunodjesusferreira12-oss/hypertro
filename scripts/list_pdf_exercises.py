from pathlib import Path
import re

from pypdf import PdfReader

PDF_PATH = Path(
    r"C:\Users\bruno\Downloads\ilide.info-117-ilustracoes-de-exercicios-fisicos-pr_a87fab294d084baf5ebcd767c833370d.pdf"
)


def clean_line(line: str) -> str:
    return " ".join(line.replace("\u00a0", " ").split()).strip()


reader = PdfReader(str(PDF_PATH))
items: list[tuple[int, str, int]] = []

for page_index, page in enumerate(reader.pages, start=1):
    text = page.extract_text() or ""
    for raw_line in text.splitlines():
        line = clean_line(raw_line)
        match = re.match(r"^(\d{1,3})\.\s+(.+)$", line)
        if match:
            number = int(match.group(1))
            name = clean_line(match.group(2))
            if not name.lower().startswith("juan henrique"):
                items.append((number, name, page_index))

seen: dict[int, tuple[int, str, int]] = {}
for item in items:
    seen.setdefault(item[0], item)

for number, name, page in sorted(seen.values()):
    print(f"{number:03d};page={page};{name}")

print(f"total={len(seen)}")
