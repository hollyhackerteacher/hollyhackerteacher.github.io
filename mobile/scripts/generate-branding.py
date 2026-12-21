"""Generate simple Apothecary Quest native icons from editable shapes."""
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
GREEN = '#162823'
GOLD = '#efc977'
CREAM = '#fff9e8'
LIQUID = '#3f9d77'
SIZE = 2048

mark = Image.new('RGBA', (SIZE, SIZE), (0, 0, 0, 0))
d = ImageDraw.Draw(mark)
# Bottle cap, neck, and rounded potion flask.
d.rounded_rectangle((864, 380, 1184, 585), radius=66, fill=GOLD)
d.rounded_rectangle((914, 530, 1134, 930), radius=34, fill=CREAM)
d.rounded_rectangle((576, 810, 1472, 1638), radius=225, fill=CREAM, outline=GOLD, width=34)
d.rounded_rectangle((646, 1055, 1402, 1555), radius=145, fill=LIQUID)
d.ellipse((710, 989, 850, 1129), fill=LIQUID)
d.ellipse((970, 966, 1084, 1080), fill=LIQUID)
d.ellipse((1230, 1012, 1340, 1122), fill=LIQUID)
# Leaf and stem inside the flask.
d.line((1024, 1450, 1024, 1170), fill=CREAM, width=33)
d.ellipse((814, 1182, 1026, 1304), fill=GOLD)
d.ellipse((1022, 1120, 1234, 1242), fill=GOLD)
d.ellipse((722, 1150, 807, 1235), fill=CREAM)
d.ellipse((1225, 1340, 1290, 1405), fill=CREAM)

background = Image.new('RGBA', (SIZE, SIZE), GREEN)
b = ImageDraw.Draw(background)
b.rounded_rectangle((100, 100, 1948, 1948), radius=390, outline=GOLD, width=35)
background.alpha_composite(mark)
icon = background.convert('RGB').resize((1024, 1024), Image.Resampling.LANCZOS)
branding = ROOT / 'branding'
branding.mkdir(exist_ok=True)
icon.save(branding / 'app-icon.png', optimize=True)
mark.save(branding / 'app-mark.png', optimize=True)

ios = ROOT / 'ios/App/App/Assets.xcassets'
icon.save(ios / 'AppIcon.appiconset/AppIcon-512@2x.png', optimize=True)

android = ROOT / 'android/app/src/main/res'
for name, size in [('mdpi', 48), ('hdpi', 72), ('xhdpi', 96), ('xxhdpi', 144), ('xxxhdpi', 192)]:
    folder = android / f'mipmap-{name}'
    icon.resize((size, size), Image.Resampling.LANCZOS).save(folder / 'ic_launcher.png')
    icon.resize((size, size), Image.Resampling.LANCZOS).save(folder / 'ic_launcher_round.png')
    mark.resize((size * 9 // 4, size * 9 // 4), Image.Resampling.LANCZOS).save(folder / 'ic_launcher_foreground.png')
(android / 'values/ic_launcher_background.xml').write_text(
    '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n'
    f'    <color name="ic_launcher_background">{GREEN}</color>\n</resources>\n', encoding='utf-8')

splash = Image.new('RGB', (2732, 2732), GREEN)
splash_mark = mark.resize((1100, 1100), Image.Resampling.LANCZOS)
splash.paste(splash_mark, ((2732 - 1100) // 2, (2732 - 1100) // 2), splash_mark)
for name in ['splash-2732x2732.png', 'splash-2732x2732-1.png', 'splash-2732x2732-2.png']:
    splash.save(ios / 'Splash.imageset' / name, optimize=True)
for path in android.glob('drawable*/splash.png'):
    with Image.open(path) as prior:
        resized = splash.resize(prior.size, Image.Resampling.LANCZOS)
    resized.save(path, optimize=True)
print('Native icons and splash images generated.')
