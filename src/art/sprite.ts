import { Painter } from './painter';
import { CharDef, staticChains } from './characters';
import { Pose, Solved, solve, Pt2 } from './rig';

export type RenderOpts = { ground?: boolean; air?: boolean; chains?: Pt2[][]; glow?: boolean; flash?: boolean; tint?: [number, number, number, number]; phase?: number };

/** One character's live sprite canvas. */
export class Sprite {
  painter: Painter;
  last: Solved | null = null;
  constructor(public def: CharDef, cv?: HTMLCanvasElement) {
    this.painter = new Painter(def.mats, def.outline, def.extra, cv);
  }
  get canvas() { return this.painter.cv; }
  render(p: Pose, o: RenderOpts = {}): Solved {
    const S = solve(this.def.rig, p, this.def.anchors, { ground: o.ground, air: o.air });
    this.painter.begin();
    this.def.draw(this.painter, S, p, { chains: o.chains || staticChains(this.def, S.A, o.phase || 0), glow: !!o.glow });
    this.painter.finish({ flash: o.flash, tint: o.tint });
    this.last = S;
    return S;
  }
}
