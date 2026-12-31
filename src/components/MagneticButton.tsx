import React, { useEffect, useId, useRef, useState } from 'react'
import { motion, useMotionValue, useSpring } from 'framer-motion'

interface MagneticButtonProps {
  children: React.ReactNode
  className?: string
  strength?: number
  blobColor?: string
}

// Global registry so strictly the SINGLE closest Venom button latches when cursor is nearby
const venomRegistry = new Map<string, HTMLElement>()
let activeVenomOwner: string | null = null
let lastRegistryCheck = 0

function pickClosestVenomOwner(clientX: number, clientY: number, maxRange: number): string | null {
  let bestId: string | null = null
  let bestDist = maxRange

  for (const [id, el] of venomRegistry.entries()) {
    const rect = el.getBoundingClientRect()
    const cx = rect.left + rect.width / 2
    const cy = rect.top + rect.height / 2
    const rx = Math.max(0, Math.abs(clientX - cx) - rect.width / 2)
    const ry = Math.max(0, Math.abs(clientY - cy) - rect.height / 2)
    const edgeDist = Math.hypot(rx, ry)

    if (edgeDist < bestDist) {
      bestDist = edgeDist
      bestId = id
    }
  }

  return bestId
}

interface Strand {
  anchorX: number
  anchorY: number
  width: number
  curveOffset: number
  phase: number
}

const STRANDS: Strand[] = [
  { anchorX: -0.44, anchorY: -0.34, width: 12.5, curveOffset: -18, phase: 0.2 },
  { anchorX: -0.31, anchorY: -0.43, width: 7.5, curveOffset: 12, phase: 0.9 },
  { anchorX: -0.16, anchorY: -0.44, width: 10.5, curveOffset: -14, phase: 1.6 },
  { anchorX: 0.0, anchorY: -0.45, width: 6.5, curveOffset: 16, phase: 2.3 },
  { anchorX: 0.16, anchorY: -0.44, width: 11.5, curveOffset: -15, phase: 3.0 },
  { anchorX: 0.31, anchorY: -0.40, width: 7.0, curveOffset: 13, phase: 3.7 },
  { anchorX: 0.43, anchorY: -0.26, width: 10.0, curveOffset: -16, phase: 4.3 },
  { anchorX: 0.46, anchorY: 0.0, width: 6.0, curveOffset: 11, phase: 4.9 },
  { anchorX: 0.44, anchorY: 0.26, width: 11.5, curveOffset: -14, phase: 5.5 },
  { anchorX: 0.30, anchorY: 0.41, width: 7.2, curveOffset: 15, phase: 0.5 },
  { anchorX: 0.14, anchorY: 0.44, width: 12.0, curveOffset: -13, phase: 1.2 },
  { anchorX: -0.02, anchorY: 0.45, width: 6.5, curveOffset: 17, phase: 1.9 },
  { anchorX: -0.18, anchorY: 0.44, width: 10.0, curveOffset: -15, phase: 2.6 },
  { anchorX: -0.33, anchorY: 0.40, width: 7.0, curveOffset: 14, phase: 3.3 },
  { anchorX: -0.44, anchorY: 0.22, width: 11.0, curveOffset: -12, phase: 4.1 },
  { anchorX: -0.46, anchorY: -0.04, width: 6.2, curveOffset: 12, phase: 4.7 },
]

export default function MagneticButton({
  children,
  className = '',
  strength = 0.22,
  blobColor = '#0a0b0e',
}: MagneticButtonProps) {
  const id = useId()
  const wrapperRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const latchedRef = useRef(false)
  const cursorRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 })
  const animStateRef = useRef<{ power: number; tx: number; ty: number }>({ power: 0, tx: 0, ty: 0 })
  const [engaged, setEngaged] = useState(false)

  const bx = useMotionValue(0)
  const by = useMotionValue(0)
  const btnSpring = { stiffness: 280, damping: 20, mass: 0.45 }
  const sbx = useSpring(bx, btnSpring)
  const sby = useSpring(by, btnSpring)

  const handlePointerEnter = (e: React.PointerEvent<HTMLDivElement>) => {
    const wrap = wrapperRef.current
    if (!wrap) return
    // Claim exclusive Venom lock
    activeVenomOwner = id
    latchedRef.current = true
    setEngaged(true)
    const rect = wrap.getBoundingClientRect()
    cursorRef.current = {
      x: e.clientX - (rect.left + rect.width / 2),
      y: e.clientY - (rect.top + rect.height / 2),
    }
  }

  useEffect(() => {
    const PAD = 170
    const MAX_RANGE = 95

    if (wrapperRef.current) {
      venomRegistry.set(id, wrapperRef.current)
    }

    const handlePointerMove = (e: PointerEvent) => {
      // Pick strictly ONE closest button once per event timestamp
      if (e.timeStamp !== lastRegistryCheck) {
        lastRegistryCheck = e.timeStamp
        // Keep current owner slightly sticky up to 115px so pulling feels elastic
        let currentStillValid = false
        if (activeVenomOwner) {
          const ownerEl = venomRegistry.get(activeVenomOwner)
          if (ownerEl) {
            const r = ownerEl.getBoundingClientRect()
            const rx = Math.max(0, Math.abs(e.clientX - (r.left + r.width / 2)) - r.width / 2)
            const ry = Math.max(0, Math.abs(e.clientY - (r.top + r.height / 2)) - r.height / 2)
            if (Math.hypot(rx, ry) < 115) {
              currentStillValid = true
            }
          }
        }
        const closest = pickClosestVenomOwner(e.clientX, e.clientY, MAX_RANGE)
        if (closest && (!currentStillValid || closest === activeVenomOwner)) {
          activeVenomOwner = closest
        } else if (!currentStillValid) {
          activeVenomOwner = closest
        }
      }

      if (activeVenomOwner !== id) {
        if (latchedRef.current) {
          latchedRef.current = false
          bx.set(0)
          by.set(0)
          setEngaged(false)
        }
        return
      }

      const wrap = wrapperRef.current
      if (!wrap) return
      const rect = wrap.getBoundingClientRect()
      const dx = e.clientX - (rect.left + rect.width / 2)
      const dy = e.clientY - (rect.top + rect.height / 2)

      latchedRef.current = true
      setEngaged(true)
      cursorRef.current = { x: dx, y: dy }
      bx.set(dx * strength)
      by.set(dy * strength)
    }

    const handleLeave = () => {
      latchedRef.current = false
      if (activeVenomOwner === id) activeVenomOwner = null
      bx.set(0)
      by.set(0)
      setEngaged(false)
    }

    window.addEventListener('pointermove', handlePointerMove, { passive: true })
    document.addEventListener('mouseleave', handleLeave)

    let raf = 0
    const render = (now: number) => {
      const canvas = canvasRef.current
      const wrap = wrapperRef.current
      if (canvas && wrap) {
        const w = wrap.offsetWidth
        const h = wrap.offsetHeight
        const cw = w + PAD * 2
        const ch = h + PAD * 2

        const dpr = Math.min(window.devicePixelRatio || 1, 2)
        if (canvas.width !== Math.round(cw * dpr) || canvas.height !== Math.round(ch * dpr)) {
          canvas.width = Math.round(cw * dpr)
          canvas.height = Math.round(ch * dpr)
          canvas.style.width = `${cw}px`
          canvas.style.height = `${ch}px`
        }

        const ctx = canvas.getContext('2d')
        if (ctx) {
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
          ctx.clearRect(0, 0, cw, ch)

          const st = animStateRef.current
          const isActive = latchedRef.current && activeVenomOwner === id
          const targetPower = isActive ? 1 : 0
          st.power += (targetPower - st.power) * (targetPower ? 0.24 : 0.18)
          st.tx += (cursorRef.current.x - st.tx) * 0.34
          st.ty += (cursorRef.current.y - st.ty) * 0.34

          if (st.power > 0.02) {
            const originX = cw / 2 + bx.get()
            const originY = ch / 2 + by.get()
            const tipX = cw / 2 + st.tx
            const tipY = ch / 2 + st.ty
            const t = now * 0.0045

            ctx.save()
            ctx.shadowColor = 'rgba(0, 0, 0, 0.38)'
            ctx.shadowBlur = 12
            ctx.shadowOffsetY = 5

            const activePoints: { midX: number; midY: number }[] = []

            for (const s of STRANDS) {
              const ax = originX + s.anchorX * w
              const ay = originY + s.anchorY * h

              const vx = tipX - originX
              const vy = tipY - originY
              const vLen = Math.hypot(vx, vy)
              if (vLen < 8) continue

              const dirDot =
                ((ax - originX) * vx + (ay - originY) * vy) /
                (Math.max(1, Math.hypot(ax - originX, ay - originY)) * vLen)
              if (dirDot < -0.2) continue

              const endX = ax + (tipX - ax) * st.power
              const endY = ay + (tipY - ay) * st.power
              const segLen = Math.max(1, Math.hypot(endX - ax, endY - ay))

              const nx = -(endY - ay) / segLen
              const ny = (endX - ax) / segLen
              const midX = (ax + endX) / 2
              const midY = (ay + endY) / 2
              const wobble = Math.sin(t + s.phase) * 5.5 * st.power
              const ctrlX = midX + nx * (s.curveOffset * st.power + wobble)
              const ctrlY = midY + ny * (s.curveOffset * st.power + wobble)

              activePoints.push({ midX: ctrlX, midY: ctrlY })

              const distFactor = Math.max(0.42, 1 - vLen / 195)
              const rootW = s.width * st.power * distFactor

              const steps = 12
              const leftPts: [number, number][] = []
              const rightPts: [number, number][] = []

              for (let i = 0; i <= steps; i++) {
                const u = i / steps
                const inv = 1 - u
                const px = inv * inv * ax + 2 * inv * u * ctrlX + u * u * endX
                const py = inv * inv * ay + 2 * inv * u * ctrlY + u * u * endY
                const pinch = Math.pow(1 - u, 0.55) * 0.8 + 0.2
                const half = (rootW * (1 - u * 0.68) * pinch) / 2
                leftPts.push([px + nx * half, py + ny * half])
                rightPts.unshift([px - nx * half, py - ny * half])
              }

              ctx.beginPath()
              ctx.moveTo(leftPts[0][0], leftPts[0][1])
              for (let i = 1; i < leftPts.length; i++) ctx.lineTo(leftPts[i][0], leftPts[i][1])
              for (let i = 0; i < rightPts.length; i++) ctx.lineTo(rightPts[i][0], rightPts[i][1])
              ctx.closePath()
              ctx.fillStyle = blobColor
              ctx.fill()

              // Wet glossy symbiote specular highlight along strand
              ctx.beginPath()
              ctx.moveTo(ax, ay)
              ctx.quadraticCurveTo(ctrlX, ctrlY, endX, endY)
              ctx.strokeStyle = 'rgba(255, 255, 255, 0.34)'
              ctx.lineWidth = Math.max(0.9, rootW * 0.16)
              ctx.stroke()
            }

            // Thin sticky cross-webbing fibers bridging between nearby strands
            ctx.strokeStyle = blobColor
            ctx.lineCap = 'round'
            for (let i = 0; i < activePoints.length - 1; i++) {
              const p1 = activePoints[i]
              const p2 = activePoints[i + 1]
              if (Math.hypot(p2.midX - p1.midX, p2.midY - p1.midY) < 75) {
                ctx.beginPath()
                ctx.lineWidth = 1.6 * st.power
                ctx.moveTo(p1.midX, p1.midY)
                ctx.quadraticCurveTo(
                  (p1.midX + p2.midX) / 2,
                  (p1.midY + p2.midY) / 2 + Math.sin(t + i) * 4,
                  p2.midX,
                  p2.midY
                )
                ctx.stroke()
              }
            }

            // Glossy black droplet latched at cursor tip
            const dropR = 6.5 * st.power
            ctx.beginPath()
            ctx.arc(tipX, tipY, dropR, 0, Math.PI * 2)
            ctx.fillStyle = blobColor
            ctx.fill()

            ctx.shadowBlur = 0
            ctx.beginPath()
            ctx.arc(tipX - dropR * 0.25, tipY - dropR * 0.25, dropR * 0.3, 0, Math.PI * 2)
            ctx.fillStyle = 'rgba(255, 255, 255, 0.65)'
            ctx.fill()

            ctx.restore()
          }
        }
      }

      raf = window.requestAnimationFrame(render)
    }

    raf = window.requestAnimationFrame(render)

    return () => {
      window.removeEventListener('pointermove', handlePointerMove)
      document.removeEventListener('mouseleave', handleLeave)
      window.cancelAnimationFrame(raf)
      venomRegistry.delete(id)
      if (activeVenomOwner === id) activeVenomOwner = null
    }
  }, [id, bx, by, strength, blobColor])

  return (
    <div
      ref={wrapperRef}
      onPointerEnter={handlePointerEnter}
      className={`position-relative d-inline-flex align-items-center justify-content-center ${className}`}
      style={{ zIndex: engaged ? 30 : 2 }}
    >
      <canvas
        ref={canvasRef}
        aria-hidden
        style={{
          position: 'absolute',
          left: '50%',
          top: '50%',
          transform: 'translate(-50%, -50%)',
          pointerEvents: 'none',
          zIndex: 0,
        }}
      />

      <motion.div
        whileTap={{ scale: 0.94 }}
        style={{
          x: sbx,
          y: sby,
          display: 'inline-flex',
          position: 'relative',
          zIndex: 1,
          willChange: 'transform',
        }}
      >
        {children}
      </motion.div>
    </div>
  )
}
