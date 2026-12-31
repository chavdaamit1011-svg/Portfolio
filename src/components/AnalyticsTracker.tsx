import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import {
  trackPageView,
  trackButtonClick,
  flushCurrentPageDuration,
} from '../utils/analytics'

function extractElementLabel(el: HTMLElement): string {
  const dataTrack = el.getAttribute('data-track')
  if (dataTrack) return dataTrack

  const ariaLabel = el.getAttribute('aria-label')
  if (ariaLabel && ariaLabel.trim()) return ariaLabel.trim()

  const title = el.getAttribute('title')
  if (title && title.trim()) return title.trim()

  const text = (el.innerText || el.textContent || '').trim().replace(/\s+/g, ' ')
  if (text) return text.slice(0, 60)

  const imgAlt = el.querySelector('img')?.getAttribute('alt')
  if (imgAlt) return imgAlt

  return el.tagName.toLowerCase() === 'a' ? 'Link' : 'Button'
}

function isAdminContext(): boolean {
  if (typeof window === 'undefined') return false
  const host = window.location.hostname.toLowerCase()
  return (
    host === 'admin.chavdaamit.in' ||
    host.startsWith('admin.') ||
    window.location.pathname.startsWith('/admin')
  )
}

export default function AnalyticsTracker() {
  const location = useLocation()

  // Track route changes & page duration
  useEffect(() => {
    if (isAdminContext()) return
    trackPageView(location.pathname)
  }, [location.pathname])

  // Periodic duration heartbeat & unload flushing
  useEffect(() => {
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        flushCurrentPageDuration()
      }
    }, 5000)

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        flushCurrentPageDuration()
      }
    }

    const handleBeforeUnload = () => {
      flushCurrentPageDuration()
    }

    document.addEventListener('visibilitychange', handleVisibilityChange)
    window.addEventListener('beforeunload', handleBeforeUnload)

    return () => {
      window.clearInterval(interval)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
      window.removeEventListener('beforeunload', handleBeforeUnload)
      flushCurrentPageDuration()
    }
  }, [])

  // Delegated global button/link click tracker
  useEffect(() => {
    const handleClick = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null
      if (!target) return

      // Ignore clicks inside Admin Panel or admin subdomain
      if (isAdminContext()) return

      const clickable = target.closest(
        'button, a, [role="button"], [data-track]'
      ) as HTMLElement | null
      if (!clickable) return

      const tag = clickable.tagName.toLowerCase()
      const href = clickable.getAttribute('href') || undefined
      const isDownload = clickable.hasAttribute('download')
      const isNav = Boolean(clickable.closest('header, nav'))

      let elementType = 'button'
      if (isDownload) elementType = 'download'
      else if (isNav) elementType = 'nav'
      else if (tag === 'a') elementType = 'link'

      const label = extractElementLabel(clickable)

      trackButtonClick({
        label,
        elementType,
        target: href,
        path: window.location.pathname,
      })
    }

    document.addEventListener('click', handleClick, true)
    return () => document.removeEventListener('click', handleClick, true)
  }, [])

  return null
}
