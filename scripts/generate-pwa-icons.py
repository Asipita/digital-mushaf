"""Rasterize the existing favicon's rect/path artwork for PWA installation.

Requires Python 3 and ImageMagick. No runtime application dependency.
"""
from pathlib import Path
import re
import subprocess
import xml.etree.ElementTree as ET

public = Path(__file__).resolve().parents[1] / 'public'
root = ET.parse(public / 'favicon.svg').getroot()
if root.get('viewBox') != '0 0 64 64':
    raise ValueError('Update icon conversion for the changed favicon viewBox')

scale = 8
number = re.compile(r'[-+]?(?:\d*\.)?\d+(?:[eE][-+]?\d+)?')
commands = []
for element in root:
    tag = element.tag.split('}')[-1]
    commands.append(
        f"fill '{element.get('fill', 'black')}' "
        f"stroke '{element.get('stroke', 'none')}' "
        f"stroke-width {float(element.get('stroke-width', '1')) * scale:g} "
        f"stroke-linecap {element.get('stroke-linecap', 'butt')} "
        f"stroke-linejoin {element.get('stroke-linejoin', 'miter')}"
    )
    if tag == 'rect':
        x = float(element.get('x', '0')) * scale
        y = float(element.get('y', '0')) * scale
        width = float(element.get('width')) * scale
        height = float(element.get('height')) * scale
        rx = float(element.get('rx', '0')) * scale
        ry = float(element.get('ry', element.get('rx', '0'))) * scale
        commands.append(f'roundrectangle {x:g},{y:g} {x + width:g},{y + height:g} {rx:g},{ry:g}')
    elif tag == 'path':
        data = element.get('d')
        if re.search(r'[Aa]', data):
            raise ValueError('Arc flags require a different coordinate conversion')
        data = number.sub(lambda match: f'{float(match.group()) * scale:g}', data)
        commands.append(f"path '{data}'")
    else:
        raise ValueError(f'Unsupported favicon primitive: {tag}')

icons = public / 'icons'
icons.mkdir(exist_ok=True)
base = icons / 'icon-512.png'
subprocess.run(['magick', '-size', '512x512', 'xc:none', '-draw', ' '.join(commands), f'PNG32:{base}'], check=True)
for size, target in [(192, icons / 'icon-192.png'), (180, public / 'apple-touch-icon.png')]:
    subprocess.run(['magick', str(base), '-resize', f'{size}x{size}', f'PNG32:{target}'], check=True)
subprocess.run(['magick', str(base), '-background', '#1f6f5b', '-alpha', 'remove', '-alpha', 'off', f'PNG24:{icons / "icon-maskable-512.png"}'], check=True)
