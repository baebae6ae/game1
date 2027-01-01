// What the front page shows: the walker already sitting somewhere, in a scene that suits the clock on the visitor's own
// device (the same scenes as in the short clips). Pressing 그림 속으로 only takes the page away; the visitor is then that
// walker, sitting in that very place. Everything can be changed from there.
import type { Season } from './paint';
import type { Weather } from './sky';

/** at: pavilion | 'hut', then metres forward of its middle and to the right, as the walker faces.
 *  cam, look: where the camera stands and looks, from the walker: right, up, forward (upright screens; `wide` for others) */
type View = { cam: [number, number, number]; look: [number, number, number] };
export type Opening = { season: Season; weather: Weather; hour: number; at: [string, number, number]; yaw: number; night?: boolean; view: View; wide: View };

const SCENES: Record<'sun' | 'rain' | 'snow' | 'moon', Opening> = {
  sun: { season: 'winter', weather: 'clear', hour: 7.25, at: ['동쪽 벼랑 정자', 2, -6.5], yaw: 1.15,
    view: { cam: [.4, 1.1, -7], look: [0, .9, 9] }, wide: { cam: [.4, 1.5, -7], look: [0, 1.9, 9] } },
  rain: { season: 'summer', weather: 'rain', hour: 15, at: ['호숫가 정자', .6, 0], yaw: 1.03,
    view: { cam: [5.2, 3.1, 15.5], look: [0, 1.7, 0] }, wide: { cam: [6, 3, 13], look: [0, 1.2, 0] } },
  snow: { season: 'winter', weather: 'snow', hour: 10, at: ['hut', 2.3, 0], yaw: .5,
    view: { cam: [1.5, 3.4, 15], look: [0, .2, 0] }, wide: { cam: [1.5, 2.6, 11], look: [0, .6, 0] } },
  moon: { season: 'summer', weather: 'clear', hour: 19.75, at: ['호숫가 정자', 1.5, -6.5], yaw: 1.1, night: true,
    view: { cam: [.5, .95, -7.2], look: [0, 1.5, 9] }, wide: { cam: [.5, 1.3, -7.4], look: [0, 3.2, 9] } },
};
/** the scene for this hour; a link may name one (?s=moon), so a post about the moon opens on the moon */
export function openingNow(now = new Date(), asked = new URLSearchParams(location.search).get('s')): Opening {
  if (asked && Object.hasOwn(SCENES, asked)) return SCENES[asked as keyof typeof SCENES];
  const h = now.getHours(), m = now.getMonth();
  const k = h >= 18 || h < 5 ? 'moon' : h < 9 ? 'sun' : m === 11 || m < 2 ? 'snow' : 'rain', s = SCENES[k];
  // the sun rises in the season it is
  return k === 'sun' ? { ...s, season: (['winter', 'winter', 'spring', 'spring', 'spring', 'summer', 'summer', 'summer', 'autumn', 'autumn', 'autumn', 'winter'] as Season[])[m] } : s;
}
