import React, { useState, useEffect } from 'react'
import { BrowserRouter as Router, Routes, Route, useLocation } from 'react-router-dom'
import { AnimatePresence, motion, MotionConfig } from 'framer-motion'
import Navbar from './components/Navbar'
import Hero from './components/Hero'
import Services from './components/Services'
import About from './components/About'
import Profile from './components/Profile'
import Projects from './components/Projects'
import Contact from './components/Contact'
import NotFound from './components/NotFound'
import Loader from './components/Loader'
import WelcomeIntro from './components/WelcomeIntro'
import AdminPanel from './components/AdminPanel'
import AnalyticsTracker from './components/AnalyticsTracker'

type ThemeMode = 'dark' | 'light'

const routeTransition = {
  initial: { opacity: 0, y: 14 },
  animate: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.36, ease: [0.22, 1, 0.36, 1] as const },
  },
  exit: {
    opacity: 0,
    y: -10,
    transition: { duration: 0.22, ease: [0.4, 0, 1, 1] as const },
  },
}

function ScrollToTop() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' })
  }, [pathname])
  return null
}

function HomePage() {
  return (
    <>
      <Hero />
      <Services />
    </>
  )
}

function checkIsAdminHost(): boolean {
  if (typeof window === 'undefined') return false
  const host = window.location.hostname.toLowerCase()
  return host === 'admin.chavdaamit.in' || host.startsWith('admin.')
}

function checkIsLocalHost(): boolean {
  if (typeof window === 'undefined') return false
  const host = window.location.hostname.toLowerCase()
  return host === 'localhost' || host === '127.0.0.1'
}

const KNOWN_ROUTES = new Set(['/', '/about', '/profile', '/services', '/projects', '/contact'])

function AppContent({ theme, toggleTheme }: { theme: ThemeMode; toggleTheme: () => void }) {
  const location = useLocation()
  const normalizedPath = location.pathname.length > 1 ? location.pathname.replace(/\/+$/, '') : location.pathname
  const isHomePage = normalizedPath === '/'
  const isNotFoundPage = !KNOWN_ROUTES.has(normalizedPath)
  const isAdminSubdomain = checkIsAdminHost()
  const isLocalAdminRoute = checkIsLocalHost() && location.pathname.startsWith('/admin')
  const isAdminPage = isAdminSubdomain || isLocalAdminRoute

  if (isAdminPage) {
    return (
      <>
        <ScrollToTop />
        <AnimatePresence mode="wait">
          <motion.div
            key="admin-route"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.28 }}
          >
            <AdminPanel />
          </motion.div>
        </AnimatePresence>
      </>
    )
  }

  return (
    <div className="min-vh-100 position-relative overflow-hidden">
      <ScrollToTop />
      {!isNotFoundPage && <Navbar theme={theme} toggleTheme={toggleTheme} />}
      <main style={{ paddingTop: isHomePage || isNotFoundPage ? '0px' : '65px' }}>
        <AnimatePresence mode="wait">
          <motion.div
            key={location.pathname}
            variants={routeTransition}
            initial="initial"
            animate="animate"
            exit="exit"
          >
            <Routes location={location}>
              <Route path="/" element={<HomePage />} />
              <Route path="/about" element={<About />} />
              <Route path="/profile" element={<Profile />} />
              <Route path="/services" element={<Services />} />
              <Route path="/projects" element={<Projects />} />
              <Route path="/contact" element={<Contact />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Footer */}
      <footer className="py-4 mt-5 bg-transparent">
        <div className="container text-center">
          <p className="text-custom-muted small mb-0">
            © {new Date().getFullYear()} <span className="brand-text fs-5 text-gradient-cyan-purple fw-bold">Chavda Amit.</span> All rights reserved.
          </p>
        </div>
      </footer>
    </div>
  )
}

export default function App() {
  const [theme, setTheme] = useState<ThemeMode>(() => {
    const saved = localStorage.getItem('portfolio_theme') as ThemeMode
    return saved === 'light' ? 'light' : 'dark'
  })
  const [showWelcome, setShowWelcome] = useState(() => {
    if (typeof window === 'undefined') return false
    const path = window.location.pathname
    if (checkIsAdminHost() || (checkIsLocalHost() && path.startsWith('/admin'))) return false
    const navEntries = performance.getEntriesByType?.('navigation') as PerformanceNavigationTiming[] | undefined
    const isReload = navEntries?.[0]?.type === 'reload'
    if (isReload) return false
    return path === '/' && sessionStorage.getItem('portfolio_welcome_shown') !== '1'
  })
  const [loading, setLoading] = useState(() => {
    if (typeof window === 'undefined') return false
    const path = window.location.pathname
    const navEntries = performance.getEntriesByType?.('navigation') as PerformanceNavigationTiming[] | undefined
    const isReload = navEntries?.[0]?.type === 'reload'
    if (checkIsAdminHost() || (checkIsLocalHost() && path.startsWith('/admin'))) return isReload
    return isReload || path !== '/' || sessionStorage.getItem('portfolio_welcome_shown') === '1'
  })

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
    document.documentElement.setAttribute('data-bs-theme', theme)
    localStorage.setItem('portfolio_theme', theme)
  }, [theme])

  useEffect(() => {
    if (!showWelcome) return
    const timer = setTimeout(() => {
      sessionStorage.setItem('portfolio_welcome_shown', '1')
      setShowWelcome(false)
    }, 6500)
    return () => clearTimeout(timer)
  }, [showWelcome])

  useEffect(() => {
    if (!loading) return
    const timer = setTimeout(() => {
      setLoading(false)
    }, 1200)
    return () => clearTimeout(timer)
  }, [loading])

  const handleWelcomeComplete = () => {
    sessionStorage.setItem('portfolio_welcome_shown', '1')
    setShowWelcome(false)
  }

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))
  }

  const isAdminSession =
    typeof window !== 'undefined' &&
    (checkIsAdminHost() || (checkIsLocalHost() && window.location.pathname.startsWith('/admin')))

  return (
    <MotionConfig reducedMotion="user">
      <Router>
        <AnalyticsTracker />
        <WelcomeIntro show={showWelcome} onComplete={handleWelcomeComplete} />
        <Loader loading={!showWelcome && loading} forceLight={isAdminSession} />
        <AppContent theme={theme} toggleTheme={toggleTheme} />
      </Router>
    </MotionConfig>
  )
}
