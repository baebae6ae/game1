// What the front page shows: the walker already sitting somewhere, in a scene that suits the clock on the visitor's own
// device (the same scenes as in the short clips). Pressing 그림 속으로 takes the page away and the
// camera comes round behind the walker, now on their feet by that same place. Everything can be changed from there.
import type { Season } from './paint';
import type { Weather } from './sky';

/** at: pavilion | 'hut', then metres forward of its middle and to the right, as the walker faces.
 *  cam, look: where the camera stands and looks, from the walker: right, up, forward (upright screens; `wide` for others)
 *  out: where the walk begins when that is not where they sat: forward and right as in `at`, and how far to turn */
type View = { cam: [number, number, number]; look: [number, number, number] };
export type Opening = { season: Season; weather: Weather; hour: number; at: [string, number, number]; yaw: number; out?: [number, number, number]; night?: boolean; view: View; wide: View };

const PAVILION = { at: ['호숫가 정자', .6, 0] as Opening['at'], yaw: 1.03, out: [1.5, -6.5, .07] as Opening['out'],
  view: { cam: [5.2, 3.1, 15.5], look: [0, 1.7, 0] } as View, wide: { cam: [6, 3, 13], look: [0, 1.2, 0] } as View };
const HOUSE = { at: ['hut', 2.3, 0] as Opening['at'], yaw: .5, out: [11, 1.1, Math.PI] as Opening['out'],
  view: { cam: [1.5, 3.4, 15], look: [0, .2, 0] } as View, wide: { cam: [1.5, 2.6, 11], look: [0, .6, 0] } as View };
const day = (season: Season, weather: Weather, hour: number, where: typeof HOUSE): Opening => ({ season, weather, hour, ...where });
const SCENES = {
  rain: day('summer', 'rain', 15, PAVILION), snow: day('winter', 'snow', 10, HOUSE),
  spring: day('spring', 'clear', 10.5, HOUSE), spring2: day('spring', 'clear', 14, PAVILION),
  summer: day('summer', 'clear', 10.5, PAVILION), summer2: day('summer', 'clear', 15, HOUSE),
  autumn: day('autumn', 'clear', 15, PAVILION), autumn2: day('autumn', 'clear', 10.5, HOUSE),
  winter: day('winter', 'clear', 10.5, PAVILION), winter2: day('winter', 'clear', 14, HOUSE),
  sun: { season: 'winter', weather: 'clear', hour: 7.25, at: ['동쪽 벼랑 정자', 2, -6.5], yaw: 1.15,
    view: { cam: [.4, 1.1, -7], look: [0, .9, 9] }, wide: { cam: [.4, 1.5, -7], look: [0, 1.9, 9] } },
  moon: { season: 'summer', weather: 'clear', hour: 19.75, at: ['호숫가 정자', 1.5, -6.5], yaw: 1.1, night: true,
    view: { cam: [.5, .95, -7.2], look: [0, 1.5, 9] }, wide: { cam: [.5, 1.3, -7.4], look: [0, 3.2, 9] } },
} satisfies Record<string, Opening>;
/** the scene for this hour; a link may name one (?s=moon), so a post about the moon opens on the moon.
 *  By day it is the season outside, mostly in fair weather: rain (snow in winter) comes about one day in five. */
export function openingNow(now = new Date(), asked = new URLSearchParams(location.search).get('s')): Opening {
  if (asked && Object.hasOwn(SCENES, asked)) return SCENES[asked as keyof typeof SCENES];
  const h = now.getHours(), season = (['winter', 'winter', 'spring', 'spring', 'spring', 'summer', 'summer', 'summer', 'autumn', 'autumn', 'autumn', 'winter'] as const)[now.getMonth()];
  if (h >= 18 || h < 5) return SCENES.moon;
  if (h < 9) return { ...SCENES.sun, season };   // the sun rises in the season it is
  const n = Math.round(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 864e5), k = n % 5;   // (the same all day long)
  if (k === 2) return season === 'winter' ? SCENES.snow : { ...SCENES.rain, season };
  return SCENES[k % 2 ? season : `${season}2`];
}
