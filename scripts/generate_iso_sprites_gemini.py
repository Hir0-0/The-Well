#!/usr/bin/env python3
"""
Pipeline de Arte (Fases 1 e 2) — Geração e Pós-Processamento de Sprites
Isométricas 32x32 via Google Gemini API (`google-genai`).

FASE 1 — Geração Image-to-Image:
  - Lê `mobs_to_generate.json` e a sprite original do Tibia.
  - Envia a sprite original como `reference_image` + prompts positivo/negativo
    para a API oficial do Google Gemini (`google-genai`).
  - Salva a imagem bruta em alta resolução em `scripts/output_raw/{id}.png`.

FASE 2 — Pós-Processamento e Integração:
  - Abre a imagem retornada com `PIL.Image`.
  - Remove o fundo (se não for transparente nativo) usando chroma key inteligente
    com flood-fill a partir das bordas (suporta fundo sólido e quadriculado).
  - Centraliza e redimensiona para **32x32** com `Image.Resampling.NEAREST`.
  - Salva em `public/assets/tibia_iso/{id}.png`.
  - Atualiza `src/renderCommon/game/data/mobData.ts` (opcional via `--update-mob-data`)
    para apontar os `spritePath` para `./assets/tibia_iso/{id}.png`.

Instalação de dependências:
    pip install google-genai Pillow

Configuração da chave de API:
    export GEMINI_API_KEY="sua_chave_real_aqui"
"""

from __future__ import annotations

import argparse
import base64
import io
import json
import math
import os
import re
import sys
import time
from collections import Counter, deque
from pathlib import Path
from typing import Any
from urllib.request import urlopen

from PIL import Image

try:
    from google import genai
    from google.genai import types
except ImportError as exc:  # pragma: no cover - feedback amigável ao usuário
    print(
        "[ERRO] Biblioteca 'google-genai' não encontrada.\n"
        "Instale as dependências com: pip install google-genai Pillow",
        file=sys.stderr,
    )
    raise SystemExit(1) from exc


# =============================================================================
# CONFIGURAÇÃO DA API, PROMPTS E CAMINHOS
# =============================================================================

# Configure a variável de ambiente GEMINI_API_KEY ou substitua o placeholder abaixo.
GEMINI_API_KEY: str = os.environ.get("GEMINI_API_KEY", "YOUR_GEMINI_API_KEY")

# Modelo multimodal oficial do Google Gemini com suporte a geração de imagens.
DEFAULT_MODEL: str = os.environ.get("GEMINI_IMAGE_MODEL", "gemini-2.5-flash-image")

POSITIVE_PROMPT_TEMPLATE: str = (
    "tibia style, pixel art, isometric 3/4 view, top-down isometric, "
    "{mob_name}, game asset, sharp focus, transparent background, flat colors"
)

NEGATIVE_PROMPT: str = (
    "oblique view, 2d side view, 3d render, realistic, blurry, "
    "anti-aliasing, text, watermark"
)

PROJECT_ROOT: Path = Path(__file__).resolve().parent.parent
DEFAULT_MOBS_JSON: Path = PROJECT_ROOT / "mobs_to_generate.json"
DEFAULT_RAW_OUTPUT_DIR: Path = PROJECT_ROOT / "scripts" / "output_raw"
DEFAULT_ISO_OUTPUT_DIR: Path = PROJECT_ROOT / "public" / "assets" / "tibia_iso"
DEFAULT_MOB_DATA_TS: Path = (
    PROJECT_ROOT / "src" / "renderCommon" / "game" / "data" / "mobData.ts"
)
TARGET_SPRITE_SIZE: int = 32


# =============================================================================
# FASE 1 — LEITURA DE MOBS, IMAGEM DE REFERÊNCIA E CHAMADA GEMINI
# =============================================================================


def load_mobs_list(json_path: Path) -> list[dict[str, Any]]:
    """Carrega a lista de mobs a partir de `mobs_to_generate.json`."""
    if not json_path.exists():
        raise FileNotFoundError(
            f"Arquivo de lista de mobs não encontrado: {json_path}"
        )

    with json_path.open("r", encoding="utf-8") as fh:
        data = json.load(fh)

    if isinstance(data, dict) and "mobs" in data:
        data = data["mobs"]

    if not isinstance(data, list):
        raise ValueError(
            f"Formato inválido em {json_path}: esperado uma lista JSON de mobs."
        )

    return data


def resolve_sprite_path(mob: dict[str, Any], project_root: Path) -> Path:
    """Resolve o caminho da sprite original do Tibia para um mob."""
    raw_path = (
        mob.get("original_sprite")
        or mob.get("sprite_path")
        or mob.get("spritePath")
        or mob.get("source_sprite")
        or mob.get("path")
    )

    if not raw_path:
        mob_id = mob.get("id", "")
        raw_path = f"public/assets/tibia/mobs/{mob_id}.png"

    candidate = Path(str(raw_path))
    if candidate.is_absolute():
        return candidate

    cleaned = str(raw_path).lstrip("./")
    direct = project_root / cleaned
    if direct.exists():
        return direct

    under_public = project_root / "public" / cleaned
    if under_public.exists():
        return under_public

    return direct


def prepare_reference_image(
    sprite_path: Path,
    crop_first_frame: bool = True,
    upscale_size: int = 256,
) -> tuple[Image.Image, bytes]:
    """
    Carrega a sprite original do Tibia como referência para Image-to-Image.

    - Se a imagem for uma spritesheet horizontal (ex.: 96x32 com 3 frames de 32x32)
      e `crop_first_frame=True`, extrai o primeiro frame quadrado para evitar que
      o modelo gere múltiplas cópias lado a lado.
    - Aplica upscale NEAREST em memória (padrão 256x256) para que o Gemini
      identifique nitidamente a silhueta e as cores originais sem borramento.
    """
    if not sprite_path.exists():
        raise FileNotFoundError(f"Sprite original não encontrada: {sprite_path}")

    with Image.open(sprite_path) as img:
        rgba = img.convert("RGBA")

    width, height = rgba.size
    if crop_first_frame and width > height and (width % height == 0):
        rgba = rgba.crop((0, 0, height, height))

    if upscale_size and max(rgba.size) < upscale_size:
        scale = max(1, upscale_size // max(rgba.size))
        new_size = (rgba.width * scale, rgba.height * scale)
        rgba = rgba.resize(new_size, Image.Resampling.NEAREST)

    buffer = io.BytesIO()
    rgba.save(buffer, format="PNG")
    return rgba, buffer.getvalue()


def build_gemini_prompt(mob_name: str, category: str = "mob") -> str:
    """
    Monta o prompt completo (positivo + negativo + diretriz Image-to-Image)
    adaptado por categoria (`mob`, `boss`, `character`, `item`, `terrain`) com
    foco em máxima legibilidade em 32x32 e contorno pixel-art limpo.
    """
    cat = (category or "mob").lower()
    positive = POSITIVE_PROMPT_TEMPLATE.format(mob_name=mob_name)

    if cat == "terrain":
        return (
            "You are a pixel-art RPG tileset artist converting a classic Tibia terrain tile "
            "into a crisp seamless top-down isometric 32x32 pixel-art texture.\n"
            "Use the attached reference_image strictly for the exact color palette and material feel.\n\n"
            f"Positive style requirements: tibia style, pixel art, top-down isometric ground/wall tile, "
            f"{mob_name}, seamless tileable texture, game asset, sharp focus, flat colors, clean low-noise pixel pattern\n"
            f"Strictly avoid (negative prompt): {NEGATIVE_PROMPT}, borders, frames, margins, isolated object, vignette, noisy grain\n\n"
            "Output rules:\n"
            "- Full-bleed edge-to-edge 1:1 square tile covering 100% of the canvas (NO empty background, NO magenta, NO border).\n"
            "- Clean simplified 32x32 pixel-art grid feel with 3-4 flat color tones, seamless edges, and zero noisy clutter."
        )

    if cat == "item":
        return (
            "You are a pixel-art RPG icon artist converting a classic Tibia item sprite "
            "into a crisp, immediately readable 32x32 isometric inventory icon.\n"
            "Use the attached reference_image strictly for the item's silhouette, identity, and exact color palette.\n\n"
            f"Positive style requirements: {positive}, RPG inventory item icon, bold crisp 1px black pixel-art outline, "
            "clean simplified iconic shape, 3-tone flat shading, high contrast readability\n"
            f"Strictly avoid (negative prompt): {NEGATIVE_PROMPT}, noisy micro-details, cluttered texture, thin faint lines, multiple items\n\n"
            "Output rules:\n"
            "- Single iconic item centered in a 1:1 square frame with clean margin.\n"
            "- Bold crisp 1px black pixel-art outline around the item and major parts for instant readability at 32x32.\n"
            "- Pure solid uniform chroma-key background (#FF00FF magenta, NO checkerboard, NO drop shadow, NO scenery)."
        )

    if cat in ("boss", "character"):
        role_desc = (
            "epic RPG boss creature" if cat == "boss" else "classic RPG character/NPC"
        )
        return (
            f"You are a master 32x32 pixel-art sprite artist converting a classic Tibia {role_desc} "
            "into an ultra-readable, clean isometric 3/4 top-down RPG sprite.\n"
            "Use the attached reference_image strictly for the EXACT color palette, iconic features "
            "(such as crown, horns, wings, armor, hat, weapon, shield, or outfit), and identity.\n"
            "Re-pose the figure STANDING UPRIGHT vertically in a clear, unmistakable isometric 3/4 front-right stance "
            "(head clearly separated at top, torso in middle, arms/weapon/wings clearly separated from body, feet planted at bottom — NEVER curled up, NEVER lying diagonally).\n\n"
            f"Positive style requirements: {positive}, bold crisp 1px black pixel-art outline around the entire silhouette "
            "and separating head, torso, arms, legs, and gear; clean simplified shapes; low-res 32x32 pixel-art grid feel; "
            "flat 3-tone cel-shaded colors (shadow, base, highlight); high contrast readability at small 32x32 size\n"
            f"Strictly avoid (negative prompt): {NEGATIVE_PROMPT}, muddy blended colors, noisy micro-details, messy pixels, "
            "curled blob silhouette, missing black outline, lying diagonally\n\n"
            "Output rules:\n"
            "- Single character/boss centered in a 1:1 square frame with comfortable margin.\n"
            "- Bold crisp 1px black pixel-art outline for unmistakable silhouette readability at 32x32.\n"
            "- Keep the exact colors from the reference_image (do not recolor purple to red, etc.).\n"
            "- Pure solid uniform chroma-key background (#FF00FF magenta, NO checkerboard, NO floor shadow, NO scenery)."
        )

    # Padrão: mob
    return (
        "You are a master 32x32 pixel-art sprite artist converting a classic Tibia creature "
        "sprite into a crisp, ultra-readable isometric 3/4 top-down RPG game sprite.\n"
        "Use the attached reference_image strictly for the creature's silhouette, identity, "
        "equipment, and exact color palette, while re-posing it standing upright in a clean "
        "top-down isometric 3/4 view angle (head at top, feet at bottom, NOT lying diagonally or flat).\n\n"
        f"Positive style requirements: {positive}, bold crisp 1px black pixel-art outline, "
        "clean simplified shapes, low-res 32x32 pixel-art grid feel, flat 3-tone cel-shaded colors, "
        "high contrast readability, zero visual noise\n"
        f"Strictly avoid (negative prompt): {NEGATIVE_PROMPT}, muddy colors, noisy micro-details, missing black outline, lying diagonally\n\n"
        "Output rules:\n"
        "- Single creature centered in a 1:1 square frame with comfortable margin.\n"
        "- Pure solid uniform chroma-key background (#FF00FF magenta, "
        "NO checkerboard pattern, NO floor shadow, NO scenery, NO UI elements).\n"
        "- Crisp pixel-art silhouette with flat colors and no anti-aliasing blur."
    )


def extract_image_bytes(response: Any) -> bytes:
    """Baixa ou extrai os bytes da primeira imagem retornada na resposta do Gemini."""
    parts = getattr(response, "parts", None)
    if not parts and getattr(response, "candidates", None):
        first_candidate = response.candidates[0]
        if first_candidate and first_candidate.content:
            parts = first_candidate.content.parts

    if not parts:
        raise RuntimeError("Resposta do Gemini não contém conteúdo/partes.")

    for part in parts:
        inline_data = getattr(part, "inline_data", None)
        if inline_data and getattr(inline_data, "data", None):
            mime_type = getattr(inline_data, "mime_type", "") or ""
            if mime_type.startswith("image/") or not mime_type:
                raw_data = inline_data.data
                if isinstance(raw_data, bytes):
                    return raw_data
                if isinstance(raw_data, str):
                    return base64.b64decode(raw_data)

        file_data = getattr(part, "file_data", None)
        if file_data and getattr(file_data, "file_uri", None):
            uri = str(file_data.file_uri)
            if uri.startswith(("http://", "https://")):
                with urlopen(uri, timeout=30) as resp:  # noqa: S310
                    return resp.read()

    text_snippets = [
        getattr(part, "text", "") for part in parts if getattr(part, "text", None)
    ]
    diagnostic = " | ".join(text_snippets).strip()
    raise RuntimeError(
        "O Gemini não retornou nenhuma imagem na resposta."
        + (f" Mensagem do modelo: {diagnostic}" if diagnostic else "")
    )


def generate_isometric_sprite(
    client: genai.Client,
    model_name: str,
    mob_name: str,
    reference_png_bytes: bytes,
    category: str = "mob",
    max_retries: int = 3,
    base_backoff_sec: float = 2.0,
) -> bytes:
    """
    Envia o prompt + imagem de referência (Image-to-Image) para a API Gemini
    e retorna os bytes da imagem de alta resolução gerada.
    """
    prompt_text = build_gemini_prompt(mob_name, category=category)
    reference_part = types.Part.from_bytes(
        data=reference_png_bytes,
        mime_type="image/png",
    )

    config = types.GenerateContentConfig(
        response_modalities=["IMAGE"],
        image_config=types.ImageConfig(
            aspect_ratio="1:1",
        ),
    )

    last_error: Exception | None = None
    for attempt in range(1, max_retries + 1):
        try:
            response = client.models.generate_content(
                model=model_name,
                contents=[prompt_text, reference_part],
                config=config,
            )
            return extract_image_bytes(response)
        except Exception as exc:
            last_error = exc
            err_text = str(exc)
            if "API_KEY_INVALID" in err_text or "API key not valid" in err_text:
                raise RuntimeError(
                    "Chave de API do Google Gemini inválida (API_KEY_INVALID). "
                    "Verifique sua GEMINI_API_KEY gerada no Google AI Studio."
                ) from exc
            if attempt >= max_retries:
                break
            wait_time = base_backoff_sec * (2 ** (attempt - 1))
            print(
                f"  [AVISO] Tentativa {attempt}/{max_retries} falhou ({exc}). "
                f"Aguardando {wait_time:.1f}s antes de tentar novamente..."
            )
            time.sleep(wait_time)

    raise RuntimeError(
        f"Falha ao gerar imagem para '{mob_name}' após {max_retries} tentativas: {last_error}"
    ) from last_error


# =============================================================================
# FASE 2 — PÓS-PROCESSAMENTO (CHROMA KEY + RESIZE 32x32 NEAREST) E INTEGRAÇÃO
# =============================================================================


def parse_hex_color(hex_str: str) -> tuple[int, int, int]:
    """Converte uma cor hexadecimal (ex.: '#FF00FF' ou '00FF00') em tupla RGB."""
    cleaned = hex_str.strip().lstrip("#")
    if len(cleaned) != 6:
        raise ValueError(f"Cor hexadecimal inválida para chroma key: '{hex_str}'")
    return (int(cleaned[0:2], 16), int(cleaned[2:4], 16), int(cleaned[4:6], 16))


def _color_distance(c1: tuple[int, int, int], c2: tuple[int, int, int]) -> float:
    return math.sqrt(
        (c1[0] - c2[0]) ** 2 + (c1[1] - c2[1]) ** 2 + (c1[2] - c2[2]) ** 2
    )


def _is_neutral_gray(rgb: tuple[int, int, int], max_spread: int = 18) -> bool:
    return (max(rgb) - min(rgb)) <= max_spread


def has_native_transparency(img: Image.Image, border_ratio_threshold: float = 0.70) -> bool:
    """Retorna True se a maioria dos pixels da borda já for transparente."""
    rgba = img.convert("RGBA")
    w, h = rgba.size
    px = rgba.load()
    border_pixels = 0
    transparent_pixels = 0

    for x in range(w):
        for y in (0, h - 1):
            border_pixels += 1
            if px[x, y][3] <= 16:
                transparent_pixels += 1
    for y in range(1, h - 1):
        for x in (0, w - 1):
            border_pixels += 1
            if px[x, y][3] <= 16:
                transparent_pixels += 1

    return border_pixels > 0 and (transparent_pixels / border_pixels) >= border_ratio_threshold


def detect_background_key_colors(img: Image.Image) -> list[tuple[int, int, int]]:
    """
    Detecta automaticamente a(s) cor(es) de fundo analisando as bordas da imagem.

    Suporta:
      - Fundo chroma key sólido (ex.: magenta #FF00FF, verde #00FF00, branco #FFFFFF, preto #000000).
      - Padrão quadriculado cinza/branco falso (checkerboard) ocasionalmente gerado por IAs.
    """
    rgba = img.convert("RGBA")
    w, h = rgba.size
    px = rgba.load()

    # Quantiza em passos de 4 para agrupar variações mínimas de compressão
    buckets: Counter[tuple[int, int, int]] = Counter()
    samples_by_bucket: dict[tuple[int, int, int], list[tuple[int, int, int]]] = {}

    border_coords: list[tuple[int, int]] = []
    for x in range(w):
        border_coords.append((x, 0))
        border_coords.append((x, h - 1))
    for y in range(1, h - 1):
        border_coords.append((0, y))
        border_coords.append((w - 1, y))

    for x, y in border_coords:
        r, g, b, a = px[x, y]
        if a <= 16:
            continue
        q = (r // 4 * 4, g // 4 * 4, b // 4 * 4)
        buckets[q] += 1
        samples_by_bucket.setdefault(q, []).append((r, g, b))

    if not buckets:
        return []

    def avg_color(bucket: tuple[int, int, int]) -> tuple[int, int, int]:
        pts = samples_by_bucket[bucket]
        n = len(pts)
        return (
            sum(p[0] for p in pts) // n,
            sum(p[1] for p in pts) // n,
            sum(p[2] for p in pts) // n,
        )

    total = sum(buckets.values())
    most_common = buckets.most_common(4)
    primary_color = avg_color(most_common[0][0])
    key_colors = [primary_color]

    # Se houver uma segunda cor neutra relevante nas bordas (ex.: padrão quadriculado
    # branco + cinza claro), inclui também para remoção completa do checkerboard.
    if len(most_common) >= 2:
        second_bucket, second_count = most_common[1]
        second_color = avg_color(second_bucket)
        if (
            second_count / total >= 0.15
            and _is_neutral_gray(primary_color)
            and _is_neutral_gray(second_color)
            and _color_distance(primary_color, second_color) > 12
        ):
            key_colors.append(second_color)

    return key_colors


def _is_chroma_saturated(rgb: tuple[int, int, int]) -> bool:
    """Retorna True para cores chroma key puras/saturadas (ex.: magenta #FF00FF, verde #00FF00)."""
    r, g, b = rgb
    mx = max(r, g, b)
    mn = min(r, g, b)
    if mx < 160 or (mx - mn) < 140:
        return False
    # Magenta puro (alto R e B, baixo G) ou verde chroma puro (alto G, baixo R e B)
    is_magenta = r >= 180 and b >= 180 and g <= 90
    is_green = g >= 180 and r <= 90 and b <= 90
    is_cyan = g >= 180 and b >= 180 and r <= 90
    return is_magenta or is_green or is_cyan


def remove_background_chroma_key(
    img: Image.Image,
    key_color: tuple[int, int, int] | None = None,
    tolerance: int = 48,
) -> Image.Image:
    """
    Remove o fundo da imagem usando chroma key com flood-fill a partir das bordas.

    - Se a imagem já tiver transparência nativa e `key_color` não for forçado,
      preserva o canal alpha original.
    - Caso contrário, executa BFS a partir de todos os pixels de borda que batam
      com a cor-chave (evitando apagar cores idênticas no interior da criatura).
    - Quando a cor-chave for um chroma key saturado (magenta #FF00FF, verde #00FF00,
      ciano #00FFFF), remove também ilhas internas fechadas (ex.: espaços entre patas
      de aranhas ou pernas de humanoides).
    - Também remove eventuais pixels de halo de 1px na fronteira da silhueta
      com cor muito próxima do chroma key.
    """
    rgba = img.convert("RGBA")
    if key_color is None and has_native_transparency(rgba):
        return rgba

    key_colors = [key_color] if key_color is not None else detect_background_key_colors(rgba)
    if not key_colors:
        return rgba

    w, h = rgba.size
    px = rgba.load()

    def matches_key(r: int, g: int, b: int, a: int, tol: float) -> bool:
        if a <= 16:
            return True
        rgb = (r, g, b)
        return any(_color_distance(rgb, kc) <= tol for kc in key_colors)

    visited = bytearray(w * h)
    bg_mask = bytearray(w * h)
    queue: deque[tuple[int, int]] = deque()

    def try_seed(x: int, y: int) -> None:
        idx = y * w + x
        if visited[idx]:
            return
        r, g, b, a = px[x, y]
        if matches_key(r, g, b, a, tolerance):
            visited[idx] = 1
            bg_mask[idx] = 1
            queue.append((x, y))

    for x in range(w):
        try_seed(x, 0)
        try_seed(x, h - 1)
    for y in range(1, h - 1):
        try_seed(0, y)
        try_seed(w - 1, y)

    # Flood-fill 4-conectado a partir das bordas
    while queue:
        cx, cy = queue.popleft()
        for nx, ny in ((cx - 1, cy), (cx + 1, cy), (cx, cy - 1), (cx, cy + 1)):
            if 0 <= nx < w and 0 <= ny < h:
                idx = ny * w + nx
                if not visited[idx]:
                    r, g, b, a = px[nx, ny]
                    if matches_key(r, g, b, a, tolerance):
                        visited[idx] = 1
                        bg_mask[idx] = 1
                        queue.append((nx, ny))

    # Se a cor-chave for um chroma key saturado (ex.: magenta #FF00FF), remove
    # também buracos internos fechados (ex.: vãos entre patas/braços/pernas).
    if len(key_colors) == 1 and _is_chroma_saturated(key_colors[0]):
        kc = key_colors[0]
        interior_tol = min(tolerance + 18, 85)
        for y in range(h):
            row_off = y * w
            for x in range(w):
                idx = row_off + x
                if not bg_mask[idx]:
                    r, g, b, a = px[x, y]
                    if a <= 16 or _color_distance((r, g, b), kc) <= interior_tol:
                        bg_mask[idx] = 1

    # Despill/limpeza de halo de borda (especialmente franjas magenta/verde de compressão JPEG).
    is_saturated_key = len(key_colors) == 1 and _is_chroma_saturated(key_colors[0])
    is_magenta_key = is_saturated_key and key_colors[0][0] >= 180 and key_colors[0][2] >= 180 and key_colors[0][1] <= 90
    is_green_key = is_saturated_key and key_colors[0][1] >= 180 and key_colors[0][0] <= 90 and key_colors[0][2] <= 90

    def is_fringe_pixel(r: int, g: int, b: int, a: int, tol: float) -> bool:
        if matches_key(r, g, b, a, tol):
            return True
        if is_magenta_key and r >= g + 32 and b >= g + 32 and min(r, b) >= 65:
            return True
        if is_green_key and g >= r + 35 and g >= b + 35 and g >= 70:
            return True
        return False

    halo_tol = min(135.0, tolerance * 1.8)
    passes = 3 if is_saturated_key else 1
    for _ in range(passes):
        halo_mask = bytearray(w * h)
        changed = False
        for y in range(h):
            row_off = y * w
            for x in range(w):
                idx = row_off + x
                if bg_mask[idx]:
                    continue
                touches_bg = (
                    (x > 0 and bg_mask[idx - 1])
                    or (x + 1 < w and bg_mask[idx + 1])
                    or (y > 0 and bg_mask[idx - w])
                    or (y + 1 < h and bg_mask[idx + w])
                )
                if touches_bg:
                    r, g, b, a = px[x, y]
                    if is_fringe_pixel(r, g, b, a, halo_tol):
                        halo_mask[idx] = 1
                        changed = True
        if not changed:
            break
        for i in range(w * h):
            if halo_mask[i]:
                bg_mask[i] = 1

    # Aplica transparência total nos pixels de fundo e halo
    for y in range(h):
        row_off = y * w
        for x in range(w):
            if bg_mask[y * w + x]:
                px[x, y] = (0, 0, 0, 0)

    return rgba


def _despill_32x32_edges(
    img: Image.Image,
    key_colors: list[tuple[int, int, int]],
) -> Image.Image:
    """Remove eventual franja chroma-key remanescente na borda externa do sprite 32x32."""
    if len(key_colors) != 1 or not _is_chroma_saturated(key_colors[0]):
        return img

    kc = key_colors[0]
    is_magenta = kc[0] >= 180 and kc[2] >= 180 and kc[1] <= 90
    is_green = kc[1] >= 180 and kc[0] <= 90 and kc[2] <= 90
    if not (is_magenta or is_green):
        return img

    w, h = img.size
    px = img.load()
    to_clear: list[tuple[int, int]] = []
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a == 0:
                continue
            touches_transparent = any(
                not (0 <= nx < w and 0 <= ny < h) or px[nx, ny][3] == 0
                for nx, ny in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1))
            )
            if not touches_transparent:
                continue
            if is_magenta and r >= g + 35 and b >= g + 35 and min(r, b) >= 70:
                to_clear.append((x, y))
            elif is_green and g >= r + 35 and g >= b + 35 and g >= 70:
                to_clear.append((x, y))

    for x, y in to_clear:
        px[x, y] = (0, 0, 0, 0)
    return img


def resize_to_pixel_art_32x32(
    img: Image.Image,
    target_size: int = TARGET_SPRITE_SIZE,
    autocrop: bool = True,
    padding_px: int = 1,
) -> Image.Image:
    """
    Centraliza a silhueta em um canvas quadrado transparente e redimensiona
    para **32x32** com `Image.Resampling.NEAREST` (pixel art nítido).
    """
    rgba = img.convert("RGBA")

    if autocrop:
        alpha = rgba.getchannel("A")
        # Máscara binária para ignorar resquícios quase transparentes ao calcular bbox
        binary_alpha = alpha.point(lambda v: 255 if v >= 128 else 0)
        bbox = binary_alpha.getbbox()
        if bbox:
            cropped = rgba.crop(bbox)
            cw, ch = cropped.size
            usable = max(1, target_size - 2 * padding_px)
            # Calcula dimensão de canvas quadrado proporcional mantendo a margem desejada
            side = max(cw, ch)
            canvas_side = max(side, int(round(side * target_size / usable)))
            square = Image.new("RGBA", (canvas_side, canvas_side), (0, 0, 0, 0))
            offset_x = (canvas_side - cw) // 2
            # Alinha levemente para baixo (pés da criatura próximos à base isométrica)
            offset_y = canvas_side - ch - max(0, (canvas_side - ch) // 3)
            square.paste(cropped, (offset_x, offset_y), cropped)
            rgba = square

    # Redimensionamento estritamente com Image.Resampling.NEAREST
    resized = rgba.resize((target_size, target_size), Image.Resampling.NEAREST)

    # Binariza o canal alpha (0 ou 255) para garantir bordas 100% nítidas em 32x32
    px = resized.load()
    for y in range(target_size):
        for x in range(target_size):
            r, g, b, a = px[x, y]
            if a < 128:
                px[x, y] = (0, 0, 0, 0)
            else:
                px[x, y] = (r, g, b, 255)

    return resized


def postprocess_to_iso_32x32(
    raw_image_source: bytes | Path | Image.Image,
    iso_output_path: Path,
    chroma_key_color: tuple[int, int, int] | None = None,
    chroma_tolerance: int = 48,
    autocrop: bool = True,
    category: str = "mob",
) -> tuple[int, int]:
    """
    Executa o pipeline completo da Fase 2 para uma imagem:
      - Para `terrain`: redimensionamento full-bleed opaco 32x32 com `Image.Resampling.NEAREST`
        (sem chroma key e sem autocrop, preservando o tile seamless de ponta a ponta).
      - Para `mob`, `boss`, `character`, `item`:
        1. Abre com `PIL.Image`.
        2. Remove fundo via chroma key (se não for transparente nativo).
        3. Centraliza e redimensiona para 32x32 com `Image.Resampling.NEAREST`.
        4. Salva em `iso_output_path`.
    """
    if isinstance(raw_image_source, bytes):
        img = Image.open(io.BytesIO(raw_image_source)).convert("RGBA")
    elif isinstance(raw_image_source, Path):
        with Image.open(raw_image_source) as loaded:
            img = loaded.convert("RGBA")
    else:
        img = raw_image_source.convert("RGBA")

    if (category or "mob").lower() == "terrain":
        # Tile opaco edge-to-edge 32x32 sem recorte nem transparência
        final_32 = img.convert("RGB").resize(
            (TARGET_SPRITE_SIZE, TARGET_SPRITE_SIZE),
            Image.Resampling.NEAREST,
        ).convert("RGBA")
    else:
        detected_keys = (
            [chroma_key_color]
            if chroma_key_color is not None
            else ([] if has_native_transparency(img) else detect_background_key_colors(img))
        )
        no_bg = remove_background_chroma_key(
            img,
            key_color=chroma_key_color,
            tolerance=chroma_tolerance,
        )
        final_32 = resize_to_pixel_art_32x32(
            no_bg,
            target_size=TARGET_SPRITE_SIZE,
            autocrop=autocrop,
        )
        final_32 = _despill_32x32_edges(final_32, detected_keys)

    iso_output_path.parent.mkdir(parents=True, exist_ok=True)
    final_32.save(iso_output_path, format="PNG", optimize=True)
    return final_32.size


def update_mob_data_ts(
    mob_data_path: Path,
    iso_dir: Path,
    mob_ids: set[str] | None = None,
) -> int:
    """
    Atualiza `mobData.ts` trocando `spritePath` para `./assets/tibia_iso/{id}.png`
    para todos os mobs cujos sprites 32x32 existam em `iso_dir` (ou estejam em `mob_ids`).
    """
    if not mob_data_path.exists():
        raise FileNotFoundError(f"Arquivo mobData.ts não encontrado: {mob_data_path}")

    available_ids = {p.stem for p in iso_dir.glob("*.png")} if iso_dir.exists() else set()
    target_ids = available_ids if mob_ids is None else (mob_ids & available_ids)
    if not target_ids:
        return 0

    content = mob_data_path.read_text(encoding="utf-8")
    updated_count = 0

    def replacer(match: re.Match[str]) -> str:
        nonlocal updated_count
        prefix, mob_id, suffix = match.group(1), match.group(2), match.group(3)
        if mob_id in target_ids:
            updated_count += 1
            return f"{prefix}./assets/tibia_iso/{mob_id}.png{suffix}"
        return match.group(0)

    pattern = re.compile(
        r"(spritePath:\s*['\"])\./assets/(?:tibia/mobs|tibia_iso)/([a-z0-9_]+)\.png(['\"])"
    )
    new_content = pattern.sub(replacer, content)

    if new_content != content:
        mob_data_path.write_text(new_content, encoding="utf-8")

    return updated_count


def sync_all_game_registries(project_root: Path, iso_dir: Path) -> dict[str, int]:
    """
    Sincroniza automaticamente os registros do jogo com os PNGs 32x32 existentes
    em `public/assets/tibia_iso/` (sem nunca gerar 404 para assets ainda pendentes):
      - `src/renderCommon/game/data/tibiaAssetsRegistry.ts` (ISO_READY_MOBS/CHARS/ITEMS/TERRAIN)
      - `src/renderCommon/game/data/mobData.ts` (`./assets/tibia_iso/{id}.png` vs fallback `./assets/tibia/mobs/{id}.png`)
      - `src/renderCommon/game/data/itemData.ts` (`./assets/tibia_iso/items/{id}.png` vs fallback `./assets/tibia/items/{id}.png`)
    """
    iso_mobs = sorted(p.stem for p in iso_dir.glob("*.png")) if iso_dir.exists() else []
    iso_chars = (
        sorted(p.stem for p in (iso_dir / "characters").glob("*.png"))
        if (iso_dir / "characters").exists()
        else []
    )
    iso_items = (
        sorted(p.stem for p in (iso_dir / "items").glob("*.png"))
        if (iso_dir / "items").exists()
        else []
    )
    iso_terrain = (
        sorted(p.stem for p in (iso_dir / "terrain").glob("*.png"))
        if (iso_dir / "terrain").exists()
        else []
    )

    # 1. Atualiza bloco ISO_READY_* em tibiaAssetsRegistry.ts
    registry_path = (
        project_root / "src" / "renderCommon" / "game" / "data" / "tibiaAssetsRegistry.ts"
    )
    if registry_path.exists():
        def fmt_set(name: str, items: list[str]) -> str:
            if not items:
                return f"export const {name}: ReadonlySet<string> = new Set([]);"
            lines = ",\n".join(f"  '{item}'" for item in items)
            return f"export const {name}: ReadonlySet<string> = new Set([\n{lines},\n]);"

        block = (
            "/* ISO_READY_START */\n"
            + fmt_set("ISO_READY_MOBS", iso_mobs)
            + "\n"
            + fmt_set("ISO_READY_CHARS", iso_chars)
            + "\n"
            + fmt_set("ISO_READY_ITEMS", iso_items)
            + "\n"
            + fmt_set("ISO_READY_TERRAIN", iso_terrain)
            + "\n/* ISO_READY_END */"
        )
        reg_text = registry_path.read_text(encoding="utf-8")
        new_reg = re.sub(
            r"/\* ISO_READY_START \*/[\s\S]*?/\* ISO_READY_END \*/",
            block,
            reg_text,
            count=1,
        )
        if new_reg != reg_text:
            registry_path.write_text(new_reg, encoding="utf-8")

    # 2. Atualiza mobData.ts (aponta para tibia_iso se existir, senão mantém tibia/mobs)
    mob_set = set(iso_mobs)
    mob_data_path = (
        project_root / "src" / "renderCommon" / "game" / "data" / "mobData.ts"
    )
    if mob_data_path.exists():
        mob_text = mob_data_path.read_text(encoding="utf-8")
        mob_pat = re.compile(
            r"(spritePath:\s*['\"])\./assets/(?:tibia/mobs|tibia_iso)/([a-z0-9_]+)\.png(['\"])"
        )
        new_mob_text = mob_pat.sub(
            lambda m: (
                f"{m.group(1)}./assets/tibia_iso/{m.group(2)}.png{m.group(3)}"
                if m.group(2) in mob_set
                else f"{m.group(1)}./assets/tibia/mobs/{m.group(2)}.png{m.group(3)}"
            ),
            mob_text,
        )
        if new_mob_text != mob_text:
            mob_data_path.write_text(new_mob_text, encoding="utf-8")

    # 3. Atualiza itemData.ts (aponta para tibia_iso/items se existir, senão mantém tibia/items)
    item_set = set(iso_items)
    item_data_path = (
        project_root / "src" / "renderCommon" / "game" / "data" / "itemData.ts"
    )
    if item_data_path.exists():
        item_text = item_data_path.read_text(encoding="utf-8")
        item_pat = re.compile(
            r"(spritePath:\s*['\"])\./assets/(?:tibia/items|tibia_iso/items)/([a-z0-9_]+)\.png(['\"])"
        )
        new_item_text = item_pat.sub(
            lambda m: (
                f"{m.group(1)}./assets/tibia_iso/items/{m.group(2)}.png{m.group(3)}"
                if m.group(2) in item_set
                else f"{m.group(1)}./assets/tibia/items/{m.group(2)}.png{m.group(3)}"
            ),
            item_text,
        )
        if new_item_text != item_text:
            item_data_path.write_text(new_item_text, encoding="utf-8")

    return {
        "mobs": len(iso_mobs),
        "characters": len(iso_chars),
        "items": len(iso_items),
        "terrain": len(iso_terrain),
    }


# =============================================================================
# CLI E ORQUESTRAÇÃO (FASES 1 + 2)
# =============================================================================


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description=(
            "Pipeline completo (Fases 1 e 2): gera sprites isométricas via Gemini API "
            "(Image-to-Image), remove fundo com chroma key, redimensiona para 32x32 "
            "com NEAREST em public/assets/tibia_iso/{id}.png e atualiza mobData.ts."
        )
    )
    parser.add_argument(
        "--input",
        type=Path,
        default=DEFAULT_MOBS_JSON,
        help=f"Caminho para mobs_to_generate.json (padrão: {DEFAULT_MOBS_JSON})",
    )
    parser.add_argument(
        "--raw-dir",
        type=Path,
        default=DEFAULT_RAW_OUTPUT_DIR,
        help=f"Diretório das imagens brutas em alta resolução (padrão: {DEFAULT_RAW_OUTPUT_DIR})",
    )
    parser.add_argument(
        "--iso-dir",
        type=Path,
        default=DEFAULT_ISO_OUTPUT_DIR,
        help=f"Diretório final das sprites 32x32 (padrão: {DEFAULT_ISO_OUTPUT_DIR})",
    )
    parser.add_argument(
        "--mob-data",
        type=Path,
        default=DEFAULT_MOB_DATA_TS,
        help=f"Caminho para mobData.ts (padrão: {DEFAULT_MOB_DATA_TS})",
    )
    parser.add_argument(
        "--model",
        type=str,
        default=DEFAULT_MODEL,
        help=f"Modelo Gemini de geração de imagem (padrão: {DEFAULT_MODEL})",
    )
    parser.add_argument(
        "--only",
        type=str,
        default="",
        help="Lista separada por vírgula de IDs de mobs para processar (ex.: wild_wolf,giant_spider).",
    )
    parser.add_argument(
        "--limit",
        type=int,
        default=0,
        help="Limita a quantidade de mobs processados (0 = todos).",
    )
    parser.add_argument(
        "--delay",
        type=float,
        default=1.0,
        help="Intervalo em segundos entre requisições à API (padrão: 1.0s).",
    )
    parser.add_argument(
        "--skip-existing",
        action="store_true",
        help="Pula mobs cuja sprite final 32x32 já exista em --iso-dir.",
    )
    parser.add_argument(
        "--postprocess-only",
        action="store_true",
        help="Pula chamadas à API Gemini e apenas pós-processa imagens existentes em --raw-dir.",
    )
    parser.add_argument(
        "--chroma-key",
        type=str,
        default="",
        help="Cor hexadecimal fixa de chroma key (ex.: #FF00FF). Padrão: detecção automática nas bordas.",
    )
    parser.add_argument(
        "--chroma-tolerance",
        type=int,
        default=48,
        help="Tolerância de distância RGB do chroma key (padrão: 48).",
    )
    parser.add_argument(
        "--no-autocrop",
        action="store_true",
        help="Desativa recorte/centralização da silhueta antes do resize 32x32 NEAREST.",
    )
    parser.add_argument(
        "--no-crop-first-frame",
        action="store_true",
        help="Envia a imagem original inteira sem recortar o primeiro frame de spritesheets.",
    )
    parser.add_argument(
        "--update-mob-data",
        action="store_true",
        help="Atualiza os spritePath em mobData.ts para ./assets/tibia_iso/{id}.png ao final.",
    )
    parser.add_argument(
        "--sync-registry",
        action="store_true",
        help="Sincroniza tibiaAssetsRegistry.ts, mobData.ts e itemData.ts com os PNGs 32x32 existentes em public/assets/tibia_iso/ (zero 404).",
    )
    parser.add_argument(
        "--sync-only",
        action="store_true",
        help="Apenas executa a sincronização dos arquivos TypeScript com public/assets/tibia_iso/ e encerra.",
    )
    parser.add_argument(
        "--category",
        type=str,
        default="",
        help="Filtra por categoria(s) separadas por vírgula: mob,boss,character,item,terrain.",
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Valida o JSON, os caminhos de sprites e exibe os prompts sem chamar a API.",
    )
    return parser.parse_args()


def main() -> int:
    args = parse_args()

    if args.sync_only:
        stats = sync_all_game_registries(PROJECT_ROOT, args.iso_dir)
        print(
            "[INTEGRAÇÃO] Registros sincronizados (zero 404): "
            f"mobs={stats['mobs']} | characters={stats['characters']} | "
            f"items={stats['items']} | terrain={stats['terrain']}"
        )
        return 0

    try:
        mobs = load_mobs_list(args.input)
    except Exception as exc:
        print(f"[ERRO] {exc}", file=sys.stderr)
        return 1

    chroma_key_rgb: tuple[int, int, int] | None = None
    if args.chroma_key:
        try:
            chroma_key_rgb = parse_hex_color(args.chroma_key)
        except ValueError as exc:
            print(f"[ERRO] {exc}", file=sys.stderr)
            return 1

    if args.category:
        allowed_cats = {c.strip().lower() for c in args.category.split(",") if c.strip()}
        mobs = [
            m for m in mobs
            if str(m.get("category", "boss" if "boss" in str(m.get("id", "")) else "mob")).lower()
            in allowed_cats
        ]

    if args.only:
        allowed_ids = {item.strip() for item in args.only.split(",") if item.strip()}
        mobs = [m for m in mobs if m.get("id") in allowed_ids]

    if args.limit and args.limit > 0:
        mobs = mobs[: args.limit]

    if not mobs:
        print("[AVISO] Nenhum asset selecionado para processamento.")
        return 0

    print(f"[PIPELINE] Assets selecionados: {len(mobs)} (origem: {args.input})")
    print(f"[PIPELINE] Modelo Gemini: {args.model}")
    print(f"[PIPELINE] Saída bruta (alta resolução): {args.raw_dir}")
    print(f"[PIPELINE] Saída final (32x32 NEAREST):  {args.iso_dir}")

    need_api = not args.dry_run and not args.postprocess_only
    api_key = (
        os.environ.get("GOOGLE_AI_STUDIO_KEY")
        or os.environ.get("GEMINI_API_KEY")
        or GEMINI_API_KEY
    ).strip()
    if need_api and (not api_key or api_key == "YOUR_GEMINI_API_KEY"):
        print(
            "\n[ATENÇÃO] Chave da API Gemini não configurada!\n"
            "Configure a variável de ambiente antes de executar:\n"
            '  export GEMINI_API_KEY="sua_chave_aqui"\n'
            "Ou use --postprocess-only / --dry-run.",
            file=sys.stderr,
        )
        return 2

    client = genai.Client(api_key=api_key) if need_api else None
    if not args.dry_run:
        args.raw_dir.mkdir(parents=True, exist_ok=True)
        args.iso_dir.mkdir(parents=True, exist_ok=True)

    succeeded = 0
    skipped = 0
    failed = 0

    for idx, mob in enumerate(mobs, start=1):
        mob_id = str(mob.get("id", "")).strip()
        mob_name = str(mob.get("name", mob_id)).strip()
        category = str(
            mob.get("category", "boss" if "boss" in mob_id else "mob")
        ).strip().lower()
        if not mob_id:
            print(f"[{idx}/{len(mobs)}] [PULAR] Entrada sem 'id': {mob}")
            skipped += 1
            continue

        sprite_path = resolve_sprite_path(mob, PROJECT_ROOT)
        raw_subdir = args.raw_dir if category in ("mob", "boss") else (args.raw_dir / category)
        raw_output_path = raw_subdir / f"{mob_id}.png"

        if mob.get("output_sprite"):
            out_rel = Path(str(mob["output_sprite"]))
            iso_output_path = out_rel if out_rel.is_absolute() else (PROJECT_ROOT / out_rel)
        elif category in ("mob", "boss"):
            iso_output_path = args.iso_dir / f"{mob_id}.png"
        else:
            iso_output_path = args.iso_dir / category / f"{mob_id}.png"

        if args.skip_existing and iso_output_path.exists():
            print(
                f"[{idx}/{len(mobs)}] [OK - EXISTE] [{category}] {mob_id} ({mob_name}) -> {iso_output_path}"
            )
            skipped += 1
            continue

        if args.dry_run:
            try:
                ref_img, _ = prepare_reference_image(
                    sprite_path=sprite_path,
                    crop_first_frame=not args.no_crop_first_frame,
                )
            except Exception as exc:
                print(
                    f"[{idx}/{len(mobs)}] [ERRO REFERÊNCIA] {mob_id}: {exc}",
                    file=sys.stderr,
                )
                failed += 1
                continue

            print(
                f"[{idx}/{len(mobs)}] [DRY-RUN] [{category}] {mob_id} | {mob_name}\n"
                f"    Referência: {sprite_path} ({ref_img.size[0]}x{ref_img.size[1]} PNG)\n"
                f"    Bruto:      {raw_output_path}\n"
                f"    Final 32px: {iso_output_path}"
            )
            succeeded += 1
            continue

        # --- Etapa 1: Obter imagem em alta resolução (Gemini API ou disco) ---
        raw_bytes: bytes | None = None
        if args.postprocess_only:
            if not raw_output_path.exists():
                print(
                    f"[{idx}/{len(mobs)}] [PULAR] Bruto inexistente em {raw_output_path}",
                    file=sys.stderr,
                )
                skipped += 1
                continue
        else:
            try:
                _, ref_bytes = prepare_reference_image(
                    sprite_path=sprite_path,
                    crop_first_frame=not args.no_crop_first_frame,
                )
            except Exception as exc:
                print(
                    f"[{idx}/{len(mobs)}] [ERRO REFERÊNCIA] {mob_id} ({mob_name}): {exc}",
                    file=sys.stderr,
                )
                failed += 1
                continue

            print(
                f"[{idx}/{len(mobs)}] Gerando [{category}] '{mob_id}' ({mob_name}) via Gemini..."
            )
            try:
                assert client is not None
                raw_bytes = generate_isometric_sprite(
                    client=client,
                    model_name=args.model,
                    mob_name=mob_name,
                    reference_png_bytes=ref_bytes,
                    category=category,
                )
                raw_output_path.parent.mkdir(parents=True, exist_ok=True)
                with Image.open(io.BytesIO(raw_bytes)) as generated_img:
                    rgba_gen = generated_img.convert("RGBA")
                    rgba_gen.save(raw_output_path, format="PNG")
                    gen_w, gen_h = rgba_gen.size
                print(f"    [1/2] Bruto salvo em {raw_output_path} ({gen_w}x{gen_h})")
            except Exception as exc:
                print(f"    [ERRO GEMINI] Falha em {mob_id}: {exc}", file=sys.stderr)
                failed += 1
                continue

        # --- Etapa 2: Pós-processamento (Chroma Key + Resize 32x32 NEAREST) ---
        try:
            source: bytes | Path = raw_bytes if raw_bytes is not None else raw_output_path
            final_w, final_h = postprocess_to_iso_32x32(
                raw_image_source=source,
                iso_output_path=iso_output_path,
                chroma_key_color=chroma_key_rgb,
                chroma_tolerance=args.chroma_tolerance,
                autocrop=not args.no_autocrop,
                category=category,
            )
            print(
                f"    [2/2] Sprite 32x32 salva em {iso_output_path} ({final_w}x{final_h})"
            )
            succeeded += 1
        except Exception as exc:
            print(
                f"    [ERRO PÓS-PROCESSAMENTO] Falha em {mob_id}: {exc}",
                file=sys.stderr,
            )
            failed += 1

        if need_api and idx < len(mobs) and args.delay > 0:
            time.sleep(args.delay)

    if args.sync_registry and not args.dry_run:
        stats = sync_all_game_registries(PROJECT_ROOT, args.iso_dir)
        print(
            "[INTEGRAÇÃO] Registros sincronizados (zero 404): "
            f"mobs={stats['mobs']} | characters={stats['characters']} | "
            f"items={stats['items']} | terrain={stats['terrain']}"
        )
    elif args.update_mob_data and not args.dry_run:
        updated = update_mob_data_ts(
            mob_data_path=args.mob_data,
            iso_dir=args.iso_dir,
        )
        print(
            f"[INTEGRAÇÃO] {args.mob_data.name} atualizado: {updated} caminhos -> ./assets/tibia_iso/{{id}}.png"
        )

    print(
        f"\n[PIPELINE CONCLUÍDO] Sucesso: {succeeded} | Pulados: {skipped} | Falhas: {failed}"
    )
    return 0 if failed == 0 else 1


if __name__ == "__main__":
    raise SystemExit(main())
