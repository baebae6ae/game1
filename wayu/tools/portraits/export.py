"""Finished portraits -> public/portrait/<type>.webp, as the site shows them.
   python export.py <folder who.py drew into> [types...]"""
import os, sys
import numpy as np
from PIL import Image

src = sys.argv[1]; out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../public/portrait'); os.makedirs(out, exist_ok=True)
for n in map(int, sys.argv[2:] or range(13)):
    im = Image.open(f'{src}/{n}-ink.png').resize((800, 960), Image.LANCZOS)
    if n == 12:   # nobody yet: a shape in pale ink, paler towards the ground
        a = np.asarray(im, 'f4'); lum = (a[..., :3] @ np.array([.3, .59, .11], 'f4')) / 255; y = np.linspace(0, 1, 960)[:, None]; o = np.zeros_like(a)
        o[..., :3] = (58, 54, 64); o[..., 3] = a[..., 3] * (.20 + .14 * (1 - lum)) * np.clip((1.02 - y) * 3.2, 0, 1); im = Image.fromarray(o.astype('u1'), 'RGBA').resize((400, 480), Image.LANCZOS)
    im.save(f'{out}/{n}.webp', quality=72 if n == 12 else 82, alpha_quality=80, method=6); print(n, os.path.getsize(f'{out}/{n}.webp') // 1024, 'KB')
