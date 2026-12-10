// Medidas del fondo de la forja (src/assets/forge-floor.svg). Las usa el generador
// (scripts/generate-forge-bg.mjs) y la home, para poner el crisol de lava bajo el medallón.
export const FORGE = {
  // Cuadrada y con el crisol en el centro: deja margen de suelo por todos los lados para que,
  // en pantallas altas (móvil), el crisol pueda quedar bajo el medallón sin que se vea el borde.
  W: 3600, // ancho de la imagen
  H: 3600, // alto de la imagen
  CX: 1800, // centro del crisol
  CY: 1800,
  R_LAVA: 330, // radio de la lava
}

// Radio de la lava respecto al del medallón: menor que 1 para que, cerrado, la tape entera.
export const LAVA_TO_MEDALLION = 0.92
