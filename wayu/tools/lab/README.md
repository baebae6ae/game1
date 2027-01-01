Trial looks, not part of the site. `look.patch` applies to a copy of the repository (`patch -p1 < wayu/tools/lab/look.patch`):
four figures (`src/proto.ts`), three ink trails (`src/trail.ts`), painted ground and the new colour pass. `?pal=1|2|3` picks the palette.
`figures.cjs` and `film.cjs` take the pictures and the walking films from a dev server on port 5177.

`sumi.ts` (copy to `src/`) is the traveller painted in ink: a robe of real cloth, paper white at the shoulders and soaked from the hem up, whose
hem is soft. Standing, they are a clear figure; walking, the body comes apart into a couple of dozen big brush strokes that stretch out
behind and gather back into a person when they stop. Nothing is left on the ground. It renders on its own sheet, laid over the finished picture.
`sumi-film.cjs <back|side|fall|sit>` films it on a phone-shaped picture, `sumi-figures.cjs <tag> <views>` takes stills.
`sumi({ face: 1..4, way: 'cloth' | 'ink' | 'redraw' })`: four faces (under the hat, smiling lines, two dots, bearded) and three quiet ways of moving.
The brush-stroke way (`strokes`) was turned down: the body itself should stay whole.
Chosen: face 4 with `redraw`. The walk itself is never held; only the line and the ink pass from one drawing into the next.
The outline must never be displaced over time (it read as the body warping): only line weight and the ink in the cloth change, head and hat stay fixed.
To keep it a painting without warping: the colour and shape stay put, and the brush line is its own layer laid a little off them; only that layer and the ink in the cloth are drawn again. Folds are single strokes. Face 4 now has narrow eyes, hair up under a headband, a thin beard.
Face 4 read as a creepy middle-aged man: grown-up features (lidded eyes, moustache, red cheeks) on a doll-sized head. Faces 5-8 keep few, small, low features: 5 dot eyes, 6 dot eyes and a small beard, 7 smiling eyes and a white beard, 8 hat low over the eyes. `sumi-faces.cjs` draws them side by side.
