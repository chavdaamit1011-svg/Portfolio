import React, { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion, useMotionValue, useSpring } from 'framer-motion'

export interface EyeFollowButtonProps {
  to?: string
  href?: string
  text?: string
  buttonColor?: string
  textColor?: string
  eyeColor?: string
  pupilColor?: string
  eyeCount?: 1 | 2
  eyeSize?: number
  pupilSize?: number
  eyeGap?: number
  range?: number
  blinking?: boolean
  dataTrack?: string
  className?: string
}

function Eye({
  eyeColor,
  pupilColor,
  eyeSize,
  pupilSize,
  range,
  blinking,
}: {
  eyeColor: string
  pupilColor: string
  eyeSize: number
  pupilSize: number
  range: number
  blinking: boolean
}) {
  const eyeRef = useRef<HTMLSpanElement>(null)
  const px = useMotionValue(0)
  const py = useMotionValue(0)
  const spx = useSpring(px, { stiffness: 320, damping: 24, mass: 0.35 })
  const spy = useSpring(py, { stiffness: 320, damping: 24, mass: 0.35 })
  const [isBlinking, setIsBlinking] = useState(false)

  // Real-time cursor tracking
  useEffect(() => {
    const handleMove = (e: PointerEvent) => {
      const el = eyeRef.current
      if (!el) return
      const rect = el.getBoundingClientRect()
      const cx = rect.left + rect.width / 2
      const cy = rect.top + rect.height / 2
      const dx = e.clientX - cx
      const dy = e.clientY - cy
      const angle = Math.atan2(dy, dx)
      const dist = Math.min(range, Math.hypot(dx, dy) * 0.08)
      px.set(Math.cos(angle) * dist)
      py.set(Math.sin(angle) * dist)
    }

    window.addEventListener('pointermove', handleMove, { passive: true })
    return () => window.removeEventListener('pointermove', handleMove)
  }, [px, py, range])

  // Natural periodic blinking
  useEffect(() => {
    if (!blinking) return
    let timeout = 0
    const schedule = () => {
      const delay = 2600 + Math.random() * 2600
      timeout = window.setTimeout(() => {
        setIsBlinking(true)
        window.setTimeout(() => {
          setIsBlinking(false)
          schedule()
        }, 140)
      }, delay)
    }
    schedule()
    return () => window.clearTimeout(timeout)
  }, [blinking])

  return (
    <motion.span
      ref={eyeRef}
      animate={{ scaleY: isBlinking ? 0.1 : 1 }}
      transition={{ duration: 0.09, ease: 'easeInOut' }}
      style={{
        width: eyeSize,
        height: eyeSize,
        borderRadius: '50%',
        background: eyeColor,
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
        flexShrink: 0,
        position: 'relative',
      }}
    >
      <motion.span
        style={{
          width: pupilSize,
          height: pupilSize,
          borderRadius: '50%',
          background: pupilColor,
          x: spx,
          y: spy,
          display: 'block',
        }}
      />
    </motion.span>
  )
}

export default function EyeFollowButton({
  to = '/contact',
  href,
  text = 'Contact Me',
  buttonColor = '#0a0b0e',
  textColor = '#ffffff',
  eyeColor = '#ffffff',
  pupilColor = '#0a0b0e',
  eyeCount = 2,
  eyeSize = 28,
  pupilSize = 11,
  eyeGap = 4,
  range = 6,
  blinking = true,
  dataTrack = 'Hero - Contact Me',
  className = '',
}: EyeFollowButtonProps) {
  const inner = (
    <motion.span
      whileHover={{ y: -2, scale: 1.03 }}
      whileTap={{ scale: 0.96, y: 0 }}
      transition={{ type: 'spring', stiffness: 400, damping: 24 }}
      className={`d-inline-flex align-items-center justify-content-between rounded-pill ${className}`}
      style={{
        background: buttonColor,
        color: textColor,
        padding: '10px 10px 10px 24px',
        gap: 14,
        fontWeight: 600,
        fontSize: '1rem',
        lineHeight: 1,
        border: '1px solid rgba(255,255,255,0.16)',
        boxShadow:
          '0 14px 28px -8px rgba(0, 0, 0, 0.36), inset 0 1px 1px rgba(255,255,255,0.18)',
        textDecoration: 'none',
        cursor: 'pointer',
      }}
    >
      <span style={{ whiteSpace: 'nowrap' }}>{text}</span>
      <span className="d-inline-flex align-items-center" style={{ gap: eyeGap }}>
        {Array.from({ length: eyeCount }).map((_, idx) => (
          <Eye
            key={idx}
            eyeColor={eyeColor}
            pupilColor={pupilColor}
            eyeSize={eyeSize}
            pupilSize={pupilSize}
            range={range}
            blinking={blinking}
          />
        ))}
      </span>
    </motion.span>
  )

  if (href) {
    return (
      <a href={href} data-track={dataTrack} className="text-decoration-none d-inline-flex">
        {inner}
      </a>
    )
  }

  return (
    <Link to={to} data-track={dataTrack} className="text-decoration-none d-inline-flex">
      {inner}
    </Link>
  )
}
