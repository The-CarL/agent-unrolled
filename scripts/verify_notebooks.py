"""Replay each notebook in a clean kernel and check its saved examples."""

import os
from difflib import unified_diff
from pathlib import Path
from tempfile import TemporaryDirectory

import nbformat
from nbclient import NotebookClient


def printed_lines(book):
    lines = []
    for index, cell in enumerate(book.cells, 1):
        # Jupyter can split a single print across several stream messages.
        text = "".join(
            out.text for out in cell.get("outputs", []) if out.get("name") == "stdout"
        )
        lines.extend(f"cell {index}  {line.rstrip()}" for line in text.splitlines())
    return lines


def verify(path):
    book = nbformat.read(path, as_version=4)
    nbformat.validate(book)
    saved = printed_lines(book)
    for cell in book.cells:
        if cell.cell_type == "code":
            cell.outputs = []

    with TemporaryDirectory() as work:
        cwd = Path(work) / "notebooks"
        cwd.mkdir()
        client = NotebookClient(book, kernel_name="python3", timeout=60, force_raise_errors=True)
        client.execute(cwd=str(cwd), env=dict(os.environ, IPYTHONDIR=work))

    replay = printed_lines(book)
    if saved != replay:
        diff = unified_diff(saved, replay, "saved", "replay", lineterm="")
        raise SystemExit(f"{path.name} output changed\n" + "\n".join(diff))
    print(f"PASS  {path.name}  ({len(replay)} printed lines)", flush=True)


if __name__ == "__main__":
    os.environ.update(AGENT_UNROLLED_MODE="replay", PYTHONDONTWRITEBYTECODE="1")
    os.environ.pop("OPENAI_API_KEY", None)
    os.environ.pop("OPENAI_MODEL", None)
    notebooks = sorted((Path(__file__).resolve().parents[1] / "notebooks").glob("*.ipynb"))
    if not notebooks:
        raise SystemExit("No notebooks found")
    for notebook in notebooks:
        verify(notebook)
    print(f"All {len(notebooks)} notebooks matched their saved examples.")
