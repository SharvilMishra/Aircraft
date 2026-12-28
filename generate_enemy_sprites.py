"""Render the older illustrated enemy sprites to art/legacy-generated.

The realistic sprites used by the game are extracted by extract_realistic_sprites.py.
"""
from pathlib import Path
import math
import random
from PIL import Image, ImageDraw, ImageFilter, ImageOps

OUT = Path(__file__).resolve().parent / "art" / "legacy-generated"
OUT.mkdir(parents=True, exist_ok=True)
N = 768
S = N / 100


def rgba(hexcolor, alpha=255):
    h = hexcolor.lstrip("#")
    return tuple(int(h[i:i+2], 16) for i in (0, 2, 4)) + (alpha,)


def points(coords):
    return [(round(x*S), round(y*S)) for x, y in coords]


class Painter:
    def __init__(self):
        self.im = Image.new("RGBA", (N, N))
        self.gradient = ImageOps.mirror(Image.linear_gradient("L").rotate(24))

    def poly(self, coords, color, edge=None, width=0.4):
        mask = Image.new("L", (N, N))
        ImageDraw.Draw(mask).polygon(points(coords), fill=255)
        box = mask.getbbox()
        if not box:
            return
        base = rgba(color)[:3]
        dark = tuple(int(v*.48) for v in base)
        light = tuple(min(255, int(v*.78+56)) for v in base)
        gradient = self.gradient.resize((box[2]-box[0], box[3]-box[1]))
        shade = ImageOps.colorize(gradient, light, dark, mid=base).convert("RGBA")
        self.im.paste(shade, box[:2], mask.crop(box))
        if edge:
            ImageDraw.Draw(self.im).line(points(coords + [coords[0]]), fill=rgba(edge),
                   width=max(1, round(width*S)), joint="curve")

    def line(self, coords, color, width=0.45):
        ImageDraw.Draw(self.im).line(points(coords), fill=rgba(color),
                                    width=max(1, round(width*S)), joint="curve")

    def oval(self, x, y, rx, ry, color):
        ImageDraw.Draw(self.im).ellipse((int((x-rx)*S), int((y-ry)*S),
                                        int((x+rx)*S), int((y+ry)*S)), fill=rgba(color))

    def glow(self, coords, color, width=1.5):
        layer = Image.new("RGBA", (N, N))
        ImageDraw.Draw(layer).line(points(coords), fill=rgba(color, 180),
                                   width=max(1, int(width*S*2)))
        self.im = Image.alpha_composite(self.im, layer.filter(ImageFilter.GaussianBlur(3*S)))
        self.line(coords, color, width)
        self.line(coords, "#fff1e2", width*.28)

    def panel(self, coords, base, hi, shade):
        self.poly(coords, base, "#101727", .85)
        self.line(coords[:3], hi, .65)
        self.line(coords[-3:], shade, .8)

    def finish(self, name):
        self.im.resize((512, 512), Image.Resampling.LANCZOS).save(OUT / (name + ".png"))


def mirror(coords):
    return [(100-x, y) for x, y in coords]


def pair(p, coords, base, hi, shade):
    p.panel(coords, base, hi, shade)
    p.panel(mirror(coords), base, hi, shade)


def paired_line(p, coords, color, width=.5, glow=False):
    for shape in (coords, mirror(coords)):
        (p.glow if glow else p.line)(shape, color, width)


def bolts(p, coords, color="#a4bbc8"):
    for x, y in coords + mirror(coords):
        p.oval(x, y, .65, .65, "#111827")
        p.oval(x-.15, y-.2, .35, .35, color)


def mothership():
    p = Painter()
    p.poly([(50,4),(61,20),(69,17),(75,28),(91,23),(96,36),(98,59),
            (87,67),(77,64),(68,79),(57,75),(50,92),(43,75),(32,79),
            (23,64),(13,67),(2,59),(4,36),(9,23),(25,28),(31,17),(39,20)],
           "#20223c", "#70849f", 1)
    pair(p, [(5,39),(11,27),(27,32),(39,24),(43,44),(29,57),(8,55)],
         "#67516d","#d7a8b9","#252239")
    pair(p, [(8,46),(26,43),(37,35),(35,49),(25,57),(8,55)],
         "#383a57","#ad889c","#171b32")
    pair(p, [(12,57),(28,59),(39,50),(40,65),(30,74),(24,62)],
         "#4c3853","#b57592","#201a34")
    for y in (34,40,46):
        paired_line(p, [(10,y+3),(22,y),(28,y+1)], "#17192d", 1.4)
        paired_line(p, [(11,y+2),(21,y)], "#ad8598", .45)
    for x in (14,21,28):
        pair(p, [(x,51),(x+4,50),(x+4,56),(x,57)],
             "#292540","#a68b9f","#11182d")
        paired_line(p, [(x+1,53),(x+3,53)], "#ff397f", .85, True)
    pair(p, [(34,24),(40,20),(46,32),(43,48),(36,53),(30,42)],
         "#80536b","#e1a0ac","#34243e")
    p.panel([(50,6),(59,25),(63,45),(59,63),(50,84),(41,63),(37,45),(41,25)],
            "#70526b","#edb8c4","#2a213c")
    p.panel([(50,13),(56,31),(54,48),(50,57),(46,48),(44,31)],
            "#d83372","#ffd1de","#592345")
    p.glow([(50,21),(52,33),(50,47)], "#ff64a5", 1.3)
    for y in (53,59,65,71):
        p.line([(44,y),(50,y+2),(56,y)], "#24243a", 1.2)
        p.line([(45,y-1),(50,y),(55,y-1)], "#a88799", .45)
    paired_line(p, [(7,60),(19,63),(26,61)], "#ff428e", 1.2, True)
    bolts(p, [(9,42),(25,36),(33,47),(38,29),(31,68)])
    p.finish("mothership")


def zigzag():
    p = Painter()
    p.poly([(50,3),(62,24),(76,20),(70,40),(96,52),(77,58),(83,77),
            (63,69),(50,96),(38,69),(17,77),(23,58),(4,52),(30,40),
            (24,20),(38,24)], "#25204b", "#b99ee6", 1)
    pair(p, [(49,11),(39,32),(27,26),(36,44),(15,52),(38,54),(46,45)],
         "#6846a2","#cbb5ff","#30204e")
    pair(p, [(39,48),(9,53),(30,60),(22,71),(41,63),(49,51)],
         "#463775","#b899ef","#201a43")
    pair(p, [(40,55),(29,67),(42,63),(48,83),(49,58)],
         "#69499d","#d7acff","#322054")
    paired_line(p, [(31,31),(39,40),(33,48),(19,52)], "#dd61ff", 1.3, True)
    paired_line(p, [(28,67),(39,60),(43,61)], "#b777ff", 1, True)
    p.panel([(50,13),(58,35),(56,61),(50,87),(44,61),(42,35)],
            "#493c84","#e1baff","#23183f")
    p.poly([(50,22),(55,38),(50,53),(45,38)], "#b44fee", "#f4d4ff")
    p.glow([(50,26),(51,38),(50,47)], "#e77bff", 1.1)
    p.line([(47,58),(50,70),(53,58)], "#bda3f5", .8)
    bolts(p, [(36,46),(31,56),(42,61)])
    p.finish("zigzag")


def zigzag_interceptor():
    p = Painter()
    p.poly([(50,5),(64,25),(60,39),(91,24),(80,46),(96,56),(72,62),
            (78,81),(59,69),(50,95),(41,69),(22,81),(28,62),(4,56),
            (20,46),(9,24),(40,39),(36,25)], "#263263", "#a4a5ff", 1)
    pair(p, [(47,19),(39,42),(14,29),(26,48),(42,55),(48,43)],
         "#435a9d","#b9caff","#20254d")
    pair(p, [(42,51),(10,56),(31,59),(27,73),(43,64),(49,55)],
         "#373c80","#a6a3f4","#1d204a")
    paired_line(p, [(18,34),(30,46),(38,46),(31,54),(16,56)], "#779eff", 1.2, True)
    p.panel([(50,10),(59,34),(56,56),(50,84),(44,56),(41,34)],
            "#45569b","#c7d5ff","#232851")
    p.poly([(50,20),(55,36),(50,52),(45,36)], "#708cff", "#dfeaff")
    p.glow([(50,25),(50,43)], "#87bcff", 1.1)
    bolts(p, [(30,48),(37,59),(42,38)])
    p.finish("zigzag-2")


def fighter(kind):
    p = Painter()
    if kind == "basic":
        base, hi, dark, glow = "#903b56", "#f4a3ad", "#392339", "#ff4d68"
        outline = [(50,96),(32,67),(9,22),(31,31),(50,12),(69,31),(91,22),(68,67)]
        wings = [(48,32),(33,38),(12,26),(27,57),(43,73),(49,51)]
    elif kind == "shooter":
        base, hi, dark, glow = "#9a4c36", "#ffc29a", "#39263b", "#ff7840"
        outline = [(50,5),(72,19),(91,65),(78,79),(64,66),(50,91),(36,66),(22,79),(9,65),(28,19)]
        wings = [(46,24),(30,22),(13,62),(23,72),(37,55),(48,48)]
    else:
        base, hi, dark, glow = "#89364d", "#f8a0a6", "#322337", "#ff3755"
        outline = [(18,10),(82,10),(96,25),(96,72),(80,88),(20,88),(4,72),(4,25)]
        wings = [(8,27),(17,15),(32,17),(36,74),(24,83),(8,71)]
    p.poly(outline, dark, hi, 1)
    pair(p, wings, base, hi, dark)
    for y in (36,44,52):
        paired_line(p, [(26,y),(33,y+3),(39,y+4)], dark, 1.3)
        paired_line(p, [(26,y-1),(33,y+2)], hi, .45)
    p.panel([(50,12),(61,32),(60,60),(50,86),(40,60),(39,32)], base, hi, dark)
    p.poly([(50,22),(56,36),(53,52),(50,58),(47,52),(44,36)], glow, hi)
    p.glow([(50,28),(51,39),(50,49)], glow, 1)
    paired_line(p, [(18,60),(26,65),(33,60)], glow, 1.2, True)
    bolts(p, [(18,53),(30,30),(37,58)])
    p.finish(kind)


def asteroid(seed=713, name="asteroid", tint=(161,135,116)):
    rng = random.Random(seed)
    # An irregular projected rock with directional lighting and crater depressions.
    harmonics = [(k, rng.uniform(.008,.035), rng.uniform(0, 6.28)) for k in range(3, 17)]
    craters = [(rng.uniform(-.76,.76), rng.uniform(-.76,.76), rng.uniform(.045,.22))
               for _ in range(34)]
    size = 512
    im = Image.new("RGBA", (size,size))
    pix = im.load()
    for j in range(size):
        y = (j-size/2)/(size*.44)
        for i in range(size):
            x = (i-size/2)/(size*.44)
            a = math.atan2(y,x)
            edge = 1 + sum(v*math.sin(k*a+ph) for k,v,ph in harmonics)
            r = math.hypot(x,y)/edge
            if r >= 1:
                continue
            z = math.sqrt(max(0,1-r*r))
            light = max(0, -.45*x-.58*y+.64*z)
            grain = (rng.random()-.5)*.19
            strata = .055*math.sin(37*x+9*math.sin(12*y)) + .045*math.sin(61*y+13*x)
            crater = 0
            for cx, cy, rad in craters:
                d = math.hypot(x-cx, y-cy)/rad
                if d < 1.3:
                    crater += (-.21*(1-d) if d<.82 else
                               .15*math.exp(-((d-1)/.16)**2)*(1 if y<cy else -.5))
            v = max(.08, min(1.2, .22+light*.85+grain+strata+crater))
            pix[i,j] = tuple(min(255,int(tint[k]*v+(12,13,20)[k]))
                             for k in range(3)) + (255,)
    im.save(OUT / (name + ".png"))


def gallery():
    names = ["mothership", "zigzag", "zigzag-2", "asteroid", "asteroid-2",
             "asteroid-3", "basic", "shooter", "tank"]
    sheet = Image.new("RGB", (900, 900), "#0b132a")
    draw = ImageDraw.Draw(sheet)
    for i, name in enumerate(names):
        x, y = (i % 3)*300, (i // 3)*300
        sprite = Image.open(OUT / (name + ".png")).resize((250, 250), Image.Resampling.LANCZOS)
        sheet.paste(sprite, (x+25, y+8), sprite)
        draw.text((x+25, y+272), name.upper(), fill="white")
    sheet.save(OUT / "enemy-gallery.png")


if __name__ == "__main__":
    mothership()
    zigzag()
    zigzag_interceptor()
    for name in ("basic", "shooter", "tank"):
        fighter(name)
    asteroid()
    asteroid(319, "asteroid-2", (129,148,164))
    asteroid(941, "asteroid-3", (174,119,94))
    gallery()
