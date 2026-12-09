import { useLayoutEffect, useMemo, useRef } from 'react'
import { useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

// Martillo y tenazas en el suelo de la forja, junto al crisol (debajo del medallón).
// Coordenadas de la escena del medallón; el suelo es el plano z = FLOOR_Z.
export const FLOOR_Z = -1.6
// Capa propia de las herramientas: así solo la luz del crisol les da sombra (ver Medallion3D).
export const TOOLS_LAYER = 2

// Madera de fresno del mango, vista "desenrollada": U da la vuelta al mango y V va a lo largo
// (arriba del lienzo = junto a la cabeza). Veta larga, mugre de las manos en la empuñadura y
// la madera quemada y ennegrecida donde entra en la cabeza.
function makeWoodTexture() {
  const W = 256
  const H = 1024
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const ctx = c.getContext('2d')
  ctx.fillStyle = '#56402c'
  ctx.fillRect(0, 0, W, H)
  let seed = 9
  const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646
  // Veta: muchas líneas finas casi paralelas, algunas más oscuras (anillos de crecimiento).
  for (let i = 0; i < 140; i++) {
    const x = rnd() * W
    const dark = rnd() < 0.7
    ctx.strokeStyle = dark ? `rgba(38,24,12,${0.12 + rnd() * 0.3})` : `rgba(160,124,86,${0.08 + rnd() * 0.18})`
    ctx.lineWidth = 0.6 + rnd() * (dark ? 2.4 : 1.4)
    ctx.beginPath()
    ctx.moveTo(x, 0)
    ctx.bezierCurveTo(x + (rnd() - 0.5) * 10, H * 0.33, x + (rnd() - 0.5) * 10, H * 0.66, x + (rnd() - 0.5) * 6, H)
    ctx.stroke()
  }
  // Poros alargados
  for (let i = 0; i < 600; i++) {
    ctx.fillStyle = `rgba(30,18,8,${0.15 + rnd() * 0.25})`
    ctx.fillRect(rnd() * W, rnd() * H, 1, 3 + rnd() * 8)
  }
  // Mugre y pátina en la empuñadura (último tercio) y quemado junto a la cabeza.
  const g = ctx.createLinearGradient(0, 0, 0, H)
  g.addColorStop(0, 'rgba(14,8,4,0.85)')
  g.addColorStop(0.06, 'rgba(14,8,4,0.35)')
  g.addColorStop(0.16, 'rgba(14,8,4,0)')
  g.addColorStop(0.55, 'rgba(20,12,6,0)')
  g.addColorStop(0.72, 'rgba(20,12,6,0.4)')
  g.addColorStop(0.97, 'rgba(20,12,6,0.55)')
  g.addColorStop(1, 'rgba(10,6,3,0.8)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, W, H)
  // Manchas sueltas
  for (let i = 0; i < 18; i++) {
    const x = rnd() * W
    const y = rnd() * H
    const r = 6 + rnd() * 26
    const sg = ctx.createRadialGradient(x, y, 0, x, y, r)
    sg.addColorStop(0, `rgba(20,12,6,${0.15 + rnd() * 0.2})`)
    sg.addColorStop(1, 'rgba(20,12,6,0)')
    ctx.fillStyle = sg
    ctx.fillRect(x - r, y - r, r * 2, r * 2)
  }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

function useToolMaterials(ironNormal) {
  return useMemo(
    () => ({
      // Madera vieja y apagada: el color multiplica la textura para quitarle brillo y saturación.
      wood: new THREE.MeshStandardMaterial({
        map: makeWoodTexture(),
        color: '#8a7c70',
        roughness: 0.78,
        metalness: 0,
        envMapIntensity: 0.5,
      }),
      // Acero con cascarilla de forja (oscuro) y bocas pulidas por el uso (claro).
      forged: new THREE.MeshStandardMaterial({
        color: '#3c3834',
        roughness: 0.5,
        metalness: 0.9,
        normalMap: ironNormal,
        normalScale: new THREE.Vector2(0.6, 0.6),
      }),
      polished: new THREE.MeshStandardMaterial({ color: '#b3ada3', roughness: 0.25, metalness: 1 }),
      blackIron: new THREE.MeshStandardMaterial({
        color: '#2c2825',
        roughness: 0.55,
        metalness: 0.85,
        normalMap: ironNormal,
        normalScale: new THREE.Vector2(0.5, 0.5),
      }),
    }),
    [ironNormal],
  )
}

// ---------- Sombras dibujadas ----------
// La sombra de cada herramienta no sale de un mapa de sombras (daba rayas, escalones y cortes):
// se dibuja una vez en un lienzo proyectando su silueta desde la luz, que está en el medallón.
// Cada punto se desplaza hacia fuera según su altura (como una sombra real de luz puntual):
// lo alto (la cabeza) se estira más y lo que toca el suelo no se mueve. Se difumina y se pone
// en el suelo debajo de la pieza, con una sombra de contacto más ceñida encima.
const SHADOW_PPU = 96 // píxeles del lienzo por unidad
const SHADOW_PAD = 0.7
const LIGHT_HEIGHT = 3.0 // altura de la luz del medallón sobre el suelo (mundo)

function polygon(ctx, pts, P, z = 0) {
  ctx.beginPath()
  pts.forEach(([x, y, zz], i) => {
    const [px, py] = P(x, y, zz ?? z)
    if (i) ctx.lineTo(px, py)
    else ctx.moveTo(px, py)
  })
  ctx.closePath()
  ctx.fill()
}

// Proyección desde la luz (local de la pieza) al suelo: p + (p - L)·z / (H - z).
const projector = ([lx, ly, h]) => (x, y, z) => {
  const k = z / (h - z)
  return [x + (x - lx) * k, y + (y - ly) * k]
}

const NOOP_CTX = { beginPath() {}, moveTo() {}, lineTo() {}, closePath() {}, fill() {} }

/**
 * silhouette(ctx, P, levels): rellena la silueta a varias alturas; P(x, y, z) da píxeles.
 * light: [x, y, altura] de la luz en coordenadas locales de la pieza.
 */
function makeDrawnShadow(silhouette, light) {
  const project = projector(light)
  // Caja de la sombra: se recorre la silueta proyectada una vez sin dibujar.
  let minX = Infinity
  let maxX = -Infinity
  let minY = Infinity
  let maxY = -Infinity
  silhouette(NOOP_CTX, (x, y, z) => {
    for (const [px, py] of [project(x, y, z), [x, y]]) {
      minX = Math.min(minX, px)
      maxX = Math.max(maxX, px)
      minY = Math.min(minY, py)
      maxY = Math.max(maxY, py)
    }
    return [0, 0]
  }, 1)
  minX -= SHADOW_PAD
  maxX += SHADOW_PAD
  minY -= SHADOW_PAD
  maxY += SHADOW_PAD
  const w = maxX - minX
  const h = maxY - minY
  const c = document.createElement('canvas')
  c.width = Math.ceil(w * SHADOW_PPU)
  c.height = Math.ceil(h * SHADOW_PPU)
  const ctx = c.getContext('2d')
  // alphaMap lee el canal verde: blanco = sombra, negro = nada.
  ctx.fillStyle = '#000'
  ctx.fillRect(0, 0, c.width, c.height)
  // Se dibuja fuera del lienzo y solo cae dentro su shadowBlur: un difuminado que funciona en
  // todos los navegadores (ctx.filter no).
  const FAR = c.width + 1000
  const toPx = ([x, y]) => [(x - minX) * SHADOW_PPU - FAR, (maxY - y) * SHADOW_PPU]
  const pass = (P, levels, blur, alpha) => {
    ctx.save()
    ctx.shadowColor = `rgba(255,255,255,${alpha})`
    ctx.shadowBlur = blur * SHADOW_PPU
    ctx.shadowOffsetX = FAR
    ctx.fillStyle = '#fff'
    silhouette(ctx, P, levels)
    ctx.restore()
  }
  // Sombra proyectada: la silueta a varias alturas entre el suelo y la real, que el
  // difuminado funde en una sola mancha que se estira desde la pieza hacia fuera.
  pass((x, y, z) => toPx(project(x, y, z)), 6, 0.2, 0.32)
  // Contacto: la huella en el suelo, más oscura y poco difuminada.
  pass((x, y) => toPx([x, y]), 1, 0.06, 0.5)
  const tex = new THREE.CanvasTexture(c)
  const geo = new THREE.PlaneGeometry(w, h)
  geo.translate((minX + maxX) / 2, (minY + maxY) / 2, 0)
  return { tex, geo }
}

function DrawnShadow({ silhouette, light }) {
  const [lx, ly, lh] = light
  const { tex, geo } = useMemo(() => makeDrawnShadow(silhouette, [lx, ly, lh]), [silhouette, lx, ly, lh])
  const mat = useMemo(
    () => new THREE.MeshBasicMaterial({ color: '#000', alphaMap: tex, transparent: true, depthWrite: false }),
    [tex],
  )
  return <mesh geometry={geo} material={mat} position={[0, 0, 0.003]} renderOrder={-1} />
}

/** Posición de la luz del medallón (centro de la escena) en el sistema local de una pieza. */
function localLight([x, y], rot, scale) {
  const c = Math.cos(-rot)
  const sn = Math.sin(-rot)
  return [(-x * c + y * sn) / scale, (-x * sn - y * c) / scale, LIGHT_HEIGHT / scale]
}

// ---------- Martillo de herrero ----------
const HANDLE = 2.5
const HEAD = 0.34 // alto y grueso de la cabeza
const OVAL = 0.7 // el mango es ovalado: más estrecho de canto que de frente
const BUTT_R = 0.088

// Perfil de un mango de verdad (radio, altura): entra justo en el ojo y asoma un poco por arriba,
// se estrecha en el cuello (absorbe el golpe), engorda poco a poco hacia la empuñadura y acaba en
// un leve ensanche con el canto redondeado. Nada de pomos ni bolas.
const HANDLE_PROFILE = [
  [0, -HANDLE],
  [0.05, -HANDLE],
  [0.078, -HANDLE + 0.015],
  [0.088, -HANDLE + 0.05],
  [0.09, -HANDLE + 0.12],
  [0.086, -HANDLE + 0.35],
  [0.083, -1.5],
  [0.074, -1.0],
  [0.062, -0.55],
  [0.058, -0.32],
  [0.064, -0.18],
  [0.074, -0.12],
  [0.074, HEAD / 2 + 0.035],
  [0.06, HEAD / 2 + 0.045],
  [0, HEAD / 2 + 0.045],
]

// Silueta del martillo visto desde arriba, con la altura de cada punto sobre el suelo: la cabeza
// mide HEAD de alto y el mango baja desde ella hasta apoyar el extremo.
const HAMMER_TILT = Math.atan2(HEAD / 2 - BUTT_R * OVAL, HANDLE)
function hammerSilhouette(ctx, P, levels) {
  const handleTop = (y) => HEAD / 2 + 0.07 * OVAL + y * Math.sin(HAMMER_TILT)
  for (let i = levels; i >= 0; i--) {
    const f = i / levels
    const side = (sgn) => HANDLE_PROFILE.map(([r, y]) => [sgn * r, y, handleTop(y) * f])
    polygon(ctx, [...side(1), ...side(-1).reverse()], P)
    const z = HEAD * f
    polygon(ctx, [[-0.3, 0.17], [0.3, 0.17], [0.3, -0.17], [-0.3, -0.17]], P, z) // cuerpo
    polygon(ctx, [[0.3, 0.166], [0.448, 0.15], [0.448, -0.15], [0.3, -0.166]], P, z) // boca
    polygon(ctx, [[-0.3, 0.16], [-0.64, 0.04], [-0.64, -0.04], [-0.3, -0.16]], P, z * 0.94) // peña
  }
}

function hammerGeometries() {
  const profile = HANDLE_PROFILE.map(([r, y]) => new THREE.Vector2(r, y))
  const handle = new THREE.LatheGeometry(profile, 36)
  handle.scale(1, 1, OVAL) // ovalado, con lo ancho en la dirección del golpe (x)

  const body = new RoundedBoxGeometry(0.6, HEAD, HEAD, 4, 0.04)

  // Boca de golpeo: algo abombada y con chaflán, mirando a +x.
  const face = new THREE.LatheGeometry(
    [
      [0, 0],
      [0.16, 0],
      [0.166, 0.02],
      [0.162, 0.1],
      [0.14, 0.13],
      [0.07, 0.145],
      [0, 0.148],
    ].map(([r, y]) => new THREE.Vector2(r, y)),
    40,
  )
  face.rotateZ(-Math.PI / 2)

  // Peña: se estrecha hasta un filo redondeado cruzado al mango, mirando a -x.
  const peen = new RoundedBoxGeometry(0.34, HEAD * 0.94, HEAD * 0.94, 3, 0.03)
  const pos = peen.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const t = Math.min(1, Math.max(0, (0.17 - pos.getX(i)) / 0.34)) // 0 en la cabeza, 1 en el filo
    pos.setY(i, pos.getY(i) * (1 - 0.78 * t * t * (3 - 2 * t)))
  }
  peen.computeVertexNormals()
  return { handle, body, face, peen }
}

function Hammer({ mats, light }) {
  const geo = useMemo(() => hammerGeometries(), [])
  // Tumbado de lado: la cabeza apoya en el suelo y el mango baja hasta tocarlo con el extremo.
  const tilt = HAMMER_TILT
  return (
    <group>
      <group position={[0, 0, HEAD / 2]} rotation={[tilt, 0, 0]}>
        <mesh geometry={geo.handle} material={mats.wood} receiveShadow />
        <mesh geometry={geo.body} material={mats.forged} receiveShadow />
        <mesh geometry={geo.face} material={mats.polished} position={[0.3, 0, 0]} receiveShadow />
        <mesh geometry={geo.peen} material={mats.forged} position={[-0.47, 0, 0]} receiveShadow />
      </group>
      <DrawnShadow silhouette={hammerSilhouette} light={light} />
    </group>
  )
}

// ---------- Tenazas ----------
const ARM_DEPTH = 0.06

// Un brazo de pletina vista desde arriba: mango, ensanche redondo en el remache y mordaza curva.
function tongArmShape(side) {
  const ctrl = [
    [0.3, -2.0, 0.11],
    [0.21, -1.2, 0.125],
    [0.09, -0.4, 0.15],
    [0.0, 0.0, 0.18],
    [-0.08, 0.24, 0.17],
    [-0.14, 0.5, 0.15],
    [-0.1, 0.72, 0.13],
    [0.0, 0.84, 0.11],
  ]
  const curve = new THREE.CatmullRomCurve3(ctrl.map(([x, y]) => new THREE.Vector3(x * side, y, 0)))
  const N = 80
  const pivotT = 3 / (ctrl.length - 1)
  const left = []
  const right = []
  for (let i = 0; i <= N; i++) {
    const t = i / N
    const p = curve.getPoint(t)
    const tan = curve.getTangent(t)
    // Grosor interpolado entre los puntos de control, con el abultamiento del remache.
    const f = t * (ctrl.length - 1)
    const k = Math.min(ctrl.length - 2, Math.floor(f))
    const w = ctrl[k][2] + (ctrl[k + 1][2] - ctrl[k][2]) * (f - k) + 0.2 * Math.exp(-(((t - pivotT) / 0.035) ** 2))
    left.push(new THREE.Vector2(p.x - tan.y * (w / 2), p.y + tan.x * (w / 2)))
    right.push(new THREE.Vector2(p.x + tan.y * (w / 2), p.y - tan.x * (w / 2)))
  }
  return new THREE.Shape([...left, ...right.reverse()])
}

// El brazo de arriba va montado sobre el otro solo en el remache; a partir de ahí se dobla hacia
// abajo hasta apoyar en el suelo como el otro (si no, su mango quedaba flotando).
const ARM_LIFT = ARM_DEPTH + 0.012 // cuánto más alto está el brazo de arriba en el remache
const bendAmount = (y) => THREE.MathUtils.smoothstep(Math.abs(y), 0.14, 0.55)
function bendDown(geo) {
  const pos = geo.attributes.position
  for (let i = 0; i < pos.count; i++) pos.setZ(i, pos.getZ(i) - ARM_LIFT * bendAmount(pos.getY(i)))
  // Se dejan las normales originales: la pendiente es suave y recalcularlas en las caras
  // trianguladas de la extrusión marcaba una franja de luz diagonal.
  return geo
}

function tongsGeometries() {
  const extrude = (shape) =>
    new THREE.ExtrudeGeometry(shape, {
      depth: ARM_DEPTH,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.012,
      bevelSegments: 2,
    })
  const rivet = new THREE.CylinderGeometry(0.07, 0.07, ARM_DEPTH * 2 + 0.04, 20)
  rivet.rotateX(Math.PI / 2)
  return {
    a: extrude(tongArmShape(1)),
    b: bendDown(extrude(tongArmShape(-1))),
    rivet,
    cap: new THREE.SphereGeometry(0.1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2),
  }
}

// Silueta de las tenazas vista desde arriba: brazos planos apoyados en el suelo, más altos solo
// en el remache, donde uno va encima del otro.
function tongsSilhouette(ctx, P, levels) {
  const armTop = ARM_DEPTH + 0.024
  for (let i = levels; i >= 0; i--) {
    const f = i / levels
    for (const side of [1, -1]) {
      const pts = tongArmShape(side)
        .getPoints()
        .map((v) => [v.x, v.y, (armTop + ARM_LIFT * (1 - bendAmount(v.y)) + 0.03 * (1 - bendAmount(v.y))) * f])
      polygon(ctx, pts, P)
    }
  }
}

function Tongs({ mats, light }) {
  const geo = useMemo(() => tongsGeometries(), [])
  const top = ARM_DEPTH * 2 + 0.024
  return (
    <group>
      {/* Un brazo encima del otro, cruzados en el remache */}
      <mesh geometry={geo.a} material={mats.blackIron} position={[0, 0, 0.012]} receiveShadow />
      <mesh geometry={geo.b} material={mats.blackIron} position={[0, 0, ARM_DEPTH + 0.024]} receiveShadow />
      <mesh geometry={geo.rivet} material={mats.forged} position={[0, 0, top / 2]} />
      <mesh geometry={geo.cap} material={mats.forged} position={[0, 0, top]} rotation={[Math.PI / 2, 0, 0]} />
      <DrawnShadow silhouette={tongsSilhouette} light={light} />
    </group>
  )
}

const HAMMER = { at: [-5.3, 1.2], rot: -0.95, scale: 1.25 }
const TONGS = { at: [6.3, 0.1], rot: 2.75, scale: 1.25 }

/** Herramientas en el suelo; el suelo de verdad es el dibujo de fondo de la página. */
export default function Tools({ ironNormal }) {
  const mats = useToolMaterials(ironNormal)
  const ref = useRef()
  const camera = useThree((s) => s.camera)
  useLayoutEffect(() => {
    // En su propia capa para que la luz principal no les dé sombra (la suya va dibujada).
    camera.layers.enable(TOOLS_LAYER)
    ref.current.traverse((o) => o.layers.set(TOOLS_LAYER))
  }, [camera])
  return (
    <group ref={ref} position={[0, 0, FLOOR_Z]}>
      {[
        [HAMMER, Hammer],
        [TONGS, Tongs],
      ].map(([t, Tool], i) => (
        <group key={i} position={[...t.at, 0]} rotation={[0, 0, t.rot]} scale={t.scale}>
          <Tool mats={mats} light={localLight(t.at, t.rot, t.scale)} />
        </group>
      ))}
    </group>
  )
}
