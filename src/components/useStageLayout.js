import { useLayoutEffect, useState } from 'react'

/**
 * Centro y tamaño del hueco del medallón (`stageRef`) respecto a la capa que lo dibuja
 * (`wrapRef`), que cubre todo el <main>. Lo usan el medallón 3D y su imagen (MedallionPoster).
 */
export default function useStageLayout(wrapRef, stageRef) {
  const [layout, setLayout] = useState(null)
  useLayoutEffect(() => {
    const measure = () => {
      const wrap = wrapRef.current?.getBoundingClientRect()
      const stage = stageRef.current?.getBoundingClientRect()
      if (!wrap || !stage) return
      setLayout({
        cx: stage.left - wrap.left + stage.width / 2,
        cy: stage.top - wrap.top + stage.height / 2,
        w: stage.width,
        h: stage.height,
      })
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(wrapRef.current)
    ro.observe(stageRef.current)
    return () => ro.disconnect()
  }, [wrapRef, stageRef])
  return layout
}
