"""The twelve, each with their own clothes, hat and pastime.
   python who.py <type 0-11> <out dir> [width]      then paint.py makes <type>.webp of it"""
import sys, time
from body import *
from head import *
import props as P
import base

LAP = ((.13, -.62, .78), (-.13, -.62, .78))          # hands folded before the belt
WHITE, GREY = '#f1ede6', '#c9c5c0'


def begin(hair='#17141a', **kw):
    sk = skin(); b = seated(skin_m=sk, **kw); f = Face(sk); b['face'] = f; b['hair'] = hairmat(hair); return b, f, b['hair']


def face(f, mood='smile', brows='#1b1519'): features(f, principled('ink', '#1b1519', .55), principled('lip', '#b5493f', .5), mood, brows)


def combed(f, hr, n=120, lift=.014): cap(f, hr, .016); strands(f, hr, None, n, r=.016, lift=lift); sides(f, hr)


def hands(b, *w):
    """(which, where the palm looks, how closed)"""
    for k, palm, curl in w: at, d = b['hands'][k]; hand(at - d * .02, d, b['skin'], palm, curl, 1 if k == 0 else -1, 1.05)


def nagne():      # up before the sun
    b, f, hr = begin(robe='#c9cfc6', hem='#3c4448', collar='#5a6a7a', sash='#5a6a7a', wrists=((.13, -.62, .78), (-.60, -.52, .80)), seed=3); knot(b); P.bundle()
    face(f); combed(f, hr); beard(f, hr); straw_cone(f, .36, .98, .46); f.set((.05, 0, .06)); hands(b, (1, (1, 0, 0), .95)); P.staff((-.70, -.62, .02), (-.62, -.60, 1.95), .024, gnarl=.006); P.rooster((.92, -.66, 0), 1.0, -.45)


def eunja():      # the night is when it begins
    b, f, hr = begin('#e9e5de', robe='#f0ece2', hem='#5b5f6c', collar='#a9adb5', sash='#8a8a92', wrists=((.34, -.80, .74), (-.30, -.80, .74)), cuff=.24, seed=5)
    face(f, 'smile', '#d8d3cb'); combed(f, hr); topknot(f, hr); beard(f, hr, 'long'); f.set((.09, 0, -.05)); hands(b, (0, (0, 0, -1), .45), (1, (0, 0, -1), .55)); P.zither((0, -.90, .50), 2.1)


def hallyang():   # flat out the moment the day allows it
    b, f, hr = begin(robe='#e7b9c3', hem='#8a4a63', collar='#4f8a7a', sash='#4f8a7a', wrists=((.20, -.66, .74), (-.62, -.60, 1.02)), elbows=((.56, .0, .86), (-.60, -.08, .84)), seed=8); knot(b)
    face(f, 'doze'); cap(f, hr); falls(f, hr, 110, .95); fringe(f, hr); sides(f, hr); f.add(tube('reed', [f.at(.05, -.268, .004), f.at(.05, -.268, .004) + Vector((.13, -.10, .02)), f.at(.05, -.268, .004) + Vector((.30, -.15, .11))], .006, principled('reed', '#7a9a4a', .5))); f.set((.05, .16, .08)); hands(b, (1, (1, -.2, 0), .9)); P.folding_fan((-.58, -.74, 1.10), (.10, -.55, .15), .56); P.pillow((.95, -.42, 0), -.5)


def siin():       # here, and somewhere else
    b, f, hr = begin(robe='#d5dfe6', hem='#3f4a6a', collar='#3f4a7a', sash='#3f4a7a', wrists=((.22, -.64, .72), (-.34, -.66, 1.06)), elbows=((.50, -.02, .82), (-.60, -.14, .80)), cuff=.36, seed=11); knot(b, .05)
    face(f, 'doze'); combed(f, hr); beard(f, hr); jeongja(f); f.set((-.10, -.10, .18)); hands(b, (1, (.5, 0, 1), .8)); P.brush((-.33, -.80, 1.10), (.25, .10, 1), .95); P.scroll_paper((.10, -.92, .05), -.08, .62, .52); P.butterfly((-.66, -.62, 1.60), 1.1, .5)


def seonbi():     # not before the hour
    b, f, hr = begin(robe='#5b76a8', hem='#20263c', collar='#26335a', sash='#e9e0cb', wrists=LAP, seed=3); knot(b)
    face(f); combed(f, hr); beard(f, hr); gat(f); M = f.set((.06, 0, 0)); beads_on(f, M); P.sundial((-.82, -.80, 0), 1.25); P.pile((1.0, -.78, 0), 3, 3)


def iyagi():      # two hours in, and still the introduction
    b, f, hr = begin(robe='#e0b583', hem='#6a3a26', collar='#8a3a2a', sash='#8a3a2a', wrists=((.56, -.64, 1.06), (-.52, -.62, .98)), elbows=((.58, -.04, .84), (-.58, -.04, .82)), cuff=.34, seed=14); knot(b)
    face(f, 'laugh'); cap(f, hr); fringe(f, hr, 22, low=.10); bokgeon(f); f.set((-.02, .07, -.10)); hands(b, (0, (-.3, -1, .4), .12), (1, (.3, -1, .5), .15)); P.tray((0, -1.05, 0), .40, .20); P.cup((-.17, -1.10, .225), '#e6ece6', 1.05); P.cup((.19, -1.10, .225), '#e6ece6', 1.05); P.pot((.02, -.90, .225), .82, .3); P.gourd((1.0, -.56, 0), 1.05, .05)


def juin():       # home, in a blanket
    b, f, hr = begin(robe='#f3dfe0', hem='#a8707a', collar='#b3262b', wrists=((.13, -.60, .86), (-.13, -.60, .86)), cuff=.20, seed=6)
    face(f); cap(f, hr); fringe(f, hr, 22, low=.06); nambawi(f); f.set((.06, .05, 0)); P.quilt(b); hands(b, (0, (-1, .2, .2), .7), (1, (1, .2, .2), .7)); P.cup((0, -.74, .84), '#f3f1ea', 1.35); P.plum((.98, -.62, 0), 1.15)


def seosaeng():   # let it rain
    b, f, hr = begin(robe='#e4dfcd', hem='#46526a', collar='#2f3f5a', sash='#2f3f5a', wrists=((.18, -.66, .74), (-.44, -.58, .96)), elbows=((.52, -.02, .82), (-.60, -.06, .82)), seed=9); knot(b)
    face(f); combed(f, hr); fringe(f, hr, 20, low=.10); yugeon(f); f.set((.07, .05, .04)); hands(b, (0, (-.2, 0, 1), .25), (1, (1, 0, 0), .95)); P.umbrella((-.46, -.66, 1.0), (.02, .22), 1.92, 1.12); P.book((.16, -.84, .74), (.42, 0, .04), .22, .32, '#3f5a8a')


def yuram():      # twenty thousand steps of rest
    b, f, hr = begin(robe='#cf9a58', hem='#5a3320', collar='#6a3a22', sash='#6a3a22', wrists=((.13, -.62, .78), (-.60, -.52, .84)), seed=12); knot(b); P.bundle('#7fa08a', '#55775f')
    face(f); combed(f, hr); paeraengi(f, .37); f.set((.02, -.05, .05)); hands(b, (1, (1, 0, 0), .95)); P.staff((-.72, -.64, .02), (-.60, -.60, 2.10), .024, gnarl=.016); P.shoes((.72, -1.0, 0), -.35); P.gourd((1.10, -.52, 0), .85, .1)


def eobu():       # thirty-seven unread, and a calm sea
    b, f, hr = begin(robe='#b9b39d', hem='#3e4a4a', collar='#6a5f48', sash='#6a5f48', wrists=((.14, -.66, .74), (-.16, -.68, .78)), cuff=.22, seed=15); P.cape(b)
    face(f, 'doze'); combed(f, hr); beard(f, hr); straw_cone(f, .36, .98, .40, tip=(-.02, .05, 0)); f.set((.07, .05, .04)); hands(b, (0, (-1, 0, .2), .95), (1, (1, 0, .2), .95)); P.rod((0, -.78, .78), (-1.22, -1.05, 1.90)); P.letters((.86, -.98, 0), 22)


def mong():       # one more, and the sun is up
    b, f, hr = begin('#2b1f22', robe='#dbe7cf', hem='#5b6f92', collar='#5a7ab0', sash='#5a7ab0', wrists=((.18, -.62, .74), (-.58, -.64, 1.06)), elbows=((.52, -.02, .82), (-.62, -.10, .86)), seed=18); knot(b, -.1, .45)
    face(f); cap(f, hr); falls(f, hr, 60, .30, lift=.035); fringe(f, hr, 28, part=.15); sides(f, hr); braid(f, hr); f.set((.05, -.07, -.08)); hands(b, (1, (1, -.3, 0), .95)); P.staff((-.50, -.60, .96), (-.84, -.96, 1.52), .016); P.lantern((-.85, -.97, .84), 1.0)


def gosu():       # open all year round
    b, f, hr = begin('#8f8b90', robe='#4b4f59', hem='#1a1b22', collar='#8a7a5a', sash='#b49c68', wrists=((.24, -.70, .80), (-.24, -.70, .80)), cuff=.26, seed=21)
    ms = furs('#8a6a4c', '#6f5138', '#a3805c'); pth = [on(a, 1.25, .05) for a in np.linspace(0, math.tau, 60, endpoint=False)]; pth = [(p, Vector((p.x, p.y, .05)).normalized(), pth[(i + 1) % 60] - p) for i, p in enumerate(pth)]; tube('fc', [p for p, _, _ in pth] + [pth[0][0]], .10, principled('fcore', '#6f5138', .9)); fur(pth, .10, ms, 4200, length=.10)
    face(f, 'smile', '#77737a'); combed(f, hr); beard(f, hr, 'long'); furhat(f); f.set((.10, 0, .05)); hands(b, (0, (-.3, -.1, 1), .3), (1, (.3, -.1, 1), .3)); P.book((0, -.90, .86), (.50, 0, 0), .27, .36, '#8a3a34'); P.pile((-1.05, -.55, 0), 3, 11); P.pile((1.08, -.55, 0), 5, 7)


def nobody():     # whoever opens the letter: not painted yet
    b, f, hr = begin(robe='#8a8a8a', hem='#777777', collar='#8a8a8a', sash='#8a8a8a', wrists=LAP, seed=3); face(f); combed(f, hr); topknot(f, hr); f.set((.05, 0, 0))


WHO = [nagne, eunja, hallyang, siin, seonbi, iyagi, juin, seosaeng, yuram, eobu, mong, gosu, nobody]
TURN = {3: .16, 9: .12}
SILK = {2, 4, 6, 11}     # the rest wear ramie

if __name__ == '__main__':
    n, out, w = int(sys.argv[1]), sys.argv[2], int(sys.argv[3]) if len(sys.argv) > 3 else 900; t = time.time(); reset(); base.WEAVE = 'silk' if n in SILK else 'ramie'; WHO[n]()
    stage(w, w * 6 // 5, 24 if w < 700 else 56, look=(0, 0, 1.22), turn=TURN.get(n, -.20), exposure=-.05); shot(f'{out}/{n}.png'); passes(f'{out}/{n}p.png'); robe_only(f'{out}/{n}r.png')
    from paint import paint
    paint(f'{out}/{n}.png', f'{out}/{n}p.npy', n + 1, robe=f'{out}/{n}r.png').save(f'{out}/{n}-ink.png'); print('done', n, round(time.time() - t), flush=True)
