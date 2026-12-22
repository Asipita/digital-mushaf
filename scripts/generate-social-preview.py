"""Export the editable social SVG as an opaque, 8-bit 1200 x 630 PNG.

Requires Python 3 and ImageMagick. Explicit font files and drawing primitives
avoid platform SVG delegates silently omitting text or changing logo strokes.
Override SOCIAL_SERIF_FONT / SOCIAL_SANS_FONT to use equivalent fonts elsewhere.
"""
from pathlib import Path
import os
import subprocess
import xml.etree.ElementTree as ET

public = Path(__file__).resolve().parents[1] / 'public'
root = ET.parse(public / 'og-image.svg').getroot()
fonts = {
    'Georgia': os.environ.get('SOCIAL_SERIF_FONT', '/System/Library/Fonts/Supplemental/Georgia.ttf'),
    'Arial': os.environ.get('SOCIAL_SANS_FONT', '/System/Library/Fonts/Supplemental/Arial.ttf'),
}

def quote(value):
    return "'" + str(value).replace('\\', '\\\\').replace("'", "\\'") + "'"

commands = []
for element in root:
    tag = element.tag.split('}')[-1]
    x, y = float(element.get('x', 0)), float(element.get('y', 0))
    commands.append(f"fill {quote(element.get('fill', 'black'))} stroke {quote(element.get('stroke', 'none'))} stroke-width {element.get('stroke-width', '1')}")
    if tag == 'rect':
        width, height = float(element.get('width')), float(element.get('height'))
        commands.append(f'rectangle {x:g},{y:g} {x + width:g},{y + height:g}')
    elif tag == 'image':
        source = public / element.get('href')
        commands.append(f"image over {x:g},{y:g} {element.get('width')},{element.get('height')} {quote(source)}")
    elif tag == 'text':
        font = Path(fonts[element.get('font-family')])
        if not font.is_file():
            raise FileNotFoundError(f'Missing font: {font}; set SOCIAL_SERIF_FONT / SOCIAL_SANS_FONT')
        commands.append(f"font {quote(font)} font-size {element.get('font-size')} text-anchor {element.get('text-anchor', 'start')} text {x:g},{y:g} {quote(element.text)}")
    else:
        raise ValueError(f'Unsupported social preview primitive: {tag}')

subprocess.run([
    'magick', '-size', f"{root.get('width')}x{root.get('height')}", 'xc:white',
    '-draw', ' '.join(commands), '-colorspace', 'sRGB', '-depth', '8', '-strip',
    f'PNG24:{public / "og-image.png"}',
], check=True)
