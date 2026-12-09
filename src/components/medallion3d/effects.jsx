import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { CRACK_ANGLES, crackAt } from './geometry.js'
import { makeSparkTexture } from './textures.js'

// ---------- Chispas que suben desde las grietas ----------

const COUNT = 160
const CRACKS = CRACK_ANGLES.map(crackAt)

// Estado de la simulación (velocidad y vida de cada chispa); posición y color van en la geometría.
function createSim() {
  return {
    vel: new Float32Array(COUNT * 3),
    life: new Float32Array(COUNT).fill(99),
    max: new Float32Array(COUNT).fill(1),
    budget: 0,
  }
}

// Una chispa nace en un punto al azar de una grieta y sale hacia delante y hacia arriba.
function spawn(i, pos, sim) {
  const crack = CRACKS[Math.floor(Math.random() * CRACKS.length)]
  const k = Math.floor(Math.random() * (crack.length - 1))
  const t = Math.random()
  const [ax, ay] = crack[k]
  const [bx, by] = crack[k + 1]
  pos[i * 3] = ax + (bx - ax) * t
  pos[i * 3 + 1] = ay + (by - ay) * t
  pos[i * 3 + 2] = 0.1
  sim.vel[i * 3] = (Math.random() - 0.5) * 0.25
  sim.vel[i * 3 + 1] = 0.35 + Math.random() * 0.6
  sim.vel[i * 3 + 2] = 0.2 + Math.random() * 0.6
  sim.life[i] = 0
  sim.max[i] = 0.8 + Math.random() * 1.6
}

export function Embers({ progress, reducedMotion }) {
  const points = useRef()
  const sim = useRef(null)
  const texture = useMemo(() => makeSparkTexture(), [])
  const geometry = useMemo(() => {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(COUNT * 3), 3))
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(COUNT * 3), 3))
    return g
  }, [])

  useFrame((_, delta) => {
    if (reducedMotion) return
    if (!sim.current) sim.current = createSim()
    const s = sim.current
    const { position, color } = points.current.geometry.attributes
    const pos = position.array
    const col = color.array
    const dt = Math.min(delta, 0.05)
    // Cuántas chispas nacen por segundo: pocas cerrado, muchas abierto.
    s.budget += dt * (2 + progress.current * 60)
    for (let i = 0; i < COUNT; i++) {
      if (s.life[i] >= s.max[i]) {
        if (s.budget < 1) {
          col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = 0
          continue
        }
        spawn(i, pos, s)
        s.budget -= 1
      }
      s.life[i] += dt
      s.vel[i * 3] += (Math.random() - 0.5) * dt * 1.2 // remolinos
      pos[i * 3] += s.vel[i * 3] * dt
      pos[i * 3 + 1] += s.vel[i * 3 + 1] * dt
      pos[i * 3 + 2] += s.vel[i * 3 + 2] * dt
      // Se apagan al envejecer: de amarillo a rojo.
      const k = 1 - s.life[i] / s.max[i]
      const f = k * k * (0.6 + Math.random() * 0.4) * 3
      col[i * 3] = f
      col[i * 3 + 1] = f * (0.3 + k * 0.35)
      col[i * 3 + 2] = f * 0.06
    }
    position.needsUpdate = true
    color.needsUpdate = true
  })

  return (
    <points ref={points} geometry={geometry} frustumCulled={false}>
      <pointsMaterial
        size={0.07}
        map={texture}
        vertexColors
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
        toneMapped={false}
      />
    </points>
  )
}
