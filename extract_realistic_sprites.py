"""Extract transparent enemy sprites from the generated Canva sheet.

Requires Pillow. The source sheet is kept in art/ for repeatable edits.
"""
from pathlib import Path
from PIL import Image, ImageChops, ImageFilter

ART = Path(__file__).resolve().parent / "art"


def extract_sheet(source, names, columns=3, rows=2, turn_ships=()):
    with Image.open(source) as src:
        sheet = src.convert("RGB")
    sheet.thumbnail((3000, 3000), Image.Resampling.LANCZOS)
    w, h = sheet.size
    for index, name in enumerate(names):
        col, row = index % columns, index // columns
        cell = sheet.crop((round(col*w/columns), round(row*h/rows),
                           round((col+1)*w/columns), round((row+1)*h/rows)))
        r, g, b = cell.split()
        # The bright green backing has a high green excess. Preserve blue
        # lights and neutral metallic surfaces while removing the backing.
        rb = ImageChops.lighter(r, b)
        excess = ImageChops.subtract(g, rb)
        alpha = excess.point(lambda v: 255 if v <= 23 else 0 if v >= 65
                             else round(255*(65-v)/42))
        if min(cell.size) > 150:
            alpha = alpha.filter(ImageFilter.MedianFilter(3))
        # Suppress green spill on partially keyed edges.
        clean_g = ImageChops.darker(g, rb.point(lambda v: min(255, v+12)))
        clean_g = Image.composite(clean_g, g, alpha.point(lambda v: 255 if v < 250 else 0))
        sprite = Image.merge("RGBA", (r, clean_g, b, alpha))
        bounds = alpha.getbbox()
        if not bounds:
            raise ValueError("No foreground found in " + name)
        sprite = sprite.crop(bounds)
        if name in turn_ships:
            sprite = sprite.transpose(Image.Transpose.ROTATE_180)
        scale = 464 / max(sprite.size)
        sprite = sprite.resize((round(sprite.width*scale), round(sprite.height*scale)),
                               Image.Resampling.LANCZOS)
        frame = Image.new("RGBA", (512, 512))
        frame.alpha_composite(sprite, ((512-sprite.width)//2, (512-sprite.height)//2))
        frame.save(ART / (name + ".png"), optimize=True)


if __name__ == "__main__":
    extract_sheet(ART / "realistic-enemies-source.jpg",
                  ["mothership", "zigzag", "zigzag-2", "asteroid", "asteroid-2", "asteroid-3"],
                  turn_ships={"mothership", "zigzag", "zigzag-2"})
    extract_sheet(ART / "generated-enemy-preview.png",
                  ["basic", "shooter", "tank", "scout-alt", "shooter-alt", "tank-alt"],
                  turn_ships={"basic", "shooter", "tank", "scout-alt", "shooter-alt", "tank-alt"})
