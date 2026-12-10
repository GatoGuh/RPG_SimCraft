import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Bloom, EffectComposer, ToneMapping } from '@react-three/postprocessing'
import { ToneMappingMode } from 'postprocessing'
import * as THREE from 'three'
import {
  PLATE_DEPTH,
  RIM_DEPTH,
  R_COLLAR,
  R_IN,
  R_RIM,
  R_OUT,
  SECTIONS,
  bossGeometry,
  medallionScale,
  chainLinkGeometry,
  crackWallGeometry,
  segmentGeometries,
} from './geometry.js'
import { loadMedallionTextures, makeHaloTexture, makeHammeredNormal } from './textures.js'
import { Embers } from './effects.jsx'
import Tools, { FLOOR_Z } from './Tools.jsx'
import useStageLayout from '../useStageLayout.js'
import './Medallion3D.css'

const OPEN_GAP = 0.34 // cuánto se separa cada pieza al abrir
const CLOSED_GAP = 0 // cerrado, las piezas encajan sin rendija: no se ve la lava entre ellas
const LINK_STEP = 0.31 // distancia entre eslabones
const LABEL_RADIUS = 1.56 // distancia del centro a la que van los textos de cada pieza
const FRONT = PLATE_DEPTH / 2 // cara delantera de la placa
// Las luces puntuales se apagan con la distancia en unidades del mundo, pero el tamaño del
// medallón en el mundo cambia con el alto de la ventana. Se compensa para que se vea igual en
// cualquier pantalla (y como su foto): esta es la escala de referencia (PC de 1280×800).
const LIGHT_REF_SCALE = 1.17

// Las texturas de la cara se empiezan a generar (en un worker) en cuanto llega este módulo,
// mientras React monta el resto.
loadMedallionTextures()

const reducedMotion =
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

const damp = (current, target, lambda, dt) =>
  reducedMotion ? target : THREE.MathUtils.damp(current, target, lambda, dt)

/**
 * Medallón 3D de la home (P01): placas de hierro forjado con aro de bronce, unidas por magma.
 * Cerrado muestra «Iniciar» en el centro; al hacer click el botón central gira, las tres piezas
 * se separan tiradas por sus cadenas y aparecen las secciones.
 *
 * El lienzo cubre todo el <main> y el medallón se coloca sobre el hueco de `stageRef`.
 * Los textos y el botón central son HTML normal (enlaces accesibles) que se recolocan
 * en cada fotograma sobre la posición proyectada de su pieza.
 */
// `open` lo lleva la home: lo comparte con la imagen del medallón (MedallionPoster), que se ve
// mientras carga el 3D. `onReady` avisa cuando la escena ya se ha pintado.
export default function Medallion3D({ stageRef, onNavigate, onUnit, open, setOpen, onReady }) {
  const wrapRef = useRef(null)
  const overlay = useRef({}) // elementos HTML que siguen a las piezas, por clave
  const [unit, setUnit] = useState(0) // píxeles por unidad de mundo
  const [hovered, setHovered] = useState(null) // ruta de la pieza o 'center'
  const [face, setFace] = useState(null) // texturas de la cara, cuando el worker termina
  // El tamaño del medallón se comparte con la página (para colocar el crisol del fondo).
  const handleUnit = useCallback(
    (u) => {
      setUnit(u)
      onUnit?.(u)
    },
    [onUnit],
  )

  // Posición y tamaño del hueco del medallón respecto al lienzo.
  const layout = useStageLayout(wrapRef, stageRef)

  useEffect(() => {
    let alive = true
    loadMedallionTextures().then((f) => alive && setFace(f))
    return () => {
      alive = false
    }
  }, [])

  // Escape vuelve a cerrar el medallón.
  useEffect(() => {
    if (!open) return
    const onKey = (e) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, setOpen])

  // El cursor de mano lo ponen las piezas 3D; se limpia al salir de la home.
  useEffect(() => {
    document.body.style.cursor = hovered ? 'pointer' : ''
  }, [hovered])
  useEffect(() => () => (document.body.style.cursor = ''), [])

  return (
    <div ref={wrapRef} className="m3d" style={{ '--u': `${unit}px` }}>
      <Canvas
        shadows="soft"
        camera={{ fov: 30, position: [0, 0, 16] }}
        dpr={[1, 2]}
        gl={{ antialias: false, alpha: true, powerPreference: 'high-performance' }}
      >
        {/* Sin fondo: el lienzo es transparente y se ve el de la página */}

        <ForgeEnvironment />

        {layout && face && (
          <Scene
            face={face}
            layout={layout}
            open={open}
            setOpen={setOpen}
            hovered={hovered}
            setHovered={setHovered}
            onNavigate={onNavigate}
            onUnit={handleUnit}
            onReady={onReady}
            overlay={overlay}
          />
        )}

        <EffectComposer multisampling={4}>
          <Bloom mipmapBlur intensity={1.1} luminanceThreshold={0.95} luminanceSmoothing={0.25} radius={0.7} />
          {/* Neutral apenas toca los tonos medios y oscuros, solo comprime los brillos */}
          <ToneMapping mode={ToneMappingMode.NEUTRAL} />
        </EffectComposer>
      </Canvas>

      <div className="m3d__overlay">
        {SECTIONS.map((s) => (
          <Link
            key={s.to}
            to={s.to}
            ref={(el) => (overlay.current[s.to] = el)}
            className={`m3d-label${open ? ' is-open' : ''}${hovered === s.to ? ' is-hot' : ''}`}
            tabIndex={open ? 0 : -1}
            aria-hidden={!open}
            onClick={(e) => e.preventDefault()}
            onMouseEnter={() => setHovered(s.to)}
            onMouseLeave={() => setHovered(null)}
          >
            <span className="m3d-label__title">{s.title}</span>
            <span className="m3d-label__sub">{s.subtitle}</span>
          </Link>
        ))}

        <button
          ref={(el) => (overlay.current.center = el)}
          type="button"
          className={`m3d-center${open ? ' is-open' : ''}`}
          aria-expanded={open}
          aria-label={open ? 'Cerrar el medallón' : undefined}
          onClick={() => setOpen((o) => !o)}
          onMouseEnter={() => setHovered('center')}
          onMouseLeave={() => setHovered(null)}
        >
          <span className="m3d-center__start">Iniciar</span>
          <span className="m3d-center__logo" aria-hidden="true">
            SC
          </span>
        </button>
      </div>
    </div>
  )
}

// Entorno para los reflejos del metal: paneles de luz (taller arriba, brasas abajo y
// contraluz fría) convertidos en un mapa de entorno. Sin descargar ningún HDR.
const PANELS = [
  { color: '#fff0dc', power: 1.1, pos: [-3, 6, 6], size: [8, 3] },
  { color: '#9fb4ff', power: 0.4, pos: [7, 2, -2], size: [3, 8] },
  { color: '#ff6a1a', power: 1.75, pos: [0, -6, 4], size: [12, 2] },
]

function ForgeEnvironment() {
  const gl = useThree((s) => s.gl)
  const env = useMemo(() => {
    const room = new THREE.Scene()
    for (const p of PANELS) {
      const mat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })
      mat.color.set(p.color).multiplyScalar(p.power)
      const panel = new THREE.Mesh(new THREE.PlaneGeometry(...p.size), mat)
      panel.position.set(...p.pos)
      panel.lookAt(0, 0, 0)
      room.add(panel)
    }
    const pmrem = new THREE.PMREMGenerator(gl)
    const target = pmrem.fromScene(room, 0.04)
    pmrem.dispose()
    room.traverse((o) => o.isMesh && (o.geometry.dispose(), o.material.dispose()))
    return target
  }, [gl])
  useEffect(() => () => env.dispose(), [env])
  return <primitive object={env.texture} attach="environment" />
}

// Las texturas se generan una sola vez por visita, aunque React monte la escena dos veces
// (modo estricto en desarrollo) o se vuelva a la home.
let materialsCache = null
const getMaterials = (face) => (materialsCache ??= createMaterials(face))

function createMaterials(face) {
  const hammered = makeHammeredNormal()
  hammered.repeat.set(3, 3)
  const sideNormal = makeHammeredNormal(9)
  sideNormal.repeat.set(4, 1)
  return {
    // Cara de las piezas: hierro y bronce en una sola textura (las UV son coordenadas de mundo).
    face: new THREE.MeshStandardMaterial({
      map: face.map,
      normalMap: face.normalMap,
      normalScale: new THREE.Vector2(1, 1),
      roughnessMap: face.roughnessMap,
      metalnessMap: face.roughnessMap,
      roughness: 1,
      metalness: 1,
      emissiveMap: face.emissiveMap,
      emissive: new THREE.Color('#ff6a1a'),
      emissiveIntensity: 0.2,
    }),
    ironSide: new THREE.MeshStandardMaterial({
      color: '#3a3734',
      roughness: 0.62,
      metalness: 0.8,
      normalMap: sideNormal,
    }),
    bronzeSide: new THREE.MeshStandardMaterial({
      color: '#8a6234',
      roughness: 0.38,
      metalness: 1,
      normalMap: sideNormal,
    }),
    bronze: new THREE.MeshStandardMaterial({
      color: '#9a7040',
      roughness: 0.3,
      metalness: 1,
      normalMap: hammered,
      normalScale: new THREE.Vector2(0.6, 0.6),
    }),
    iron: new THREE.MeshStandardMaterial({
      color: '#605a52',
      roughness: 0.45,
      metalness: 0.9,
      normalMap: hammered,
      normalScale: new THREE.Vector2(0.4, 0.4),
    }),
    crackWall: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, side: THREE.DoubleSide }),
    halo: new THREE.MeshBasicMaterial({
      map: makeHaloTexture(),
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      opacity: 0.5,
      toneMapped: false,
    }),
  }
}

// Coloca un elemento HTML sobre la posición en pantalla de un objeto 3D.
const tmp = new THREE.Vector3()
function revealLabel(el, p) {
  if (!el) return
  const reveal = THREE.MathUtils.smoothstep(p, 0.08, 0.5)
  el.style.setProperty('--reveal', reveal.toFixed(3))
  el.style.setProperty('--heat', (1 - THREE.MathUtils.smoothstep(p, 0.35, 0.95)).toFixed(3))
  el.style.visibility = reveal > 0.005 ? 'visible' : 'hidden'
}

function placeOverlay(el, object, camera, size) {
  if (!el || !object) return
  tmp.setFromMatrixPosition(object.matrixWorld).project(camera)
  const x = (tmp.x * 0.5 + 0.5) * size.width
  const y = (-tmp.y * 0.5 + 0.5) * size.height
  el.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`
}

function Scene({ face, layout, open, setOpen, hovered, setHovered, onNavigate, onUnit, onReady, overlay }) {
  const { size, viewport } = useThree()
  const [mats] = useState(() => getMaterials(face))
  // 0 cerrado → 1 abierto. Si se abrió la imagen antes de que cargara el 3D, empieza abierto.
  const progress = useRef(open ? 1 : 0)
  const frames = useRef(0)
  const flicker = useRef(1) // parpadeo del fuego, compartido con las piezas
  const tilt = useRef()
  const key = useRef()
  const keyTarget = useRef()
  const fireLight = useRef()
  const underLight = useRef()
  const lavaLight = useRef()
  const halo = useRef()

  // Pasar de píxeles del hueco a unidades de mundo (plano z = 0).
  const factor = viewport.width / size.width
  const pxPerUnit = medallionScale(layout.w, layout.h)
  const scale = pxPerUnit * factor
  const lk = scale / LIGHT_REF_SCALE // ver LIGHT_REF_SCALE
  const position = [(layout.cx - size.width / 2) * factor, -(layout.cy - size.height / 2) * factor, 0]

  useEffect(() => onUnit(pxPerUnit), [pxPerUnit, onUnit])
  useLayoutEffect(() => {
    key.current.target = keyTarget.current
    // Sombras por capas: la luz principal solo da sombra al medallón (capas 0 y 1; con solo la 0
    // three usaría las de la cámara). Las herramientas tienen su propia luz de sombra (Tools.jsx).
    key.current.shadow.camera.layers.set(0)
    key.current.shadow.camera.layers.enable(1)
  }, [])

  useFrame((state, dt) => {
    // El primer fotograma compila los shaders; tras el segundo la escena ya se ve.
    if (frames.current < 2 && ++frames.current === 2) onReady?.()
    const p = (progress.current = damp(progress.current, open ? 1 : 0, 4, dt))
    const t = state.clock.elapsedTime

    // Leve balanceo, como si colgara de las cadenas.
    const g = tilt.current
    g.rotation.z = reducedMotion ? 0 : Math.sin(t * 0.7) * 0.012
    g.position.y = reducedMotion ? 0 : Math.sin(t * 1.1) * 0.03

    // El fuego se aviva al abrir.
    const f = (flicker.current = reducedMotion
      ? 1
      : 1 + Math.sin(t * 7.3) * 0.05 + Math.sin(t * 3.1 + 1) * 0.05 + Math.sin(t * 13.7) * 0.025)
    fireLight.current.intensity = (2 + p * 24) * f * lk ** 2
    underLight.current.intensity = (3 + p * 5) * f * lk ** 1.6
    lavaLight.current.intensity = 22 * f * lk ** 1.4
    halo.current.material.opacity = (0.06 + p * 0.12) * f
  })

  return (
    <group position={position} scale={scale}>
      {/* Luz de la lava del crisol, en el suelo: ilumina las herramientas desde abajo */}
      <pointLight ref={lavaLight} position={[0, 0, FLOOR_Z + 0.3]} color="#ff6a1a" distance={9 * lk} decay={1.4} />
      <Tools ironNormal={mats.iron.normalMap} />

      <group ref={tilt}>
        <ambientLight intensity={0.08} />
        {/* Luz principal con sombras suaves */}
        <directionalLight
          ref={key}
          position={[-3.5, 5, 7]}
          intensity={2.4}
          color="#ffe9cf"
          castShadow
          shadow-mapSize={[2048, 2048]}
          shadow-bias={-0.0004}
          shadow-normalBias={0.02}
          shadow-radius={6}
          shadow-camera-left={-11}
          shadow-camera-right={11}
          shadow-camera-top={11}
          shadow-camera-bottom={-11}
          shadow-camera-near={0.1}
          shadow-camera-far={30}
        />
        <object3D ref={keyTarget} />
        {/* Contraluz fría para perfilar los bordes metálicos */}
        <directionalLight position={[5, 2, -3]} intensity={0.9} color="#9fb4ff" />
        {/* Brasas: luz cálida desde abajo y desde dentro de las grietas */}
        <pointLight ref={underLight} position={[0, -3.2, 2.6]} color="#ff6a1a" distance={10 * lk} decay={1.6} />
        <pointLight ref={fireLight} position={[0, 0, 0]} color="#ff5a10" distance={5 * lk} decay={2} />

        <mesh ref={halo} position={[0, 0, -1]} material={mats.halo}>
          <planeGeometry args={[11, 11]} />
        </mesh>
        <Embers progress={progress} reducedMotion={reducedMotion} />

        {SECTIONS.map((s) => (
          <Segment
            key={s.to}
            section={s}
            mats={mats}
            progress={progress}
            flicker={flicker}
            open={open}
            setOpen={setOpen}
            hovered={hovered === s.to}
            setHovered={setHovered}
            onNavigate={onNavigate}
            overlay={overlay}
          />
        ))}

        <Boss
          mats={mats}
          progress={progress}
          setOpen={setOpen}
          hovered={hovered === 'center'}
          setHovered={setHovered}
          overlay={overlay}
        />
      </group>
    </group>
  )
}

function Segment({ section, mats, progress, flicker, open, setOpen, hovered, setHovered, onNavigate, overlay }) {
  const ref = useRef()
  const plate = useRef()
  const wall = useRef()
  const anchor = useRef()
  const lift = useRef(0)
  const geo = useMemo(() => segmentGeometries(section.from, section.until), [section])
  const walls = useMemo(
    () =>
      crackWallGeometry(section.from, section.until, section.mid, [
        { rA: R_IN, rB: R_OUT, z0: -FRONT - 0.03, z1: FRONT + 0.03, bevel: 0.03 },
        { rA: R_RIM, rB: R_OUT, z0: FRONT, z1: FRONT + RIM_DEPTH + 0.035, bevel: 0.035 },
        { rA: R_IN, rB: R_COLLAR, z0: FRONT, z1: FRONT + RIM_DEPTH + 0.03, bevel: 0.03 },
      ]),
    [section],
  )
  const rad = (section.mid * Math.PI) / 180
  const dir = useMemo(() => new THREE.Vector3(Math.cos(rad), Math.sin(rad), 0), [rad])
  const tangent = useMemo(() => new THREE.Vector3(-Math.sin(rad), Math.cos(rad), 0), [rad])

  useFrame((state, dt) => {
    const p = progress.current
    lift.current = damp(lift.current, hovered && open ? 1 : 0, 10, dt)
    // Las piezas se separan con un poco de retraso respecto al giro del botón central.
    const e = THREE.MathUtils.smoothstep(p, 0.15, 1)
    const d = CLOSED_GAP + e * OPEN_GAP
    ref.current.position.set(dir.x * d, dir.y * d, lift.current * 0.16)
    // Al abrirse, el borde exterior de cada pieza se inclina hacia atrás.
    ref.current.quaternion.setFromAxisAngle(tangent, -e * 0.16 - lift.current * 0.04)
    // Las fisuras de la cara se encienden (material compartido: mismo valor en las tres).
    // Cerrado está frío: sin brillo en las juntas; el calor aparece a medida que se abre.
    const heat = THREE.MathUtils.smoothstep(p, 0.02, 0.45)
    plate.current.material[0].emissiveIntensity = heat * 2.45 * flicker.current
    wall.current.visible = heat > 0.001
    wall.current.material.color.setScalar(heat * flicker.current)
    ref.current.updateMatrixWorld()
    const label = overlay.current[section.to]
    placeOverlay(label, anchor.current, state.camera, state.size)
    // El texto aparece a la vez que se abre (no al terminar): sale al rojo y desenfocado, y se
    // enfría hasta su color a medida que las piezas llegan a su sitio. Al cerrar, al revés.
    revealLabel(label, p)
  })

  const pointer = {
    onClick: (e) => {
      e.stopPropagation()
      if (open) onNavigate(section.to)
      else setOpen(true)
    },
    onPointerOver: (e) => {
      e.stopPropagation()
      setHovered(section.to)
    },
    onPointerOut: () => setHovered(null),
  }

  return (
    <group ref={ref}>
      <mesh
        ref={plate}
        geometry={geo.plate}
        material={[mats.face, mats.ironSide]}
        position={[0, 0, -PLATE_DEPTH / 2]}
        castShadow
        receiveShadow
        {...pointer}
      />
      <mesh
        geometry={geo.rim}
        material={[mats.face, mats.bronzeSide]}
        position={[0, 0, FRONT]}
        castShadow
        receiveShadow
        {...pointer}
      />
      <mesh
        geometry={geo.collar}
        material={[mats.face, mats.bronzeSide]}
        position={[0, 0, FRONT]}
        castShadow
        receiveShadow
        {...pointer}
      />

      <mesh ref={wall} geometry={walls} material={mats.crackWall} />

      {/* Punto donde va el texto de la pieza */}
      {/* Punto donde va el texto de la pieza */}
      <group ref={anchor} position={[dir.x * LABEL_RADIUS, dir.y * LABEL_RADIUS, FRONT + 0.05]} />

      {/* Enganche y cadena, girados para que +y apunte hacia fuera */}
      <group rotation={[0, 0, rad - Math.PI / 2]}>
        <Clamp mats={mats} />
        <Chain start={R_OUT + 0.17} material={mats.iron} />
      </group>
    </group>
  )
}

// Abrazadera de hierro remachada sobre el aro, con la argolla de la que tira la cadena.
function Clamp({ mats }) {
  const z = FRONT + RIM_DEPTH
  return (
    <group>
      <mesh position={[0, R_OUT - 0.12, z + 0.02]} material={mats.iron} castShadow receiveShadow>
        <boxGeometry args={[0.36, 0.42, 0.09]} />
      </mesh>
      <mesh position={[0, R_OUT - 0.12, -FRONT - 0.04]} material={mats.iron} castShadow>
        <boxGeometry args={[0.36, 0.42, 0.08]} />
      </mesh>
      <mesh position={[0, R_OUT + 0.05, 0.03]} material={mats.iron} castShadow>
        <boxGeometry args={[0.36, 0.12, z * 2 + 0.06]} />
      </mesh>
      {[-0.11, 0.11].map((x) => (
        <mesh key={x} position={[x, R_OUT - 0.2, z + 0.065]} rotation={[Math.PI / 2, 0, 0]} material={mats.iron} castShadow>
          <sphereGeometry args={[0.035, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
        </mesh>
      ))}
      <mesh position={[0, R_OUT + 0.17, 0.03]} rotation={[0, Math.PI / 2, 0]} material={mats.iron} castShadow>
        <torusGeometry args={[0.09, 0.03, 12, 28]} />
      </mesh>
    </group>
  )
}

const linkGeometry = chainLinkGeometry()

// Cadena de eslabones entrelazados (uno de canto, otro de frente) con una ligera irregularidad.
function Chain({ start, material, count = 60 }) {
  const ref = useRef()
  useLayoutEffect(() => {
    const m = new THREE.Matrix4()
    const q = new THREE.Quaternion()
    const e = new THREE.Euler()
    const one = new THREE.Vector3(1, 1, 1)
    for (let i = 0; i < count; i++) {
      const wobble = Math.sin(i * 12.9898) * 0.12
      e.set(0, (i % 2 === 0 ? 0 : Math.PI / 2) + wobble, Math.sin(i * 78.233) * 0.04)
      q.setFromEuler(e)
      m.compose(new THREE.Vector3(0, start + 0.13 + i * LINK_STEP, 0.03), q, one)
      ref.current.setMatrixAt(i, m)
    }
    ref.current.instanceMatrix.needsUpdate = true
  }, [start, count])
  return <instancedMesh ref={ref} args={[linkGeometry, material, count]} castShadow />
}

const bossGeo = bossGeometry()

function Boss({ mats, progress, setOpen, hovered, setHovered, overlay }) {
  const ref = useRef()
  const anchor = useRef()
  const press = useRef(0)

  useFrame((state, dt) => {
    const p = progress.current
    press.current = damp(press.current, hovered ? 1 : 0, 10, dt)
    // Gira como un cerrojo al desbloquear y se adelanta un poco al pasar el ratón.
    ref.current.rotation.z = -p * (Math.PI / 3)
    ref.current.position.z = press.current * 0.05 + p * 0.06
    ref.current.updateMatrixWorld()
    placeOverlay(overlay.current.center, anchor.current, state.camera, state.size)
  })

  return (
    <group ref={ref}>
      <mesh
        geometry={bossGeo}
        material={mats.bronze}
        castShadow
        receiveShadow
        onClick={(e) => {
          e.stopPropagation()
          setOpen((o) => !o)
        }}
        onPointerOver={(e) => {
          e.stopPropagation()
          setHovered('center')
        }}
        onPointerOut={() => setHovered(null)}
      />
      {/* Remaches alrededor de la cúpula */}
      {Array.from({ length: 8 }, (_, i) => {
        const a = (i / 8) * Math.PI * 2 + Math.PI / 8
        return (
          <mesh
            key={i}
            position={[Math.cos(a) * 0.68, Math.sin(a) * 0.68, 0.26]}
            rotation={[Math.PI / 2, 0, 0]}
            material={mats.iron}
            castShadow
          >
            <sphereGeometry args={[0.032, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
          </mesh>
        )
      })}
      <group ref={anchor} position={[0, 0, 0.52]} />
    </group>
  )
}

