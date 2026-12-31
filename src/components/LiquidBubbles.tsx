import React, { useState, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'

interface BubbleDef {
  id: number
  size: number
  left: string
  top: string
  dx: number[]
  dy: number[]
  duration: number
}

interface SplashEvent {
  id: string
  x: number
  y: number
  size: number
}

const INITIAL_BUBBLES: BubbleDef[] = [
  // Big statement bubbles
  { id: 1, size: 220, left: '4%', top: '12%', dx: [0, 75, 25, -25, 0], dy: [0, 55, 110, 30, 0], duration: 24 },
  { id: 2, size: 195, left: '74%', top: '48%', dx: [0, -85, -30, 20, 0], dy: [0, -90, -25, 35, 0], duration: 22 },
  { id: 3, size: 165, left: '66%', top: '6%', dx: [0, -60, 25, 45, 0], dy: [0, 75, 120, 25, 0], duration: 20 },
  { id: 4, size: 155, left: '16%', top: '60%', dx: [0, 70, -20, 35, 0], dy: [0, -85, -35, 20, 0], duration: 21 },

  // Medium bubbles
  { id: 5, size: 118, left: '84%', top: '18%', dx: [0, -65, -15, 25, 0], dy: [0, 80, 30, -25, 0], duration: 18 },
  { id: 6, size: 108, left: '26%', top: '16%', dx: [0, 55, -35, 15, 0], dy: [0, 70, -20, 25, 0], duration: 17 },
  { id: 7, size: 96, left: '54%', top: '74%', dx: [0, -70, 40, -15, 0], dy: [0, -80, -35, 15, 0], duration: 16 },
  { id: 8, size: 92, left: '4%', top: '76%', dx: [0, 85, 35, -15, 0], dy: [0, -95, -40, 15, 0], duration: 19 },
  { id: 9, size: 84, left: '88%', top: '76%', dx: [0, -75, -25, 15, 0], dy: [0, -90, -35, 15, 0], duration: 15 },
  { id: 10, size: 78, left: '14%', top: '42%', dx: [0, 95, 45, -30, 0], dy: [0, -55, 45, -10, 0], duration: 16 },

  // Small delicate bubbles
  { id: 11, size: 58, left: '34%', top: '78%', dx: [0, 65, -30, 20, 0], dy: [0, -75, -120, -25, 0], duration: 14 },
  { id: 12, size: 52, left: '62%', top: '26%', dx: [0, 60, -45, 20, 0], dy: [0, 55, -40, 15, 0], duration: 13 },
  { id: 13, size: 46, left: '44%', top: '8%', dx: [0, 75, -45, 25, 0], dy: [0, 65, 20, -20, 0], duration: 12 },
  { id: 14, size: 42, left: '78%', top: '42%', dx: [0, -55, 35, -15, 0], dy: [0, 55, -50, 10, 0], duration: 13 },
  { id: 15, size: 38, left: '22%', top: '34%', dx: [0, 55, -25, 15, 0], dy: [0, -60, 35, -10, 0], duration: 11 },
  { id: 16, size: 34, left: '50%', top: '88%', dx: [0, -50, 35, -10, 0], dy: [0, -90, -45, 10, 0], duration: 12 },
]

const DROPLET_ANGLES = [0, 45, 90, 135, 180, 225, 270, 315]

function LiquidBubbles() {
  const [poppedIds, setPoppedIds] = useState<Set<number>>(new Set())
  const [splashes, setSplashes] = useState<SplashEvent[]>([])

  const handlePop = useCallback((b: BubbleDef, e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation()
    const rect = e.currentTarget.getBoundingClientRect()
    const cx = rect.left + rect.width / 2
    const cy = rect.top + rect.height / 2
    const splashId = `${b.id}_${Date.now()}`

    setPoppedIds((prev) => {
      const next = new Set(prev)
      next.add(b.id)
      return next
    })

    setSplashes((prev) => [...prev, { id: splashId, x: cx, y: cy, size: b.size }])

    window.setTimeout(() => {
      setSplashes((prev) => prev.filter((s) => s.id !== splashId))
    }, 600)

    window.setTimeout(() => {
      setPoppedIds((prev) => {
        const next = new Set(prev)
        next.delete(b.id)
        return next
      })
    }, 2400)
  }, [])

  return (
    <div
      className="position-fixed top-0 start-0 w-100 h-100 overflow-hidden"
      style={{ zIndex: 0, pointerEvents: 'none' }}
    >
      {/* Realistic Iridescent Soap / Water Bubbles */}
      <AnimatePresence>
        {INITIAL_BUBBLES.map((b) =>
          poppedIds.has(b.id) ? null : (
            <motion.button
              key={b.id}
              type="button"
              aria-label="Pop bubble"
              onClick={(e) => handlePop(b, e)}
              initial={{ opacity: 0, scale: 0.35 }}
              animate={{
                opacity: 1,
                scale: [1, 1.035, 0.975, 1.02, 1],
                x: b.dx,
                y: b.dy,
              }}
              exit={{
                scale: 1.48,
                opacity: 0,
                transition: { duration: 0.14, ease: 'easeOut' },
              }}
              whileHover={{ scale: 1.08 }}
              whileTap={{ scale: 0.9 }}
              transition={{
                opacity: { duration: 0.55 },
                x: { duration: b.duration, repeat: Infinity, ease: 'easeInOut' },
                y: { duration: b.duration * 1.08, repeat: Infinity, ease: 'easeInOut' },
                scale: { duration: 7 + (b.id % 4), repeat: Infinity, ease: 'easeInOut' },
              }}
              className="border-0 p-0"
              style={{
                position: 'absolute',
                left: b.left,
                top: b.top,
                width: b.size,
                height: b.size,
                borderRadius: '50%',
                pointerEvents: 'auto',
                cursor: 'pointer',
                background:
                  'radial-gradient(circle at 32% 28%, rgba(255,255,255,0.42) 0%, rgba(255,255,255,0.06) 24%, rgba(255,255,255,0.01) 52%, rgba(125,211,252,0.14) 78%, rgba(216,180,254,0.22) 91%, rgba(56,189,248,0.34) 100%)',
                boxShadow:
                  'inset 0 -14px 28px rgba(56, 189, 248, 0.28), inset -16px 12px 30px rgba(232, 121, 249, 0.20), inset 14px 10px 24px rgba(103, 232, 249, 0.16), inset 0 0 18px rgba(255, 255, 255, 0.92), inset 0 0 4px rgba(255, 255, 255, 0.95), 0 12px 32px -14px rgba(56, 189, 248, 0.20)',
                backdropFilter: 'blur(2px)',
                WebkitBackdropFilter: 'blur(2px)',
              }}
            >
              {/* Soft optical top-right light reflection */}
              <span
                aria-hidden
                style={{
                  position: 'absolute',
                  top: '14%',
                  right: '17%',
                  width: '26%',
                  height: '16%',
                  borderRadius: '50%',
                  background:
                    'radial-gradient(ellipse at center, rgba(255,255,255,0.92) 0%, rgba(255,255,255,0.45) 55%, rgba(255,255,255,0) 100%)',
                  transform: 'rotate(36deg)',
                  filter: 'blur(2px)',
                  pointerEvents: 'none',
                }}
              />
              {/* Soft secondary light glint */}
              <span
                aria-hidden
                style={{
                  position: 'absolute',
                  top: '30%',
                  right: '12%',
                  width: '10%',
                  height: '10%',
                  borderRadius: '50%',
                  background:
                    'radial-gradient(circle, rgba(255,255,255,0.88) 0%, rgba(255,255,255,0) 100%)',
                  filter: 'blur(1.2px)',
                  pointerEvents: 'none',
                }}
              />
              {/* Subtle soft iridescent lower-left sheen */}
              <span
                aria-hidden
                style={{
                  position: 'absolute',
                  bottom: '12%',
                  left: '16%',
                  width: '34%',
                  height: '18%',
                  borderRadius: '50%',
                  background:
                    'radial-gradient(ellipse at center, rgba(255,255,255,0.48) 0%, rgba(125,211,252,0.22) 55%, rgba(255,255,255,0) 100%)',
                  transform: 'rotate(32deg)',
                  filter: 'blur(5px)',
                  pointerEvents: 'none',
                }}
              />
            </motion.button>
          )
        )}
      </AnimatePresence>

      {/* Water Splash Pop Ripples & Droplets */}
      <AnimatePresence>
        {splashes.map((s) => (
          <div
            key={s.id}
            style={{
              position: 'fixed',
              left: s.x,
              top: s.y,
              width: 0,
              height: 0,
              pointerEvents: 'none',
            }}
          >
            <motion.span
              initial={{ scale: 0.55, opacity: 0.9 }}
              animate={{ scale: 1.85, opacity: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.42, ease: 'easeOut' }}
              style={{
                position: 'absolute',
                left: -s.size / 2,
                top: -s.size / 2,
                width: s.size,
                height: s.size,
                borderRadius: '50%',
                border: '2px solid rgba(56, 189, 248, 0.6)',
              }}
            />
            {DROPLET_ANGLES.map((deg) => {
              const rad = (deg * Math.PI) / 180
              const dist = s.size * 0.58
              return (
                <motion.span
                  key={deg}
                  initial={{ x: 0, y: 0, scale: 1, opacity: 0.95 }}
                  animate={{
                    x: Math.cos(rad) * dist,
                    y: Math.sin(rad) * dist,
                    scale: 0.2,
                    opacity: 0,
                  }}
                  transition={{ duration: 0.48, ease: [0.22, 1, 0.36, 1] }}
                  style={{
                    position: 'absolute',
                    left: -5,
                    top: -5,
                    width: 10,
                    height: 10,
                    borderRadius: '50%',
                    background: 'radial-gradient(circle at 30% 30%, #ffffff 0%, #38bdf8 100%)',
                    boxShadow: '0 2px 6px rgba(56, 189, 248, 0.4)',
                  }}
                />
              )
            })}
          </div>
        ))}
      </AnimatePresence>
    </div>
  )
}

export default React.memo(LiquidBubbles)
