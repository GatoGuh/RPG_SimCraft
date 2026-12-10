// Fotos del medallón (scripts/capture-medallion-poster.mjs y crop-medallion-mobile.mjs) y qué
// pantalla recibe cada una. Lo usan MedallionPoster.jsx y la precarga del prerenderizado.
import closedS from '../assets/medallion-closed-s.webp'
import closedL from '../assets/medallion-closed-l.webp'
import closedMS from '../assets/medallion-closed-ms.webp'
import closedML from '../assets/medallion-closed-ml.webp'
import openS from '../assets/medallion-open-s.webp'
import openL from '../assets/medallion-open-l.webp'
import openMS from '../assets/medallion-open-ms.webp'
import openML from '../assets/medallion-open-ml.webp'

// Qué foto recibe cada pantalla: recortada en móvil (solo se ve el centro) y grande en
// pantallas muy densas. Las condiciones no se solapan: las usan <picture> y la precarga que
// scripts/prerender.mjs pone en index.html (POSTER_PRELOADS).
export const PHONE_MEDIA = '(max-width: 600px)'
export const MEDIA = {
  ml: `${PHONE_MEDIA} and (min-resolution: 2.5dppx)`,
  ms: `${PHONE_MEDIA} and (max-resolution: 2.49dppx)`,
  l: '(min-width: 601px) and (max-width: 960px) and (min-resolution: 2.5dppx), (min-width: 961px) and (min-resolution: 1.5dppx)',
  s: '(min-width: 601px) and (max-width: 960px) and (max-resolution: 2.49dppx), (min-width: 961px) and (max-resolution: 1.49dppx)',
}
export const CLOSED = { ml: closedML, ms: closedMS, l: closedL, s: closedS }
export const OPEN = { ml: openML, ms: openMS, l: openL, s: openS }
export const POSTER_PRELOADS = Object.entries(MEDIA).map(([k, media]) => ({ href: CLOSED[k], media }))
