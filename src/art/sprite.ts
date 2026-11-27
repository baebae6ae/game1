import { Painter, CX, GROUND } from './painter';
import { CharDef, staticChains } from './characters';
import { Pose, Solved, solve, Pt2 } from './rig';

export type RenderOpts = { ground?: boolean; air?: boolean; chains?: Pt2[][]; glow?: boolean; flash?: boolean; tint?: [number, number, number, number]; phase?: number };

/** One character's live sprite canvas. */
export class Sprite {
  painter: Painter;
  last: Solved | null = null;
  constructor(public def: CharDef, cv?: HTMLCanvasElement, public scale = 0.6) {
    this.painter = new Painter(def.mats, def.outline, def.extra, cv);
    this.painter.scale = scale;
  }
  get canvas() { return this.painter.cv; }
  render(p: Pose, o: RenderOpts = {}): Solved {
    const S = solve(this.def.rig, p, this.def.anchors, { ground: o.ground, air: o.air });
    if (this.scale !== 1) {
      const M0 = new DOMMatrix().translate(CX, GROUND).scale(this.scale).translate(-CX, -GROUND);
      for (const k in S.F) (S.F as any)[k] = M0.multiply((S.F as any)[k]);
      for (const k in S.A) { const q = M0.transformPoint(new DOMPoint(S.A[k].x, S.A[k].y)); S.A[k] = { x: q.x, y: q.y }; }
    }
    this.painter.begin();
    this.def.draw(this.painter, S, p, { chains: o.chains || staticChains(this.def, S.A, o.phase || 0), glow: !!o.glow });
    this.painter.finish({ flash: o.flash, tint: o.tint });
    this.last = S;
    return S;
  }
}
