import { MARZO_OUTFIT } from './outfits/marzo.js';
import { ABRIL_OUTFIT } from './outfits/abril.js';
import { MAYO_OUTFIT } from './outfits/mayo.js';
import { JUNIO_OUTFIT } from './outfits/junio.js';
import { JULIO_OUTFIT } from './outfits/julio.js';
import { AGOSTO_OUTFIT } from './outfits/agosto.js';
import { SEPTIEMBRE_OUTFIT } from './outfits/septiembre.js';
import { OCTUBRE_OUTFIT } from './outfits/octubre.js';
import { NOVIEMBRE_OUTFIT } from './outfits/noviembre.js';

/**
 * Monthly outfits registry (1 = Enero ... 12 = Diciembre).
 *
 * Each outfit keeps the base character untouched and can use:
 *  - `recolors`: recolor specific palette keys inside bounded sprite regions
 *  - `rows` + `extraPalette`: override specific sprite rows (e.g. polo collar, jacket, boots)
 */
export const OUTFITS = [
  {
    id: 'enero',
    month: 1,
    label: 'Enero',
    // Base outfit: white tee, olive cargo pants, white sneakers
  },
  {
    id: 'febrero',
    month: 2,
    label: 'Febrero',
    // Same base outfit, cargo pants recolored to charcoal black
    recolors: [
      {
        region: { x0: 19, x1: 65, y0: 155, y1: 191 },
        map: {
          w: '#292929',
          u: '#1c1c1c',
          e: '#1c1c1c',
          f: '#1c1c1c',
          t: '#161616',
          c: '#161616',
        },
      },
    ],
  },
  MARZO_OUTFIT,
  ABRIL_OUTFIT,
  MAYO_OUTFIT,
  JUNIO_OUTFIT,
  JULIO_OUTFIT,
  AGOSTO_OUTFIT,
  SEPTIEMBRE_OUTFIT,
  OCTUBRE_OUTFIT,
  NOVIEMBRE_OUTFIT,
  {
    id: 'diciembre',
    month: 12,
    label: 'Diciembre',
    // Same base silhouette: black tee, black cargo pants, white sneakers
    recolors: [
      {
        region: { x0: 0, x1: 82, y0: 87, y1: 153 },
        map: {
          v: '#323232',
          s: '#292929',
          r: '#212121',
          q: '#1a1a1a',
        },
      },
      {
        region: { x0: 19, x1: 65, y0: 155, y1: 191 },
        map: {
          w: '#292929',
          u: '#1c1c1c',
          e: '#1c1c1c',
          f: '#1c1c1c',
          t: '#161616',
          c: '#161616',
        },
      },
    ],
  },
];

/**
 * Returns the index in OUTFITS for the given date.
 * Each outfit activates on the 21st of the previous month and runs through the 20th:
 *  - Dec 21 .. Jan 20 -> Enero (1)
 *  - Jan 21 .. Feb 20 -> Febrero (2)
 *  ...
 *  - Nov 21 .. Dec 20 -> Diciembre (12)
 */
export function getOutfitIndexForDate(date = new Date()) {
  const calendarMonth = date.getMonth() + 1; // 1..12
  const day = date.getDate(); // 1..31
  const outfitMonth = day >= 21 ? (calendarMonth % 12) + 1 : calendarMonth;
  const idx = OUTFITS.findIndex((o) => o.month === outfitMonth);
  return idx >= 0 ? idx : 0;
}
