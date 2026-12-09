// Medidas del fondo de la forja (src/assets/forge-floor.svg). Las usa el generador
// (scripts/generate-forge-bg.mjs) y la home, para poner el crisol de lava bajo el medallón.
export const FORGE = {
  W: 3200, // ancho de la imagen
  H: 2200, // alto de la imagen
  CX: 1600, // centro del crisol
  CY: 1100,
  R_LAVA: 330, // radio de la lava
}

// Radio de la lava respecto al del medallón: menor que 1 para que, cerrado, la tape entera.
export const LAVA_TO_MEDALLION = 0.92
