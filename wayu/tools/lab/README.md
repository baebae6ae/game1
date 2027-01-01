Trial looks, not part of the site. `look.patch` applies to a copy of the repository (`patch -p1 < wayu/tools/lab/look.patch`):
four figures (`src/proto.ts`), three ink trails (`src/trail.ts`), painted ground and the new colour pass. `?pal=1|2|3` picks the palette.
`figures.cjs` and `film.cjs` take the pictures and the walking films from a dev server on port 5177.

`sumi.ts` (copy to `src/`) is the traveller painted in ink: a robe of real cloth, paper white at the shoulders and soaked from the hem up, whose
hem comes apart into ink and is drawn out behind when they walk. It renders on its own sheet, laid over the finished picture.
`sumi-film.cjs <back|side|fall|sit>` films it on a phone-shaped picture, `sumi-figures.cjs <tag> <views>` takes stills.
