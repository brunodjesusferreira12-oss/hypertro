from pathlib import Path
from pypdf import PdfReader

pdf_path = Path(r"C:\Users\bruno\Downloads\ilide.info-117-ilustracoes-de-exercicios-fisicos-pr_a87fab294d084baf5ebcd767c833370d.pdf")
reader = PdfReader(str(pdf_path))
print(f"pages={len(reader.pages)}")
for i, page in enumerate(reader.pages[:12], start=1):
    text = page.extract_text() or ""
    images = []
    try:
        images = list(page.images)
    except Exception as exc:
        print(f"page={i} image_error={exc}")
    snippet = " ".join(text.split())[:300]
    print(f"page={i} text_len={len(text)} images={len(images)} text={snippet}")
