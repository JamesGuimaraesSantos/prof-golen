#!/usr/bin/env python3
"""
Monta os 7 quadros do Prof. Golen a partir de imagens geradas por IA em arte/
com fundo liso magenta (#FF00FF).

- Remove o fundo magenta com borda suave e despill (sem halo rosa, sem pixelizar).
- Usa o mesmo recorte (bounding box união) em todos os quadros para o personagem
  não "pular" ao piscar ou falar.
- Salva PNGs transparentes em assets/personagem/{estado}.png
- Gera folha de prévia em arte/previa_estados.png
"""
from pathlib import Path
import sys
import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
ARTE_DIR = ROOT / "arte"
OUT_DIR = ROOT / "assets" / "personagem"
ESTADOS = [
    "idle",
    "idle_com_oculos",
    "idle_piscando",
    "idle_sem_oculos",
    "pensando",
    "falando_a",
    "falando_b",
    "irritado",
    "empolgado",
]
ALTURA_ALVO = 720


def remover_magenta(img: Image.Image) -> Image.Image:
    """Remove fundo magenta (#FF00FF) preservando bordas suaves e removendo halo rosa."""
    arr = np.asarray(img.convert("RGBA"), dtype=np.float32)
    r, g, b, a = arr[..., 0], arr[..., 1], arr[..., 2], arr[..., 3]

    # Distância ao magenta puro (255, 0, 255) e índice de "magenticidade"
    # Pixels de fundo têm R alto, B alto e G baixo.
    mag_excess = np.minimum(r, b) - g  # máximo 255 no #FF00FF
    dist_mag = np.sqrt((255.0 - r) ** 2 + g ** 2 + (255.0 - b) ** 2)

    # Máscara de alfa suave:
    # - dist_mag < 75 -> 100% fundo (alfa 0)
    # - 75..155 -> transição suave (anti-aliasing de borda)
    alpha_mask = np.clip((dist_mag - 75.0) / 80.0, 0.0, 1.0)

    # Também protege regiões onde G é alto (não é magenta)
    non_mag = np.clip((55.0 - mag_excess) / 35.0, 0.0, 1.0)
    final_alpha = np.maximum(alpha_mask, non_mag) * (a / 255.0)

    # Despill nas bordas semitransparentes: puxa R e B para baixo onde há excesso de magenta
    edge = (final_alpha > 0.0) & (final_alpha < 0.98) & (mag_excess > 15.0)
    if np.any(edge):
        cap = g[edge] + 25.0
        r[edge] = np.minimum(r[edge], cap)
        b[edge] = np.minimum(b[edge], cap)

    out = np.stack([r, g, b, final_alpha * 255.0], axis=-1)
    return Image.fromarray(np.clip(out, 0, 255).astype(np.uint8), mode="RGBA")


def encontrar_arquivo(estado: str):
    for ext in (".png", ".jpg", ".jpeg", ".webp"):
        p = ARTE_DIR / f"{estado}{ext}"
        if p.exists():
            return p
    return None


def main():
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    ARTE_DIR.mkdir(parents=True, exist_ok=True)

    encontrados = {}
    for est in ESTADOS:
        p = encontrar_arquivo(est)
        if p:
            encontrados[est] = p

    if not encontrados:
        print(f"Nenhuma imagem encontrada em {ARTE_DIR}.")
        print("Esperados:", ", ".join(f"{e}.png" for e in ESTADOS))
        sys.exit(1)

    # Carrega e uniformiza tamanho para o tamanho da base (idle ou primeiro disponível)
    base_key = "idle" if "idle" in encontrados else next(iter(encontrados))
    base_img = Image.open(encontrados[base_key]).convert("RGBA")
    base_size = base_img.size

    limpas = {}
    bboxes = []
    for est, path in encontrados.items():
        im = Image.open(path).convert("RGBA")
        if im.size != base_size:
            im = im.resize(base_size, Image.Resampling.LANCZOS)
        cut = remover_magenta(im)
        limpas[est] = cut
        bb = cut.getbbox()
        if bb:
            bboxes.append(bb)

    if not bboxes:
        print("Erro: todas as imagens ficaram vazias após remover o fundo.")
        sys.exit(1)

    # Bounding box união + pequena margem para manter alinhamento perfeito entre quadros
    x0 = max(0, min(b[0] for b in bboxes) - 16)
    y0 = max(0, min(b[1] for b in bboxes) - 16)
    x1 = min(base_size[0], max(b[2] for b in bboxes) + 16)
    y1 = min(base_size[1], max(b[3] for b in bboxes) + 16)

    finais = {}
    for est, cut in limpas.items():
        cropped = cut.crop((x0, y0, x1, y1))
        w, h = cropped.size
        if h > ALTURA_ALVO:
            nw = max(1, round(w * ALTURA_ALVO / h))
            cropped = cropped.resize((nw, ALTURA_ALVO), Image.Resampling.LANCZOS)
        out_path = OUT_DIR / f"{est}.png"
        cropped.save(out_path, optimize=True)
        finais[est] = cropped
        print(f"OK  {est:14s} -> {out_path.relative_to(ROOT)} ({cropped.size[0]}x{cropped.size[1]})")

    # Gera folha de prévia em fundo escuro (igual à lousa do site)
    cols = min(4, len(finais))
    rows = (len(finais) + cols - 1) // cols
    cell_w, cell_h = 260, 320
    sheet = Image.new("RGBA", (cols * cell_w, rows * cell_h), (24, 39, 34, 255))
    draw = ImageDraw.Draw(sheet)

    for idx, (est, im) in enumerate(finais.items()):
        r_i, c_i = divmod(idx, cols)
        thumb = im.copy()
        thumb.thumbnail((cell_w - 24, cell_h - 46), Image.Resampling.LANCZOS)
        ox = c_i * cell_w + (cell_w - thumb.size[0]) // 2
        oy = r_i * cell_h + (cell_h - 32 - thumb.size[1]) // 2
        sheet.alpha_composite(thumb, (ox, oy))
        draw.text((c_i * cell_w + 12, r_i * cell_h + cell_h - 26), est, fill=(242, 201, 125, 255))

    previa_path = ARTE_DIR / "previa_estados.png"
    sheet.save(previa_path)
    print(f"\nPrévia salva em {previa_path.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
