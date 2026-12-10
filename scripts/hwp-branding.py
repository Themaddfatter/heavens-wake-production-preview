"""Build browser and home-screen icons from the approved Production logo with its lettering."""
from PIL import Image, ImageChops, ImageStat
from pathlib import Path
from io import BytesIO

root = Path(__file__).resolve().parent.parent
art = Image.open(root / 'hw-sign-in-logo-v1.webp').convert('RGBA')
bounds = art.getbbox()
if not bounds:
    raise ValueError('Empty HWP logo')
art = art.crop(bounds)
for name, size, fraction in [
    ('hwp-favicon-48-white.png', 48, .94),
    ('hwp-touch-180-white.png', 180, .90),
    ('hwp-icon-192-white.png', 192, .90),
    ('hwp-icon-512-white.png', 512, .90),
    ('hwp-maskable-512-white.png', 512, .64),
]:
    logo = art.copy()
    edge = round(size * fraction)
    logo.thumbnail((edge, edge), Image.Resampling.LANCZOS)
    canvas = Image.new('RGB', (size, size), '#ffffff')
    canvas.paste(logo, ((size - logo.width)//2, (size - logo.height)//2), logo)
    # Optimize the PNG without changing dimensions or its opaque white background.
    buffer = BytesIO()
    canvas.save(buffer, format='PNG', optimize=True)
    data = buffer.getvalue()
    decoded = Image.open(BytesIO(data))
    assert decoded.size == (size, size) and decoded.mode == 'RGB'
    assert decoded.getpixel((0,0)) == (255,255,255)
    path = root / name
    if path.exists():
        existing = Image.open(path)
        assert existing.size == (size, size) and existing.mode == 'RGB'
        assert existing.getpixel((0,0)) == (255,255,255)
        # Allow minor channel rounding differences between Pillow/libwebp builds.
        difference = ImageChops.difference(existing, decoded)
        assert max(ImageStat.Stat(difference).mean) < 1.5, 'Icon differs from official logo: ' + name
        if 'maskable' in name:
            assert all((x+.5-size/2)**2+(y+.5-size/2)**2 < (.4*size)**2
                       for y in range(size) for x in range(size)
                       if existing.getpixel((x,y)) != (255,255,255)), 'Logo exceeds the maskable safe circle'
    else:
        path.write_bytes(data)
    print('Validated ' + name, flush=True)

# Browser tabs use the same artwork without the home-screen background.
logo = art.copy()
logo.thumbnail((45,45), Image.Resampling.LANCZOS)
favicon = Image.new('RGBA',(48,48),(0,0,0,0))
favicon.alpha_composite(logo,((48-logo.width)//2,(48-logo.height)//2))
path = root / 'hwp-favicon-48.png'
if path.exists():
    existing = Image.open(path)
    assert existing.size == (48,48) and existing.mode == 'RGBA'
    assert existing.getpixel((0,0))[3] == 0
    assert existing.getchannel('A').getextrema() == (0,255)
    assert max(ImageStat.Stat(ImageChops.difference(existing.getchannel('A'),favicon.getchannel('A'))).mean) < 1.5
else:
    favicon.save(path,optimize=True)
print('Validated transparent hwp-favicon-48.png',flush=True)
