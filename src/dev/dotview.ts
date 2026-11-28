import { DotSprite, lintParts } from '../art/dot';
import { GANGRIM_DOT } from '../art/dots/gangrim';
import { SEOLHWA_DOT } from '../art/dots/seolhwa';
import { TAEHO_DOT } from '../art/dots/taeho';
import { WRAITH_DOT } from '../art/dots/wraith';
const defs = [TAEHO_DOT, GANGRIM_DOT, SEOLHWA_DOT, WRAITH_DOT];
const out = document.getElementById('out')!;
const issues: string[] = [];
for (const d of defs) {
  issues.push(...lintParts(d));
  const row = document.createElement('div'); row.className = 'row';
  for (const f of Object.keys(d.frames)) {
    const s = new DotSprite(d); s.render(f);
    const c = document.createElement('canvas'); c.width = 64; c.height = 72; c.getContext('2d')!.drawImage(s.canvas, 32, 56, 64, 72, 0, 0, 64, 72);
    const w = document.createElement('figure'); w.appendChild(c); const cap = document.createElement('figcaption'); cap.textContent = f; w.appendChild(cap); row.appendChild(w);
  }
  out.appendChild(row);
}
(window as any).__issues = issues; (window as any).__ready = true;
