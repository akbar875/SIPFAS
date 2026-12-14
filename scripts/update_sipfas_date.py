from pathlib import Path

from docx import Document


DOCX_PATH = Path((
    'D:\\TugasMagang\\deliverables\\Rencana_Pengembangan_SIPFAS_2026_2027.docx'
))


# Iterate through paragraphs in the document body and table cells.
def iter_paragraphs(document):
    yield from document.paragraphs
    for table in document.tables:
        for row in table.rows:
            for cell in row.cells:
                yield from cell.paragraphs


# Apply the requested date replacement to the SIPFAS Word documents.
def main() -> None:
    document = Document(DOCX_PATH)
    changed = 0
    for paragraph in iter_paragraphs(document):
        for run in paragraph.runs:
            if "25 September 2026" in run.text:
                run.text = run.text.replace(
                    "25 September 2026",
                    "24 September 2026"
                )
                changed += 1
    if changed != 1:
        raise RuntimeError(f"Expected one date replacement, found {changed}")
    document.save(DOCX_PATH)
    print(DOCX_PATH)


if __name__ == "__main__":
    main()
