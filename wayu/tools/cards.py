# The small pictures of the 쉼 유형 lists: whoever sits in the painting of each link picture (public/og/t<n>.jpg), without its words.
# Run after tools/og-render.cjs: python3 wayu/tools/cards.py
from pathlib import Path
from PIL import Image
pub = Path(__file__).resolve().parent.parent / 'public'
for i in range(12):
    Image.open(pub / f'og/t{i}.jpg').convert('RGB').crop((712, 140, 1126, 399)).resize((530, 332), Image.LANCZOS).save(pub / f'home/t{i}.jpg', quality=82, optimize=True)
