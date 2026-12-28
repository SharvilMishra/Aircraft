"""Generate the original Void Striker enemy illustrations as standalone SVGs."""
from pathlib import Path

ART = Path(__file__).resolve().parent / "art"
ART.mkdir(exist_ok=True)

designs = {
    "basic": ("#ff526e", "#55172f", """
      <path d="M50 93 12 21 35 32 50 12 65 32 88 21Z"/>
      <path class="plate" d="m17 29 23 17 10 39-23-34z m66 0-23 17-10 39 23-34z"/>
      <path class="core" d="m50 22 9 27-9 29-9-29z"/>
      <path class="light" d="M22 35l13 10m43-10L65 45"/>
    """),
    "zigzag": ("#e846ff", "#481763", """
      <path d="M50 6 63 33 95 48 65 60 50 94 35 60 5 48 37 33Z"/>
      <path class="plate" d="m10 48 29-8 11 10-12 8z m80 0-29-8-11 10 12 8z"/>
      <path class="core" d="m50 19 10 28-10 32-10-32z"/>
      <path class="light" d="m24 48 14 1m48-1-14 1"/>
    """),
    "asteroid": ("#aa9279", "#423d41", """
      <path d="M45 5 70 12 89 30 96 54 79 79 54 95 29 87 9 68 5 40 22 17Z"/>
      <path class="plate" d="m14 36 18-15 16 5-8 18-20 5z m40 27 20-12 15 7-15 20-18 6z"/>
      <g fill="#51474a" stroke="#c1a58a"><ellipse cx="34" cy="36" rx="10" ry="7"/><ellipse cx="66" cy="67" rx="12" ry="8"/><ellipse cx="66" cy="28" rx="6" ry="4"/></g>
      <path class="light" d="m15 57 21 8 10-5 8 11m-4-44 5 12 12 5"/>
    """),
    "shooter": ("#ff7849", "#67233b", """
      <path d="M50 8 76 23 90 72 69 62 50 88 31 62 10 72 24 23Z"/>
      <path class="plate" d="m25 29 13 8-5 27-17 5z m50 0-13 8 5 27 17 5z"/>
      <path class="core" d="m50 18 12 21-12 32-12-32z"/>
      <path class="light" d="M24 42v17m52-17v17"/>
    """),
    "tank": ("#ff3857", "#61152e", """
      <path d="M20 13H80L94 28V70L77 86H23L6 70V28Z"/>
      <path class="plate" d="M13 28h19v44H13zm55 0h19v44H68zM36 17h28v13H36z"/>
      <path class="core" d="m38 35 12-7 12 7v31L50 78 38 66z"/>
      <path class="light" d="M18 36h9m-9 10h9m-9 10h9m46-20h9m-9 10h9m-9 10h9"/>
    """),
    "mothership": ("#e83b79", "#4b163a", """
      <path d="m50 5 16 25 15-13 3 25 13-6-4 34-20-4-23 25-23-25-20 4-4-34 13 6 3-25 15 13z"/>
      <path class="plate" d="m8 46 27-7 15 20-21 5z m84 0-27-7-15 20 21 5z"/>
      <path class="core" d="m50 12 11 25-11 41-11-41z"/>
      <path class="light" d="M15 51l18-5m52 5-18-5M50 23v25"/>
    """),
}

for name, (color, dark, shapes) in designs.items():
    svg = f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
    <defs>
      <linearGradient id="body" x2=".8" y2="1"><stop stop-color="#fff0e8"/>
      <stop offset=".24" stop-color="{color}"/><stop offset="1" stop-color="{dark}"/></linearGradient>
      <linearGradient id="glass" x2=".7" y2="1"><stop stop-color="#fff5e8"/>
      <stop offset=".45" stop-color="{color}"/><stop offset="1" stop-color="{dark}"/></linearGradient>
    </defs>
    <style>path{{fill:url(#body);stroke:{dark};stroke-width:2;stroke-linejoin:round}}
    .plate{{fill:{dark};stroke:{color};stroke-width:1.5}}
    .core{{fill:url(#glass);stroke:#ffe6e2;stroke-width:1.5}}
    .light{{fill:none;stroke:#ffe7d5;stroke-width:2;stroke-linecap:round}}</style>
    {shapes}</svg>"""
    (ART / f"{name}.svg").write_text(svg, encoding="utf-8")
