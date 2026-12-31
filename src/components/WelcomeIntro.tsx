import React, { useEffect, useId, useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'

interface WelcomeIntroProps {
  show: boolean
  onComplete: () => void
}

const INTRO_CONFIG = {
  text: 'WELCOME TO MY PORTFOLIO',
  drawMs: 2400,
  holdMs: 650,
  fontSize: 66,
  vbW: 1180,
  vbH: 180,
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('svg raster failed'))
    img.src = url
  })
}

function countOpaque(ctx: CanvasRenderingContext2D, w: number, h: number): number {
  const data = ctx.getImageData(0, 0, w, h).data
  let n = 0
  for (let i = 3; i < data.length; i += 4) {
    if (data[i] > 12) n += 1
  }
  return n
}

async function rasterInk(
  source: SVGSVGElement,
  apply: (text: SVGTextElement) => void
): Promise<number> {
  const clone = source.cloneNode(true) as SVGSVGElement
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
  const text = clone.querySelector('text')
  if (!text) return 0
  apply(text as SVGTextElement)
  text.setAttribute('stroke', '#ffffff')
  ;(text as SVGTextElement).style.stroke = '#ffffff'

  const vb = source.viewBox.baseVal
  const w = Math.max(1, Math.round(vb.width || 1180))
  const h = Math.max(1, Math.round(vb.height || 180))
  clone.setAttribute('width', String(w))
  clone.setAttribute('height', String(h))
  clone.style.visibility = 'visible'

  const xml = new XMLSerializer().serializeToString(clone)
  const blob = new Blob([xml], { type: 'image/svg+xml;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  try {
    const img = await loadImage(url)
    const cw = Math.max(1, Math.round(w * 0.45))
    const ch = Math.max(1, Math.round(h * 0.45))
    const canvas = document.createElement('canvas')
    canvas.width = cw
    canvas.height = ch
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    if (!ctx) return 0
    ctx.clearRect(0, 0, cw, ch)
    ctx.drawImage(img, 0, 0, cw, ch)
    return countOpaque(ctx, cw, ch)
  } finally {
    URL.revokeObjectURL(url)
  }
}

async function measureExactDashLength(svg: SVGSVGElement): Promise<number> {
  const full = await rasterInk(svg, (text) => {
    text.style.strokeDasharray = 'none'
    text.style.strokeDashoffset = '0'
  })
  if (full <= 0) throw new Error('empty ink')

  const covered = async (dash: number) => {
    const ink = await rasterInk(svg, (text) => {
      text.style.strokeDasharray = `${dash} 100000`
      text.style.strokeDashoffset = '0'
    })
    return ink >= full * 0.992
  }

  let hi = 64
  while (hi < 12000 && !(await covered(hi))) {
    hi *= 2
  }

  let lo = 1
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (await covered(mid)) hi = mid
    else lo = mid + 1
  }

  return Math.max(1, lo)
}

export default function WelcomeIntro({ show, onComplete }: WelcomeIntroProps) {
  const reactId = useId().replace(/:/g, '')
  const gradientId = `welcomePathGrad-${reactId}`
  const svgRef = useRef<SVGSVGElement>(null)
  const textRef = useRef<SVGTextElement>(null)
  const onCompleteRef = useRef(onComplete)
  onCompleteRef.current = onComplete
  const reduceMotion = useReducedMotion()
  const [isReady, setIsReady] = useState(false)

  useEffect(() => {
    if (!show) return
    const svg = svgRef.current
    const el = textRef.current
    if (!svg || !el) return

    if (reduceMotion) {
      setIsReady(true)
      el.style.strokeDasharray = 'none'
      el.style.strokeDashoffset = '0'
      const t = window.setTimeout(() => onCompleteRef.current(), 900)
      return () => window.clearTimeout(t)
    }

    let cancelled = false
    let raf = 0

    setIsReady(false)
    el.style.strokeDashoffset = '99999'

    const run = async () => {
      let dashLen = 600
      try {
        await document.fonts.ready
        if (cancelled || !svgRef.current) return
        dashLen = await measureExactDashLength(svgRef.current)
      } catch {
        const w = el.getComputedTextLength?.() || INTRO_CONFIG.text.length * INTRO_CONFIG.fontSize * 0.55
        dashLen = Math.max(120, Math.ceil(w * 0.55))
      }

      if (cancelled || !textRef.current) return

      el.style.strokeDasharray = `${dashLen} ${dashLen + 200}`
      el.style.strokeDashoffset = String(dashLen)
      setIsReady(true)

      const start = performance.now()
      const { drawMs, holdMs } = INTRO_CONFIG

      const tick = (now: number) => {
        if (cancelled) return
        const elapsed = now - start

        if (elapsed <= drawMs) {
          const p = Math.min(1, elapsed / drawMs)
          el.style.strokeDashoffset = String(dashLen * (1 - p))
          raf = window.requestAnimationFrame(tick)
        } else if (elapsed <= drawMs + holdMs) {
          el.style.strokeDashoffset = '0'
          raf = window.requestAnimationFrame(tick)
        } else {
          el.style.strokeDashoffset = '0'
          onCompleteRef.current()
        }
      }

      // Start smoothly on the next frame so the first frame never flashes
      raf = window.requestAnimationFrame(() => {
        if (!cancelled) {
          raf = window.requestAnimationFrame(tick)
        }
      })
    }

    void run()

    return () => {
      cancelled = true
      if (raf) window.cancelAnimationFrame(raf)
    }
  }, [show, reduceMotion])

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          key="portfolio-welcome-intro"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.6, ease: [0.22, 1, 0.36, 1] } }}
          className="position-fixed top-0 start-0 w-100 h-100 d-flex align-items-center justify-content-center"
          style={{
            zIndex: 9999,
            background:
              'radial-gradient(ellipse 80% 60% at 50% -10%, rgba(240, 147, 251, 0.14), transparent), radial-gradient(ellipse 60% 50% at 80% 110%, rgba(245, 87, 108, 0.10), transparent), #0c0a0f',
          }}
        >
          <div className="w-100 px-4 text-center" style={{ maxWidth: 1120 }}>
            <svg
              ref={svgRef}
              width="1000"
              height="320"
              viewBox={`0 0 ${INTRO_CONFIG.vbW} ${INTRO_CONFIG.vbH}`}
              className="h-auto w-100"
              style={{
                maxWidth: '100%',
                display: 'block',
                margin: '0 auto',
                visibility: isReady ? 'visible' : 'hidden',
              }}
              role="img"
              aria-label={INTRO_CONFIG.text}
            >
              <defs>
                <linearGradient id={gradientId} x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#f093fb" />
                  <stop offset="100%" stopColor="#f5576c" />
                </linearGradient>
              </defs>
              <text
                ref={textRef}
                x="50%"
                y="50%"
                textAnchor="middle"
                dominantBaseline="middle"
                fill="none"
                stroke={`url(#${gradientId})`}
                strokeWidth="2.4"
                strokeLinejoin="round"
                strokeLinecap="round"
                fontSize={INTRO_CONFIG.fontSize}
                fontWeight="bold"
                fontFamily="Arial, Helvetica, sans-serif"
                letterSpacing="0.03em"
              >
                {INTRO_CONFIG.text}
              </text>
            </svg>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
