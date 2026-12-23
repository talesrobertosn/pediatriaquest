"""Folha de contato para conferir as figuras no olho: python scripts/bancas/folha.py <pasta de saída> <ids...>"""
import json, sys
from pathlib import Path
import pymupdf as f
fs = []
for i in sys.argv[2:]:
    if not Path(f"public/provas/{i}.json").exists(): continue
    for q in json.loads(Path(f"public/provas/{i}.json").read_text(encoding="utf-8")):
        if q.get("imagem"): fs.append((q["imagem"], f"{i}:{q['numero']}", q["enunciado"][-190:].replace("\n", " ")))
for b in range(0, len(fs), 18):
    d = f.open(); p = d.new_page(width=1620, height=1350)
    for k, (img, nome, txt) in enumerate(fs[b:b + 18]):
        x, y = k % 6 * 270 + 4, k // 6 * 450
        p.insert_text((x, y + 12), nome[-46:], fontsize=9, fontname="hebo"); p.insert_textbox(f.Rect(x, y + 16, x + 260, y + 78), txt, fontsize=8.5)
        p.insert_image(f.Rect(x, y + 80, x + 260, y + 444), filename="public/provas/" + img)
    p.get_pixmap().save(str(Path(sys.argv[1]) / f"folha{b // 18}.png"))
print(len(fs), "figuras")
