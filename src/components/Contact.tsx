import React, { useState, useEffect, useRef } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import lottie from 'lottie-web'
import SEO from './SEO'
import ScrollReveal from './ScrollReveal'
import BorderGlow from './BorderGlow'
import successAnimation from '../assets/success-animation.json'

function SuccessLottie() {
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    const anim = lottie.loadAnimation({
      container: el,
      renderer: 'svg',
      loop: false,
      autoplay: true,
      animationData: successAnimation,
    })
    return () => {
      anim.destroy()
    }
  }, [])

  return (
    <div
      ref={containerRef}
      style={{ width: 120, height: 120 }}
      className="mb-1"
      aria-label="Success animation"
    />
  )
}

export default function Contact() {
  const [formData, setFormData] = useState({ name: '', email: '', message: '' })
  const [sending, setSending] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMsg('')

    const trimmedName = formData.name.trim()
    const trimmedEmail = formData.email.trim().toLowerCase()
    const trimmedMessage = formData.message.trim()

    // Strict Input Schema Validation
    if (trimmedName.length < 2 || trimmedName.length > 100) {
      setErrorMsg('Please enter a valid name (2-100 characters).')
      return
    }

    const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/
    if (!emailRegex.test(trimmedEmail) || trimmedEmail.length > 120) {
      setErrorMsg('Please enter a valid email address.')
      return
    }

    if (trimmedMessage.length < 5 || trimmedMessage.length > 2000) {
      setErrorMsg('Please enter a message between 5 and 2000 characters.')
      return
    }

    setSending(true)
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: trimmedName,
          email: trimmedEmail,
          message: trimmedMessage,
        }),
      })
      const data = (await res.json().catch(() => ({}))) as { error?: string }
      if (!res.ok) {
        setErrorMsg(data.error || 'Could not send your message. Please try again.')
        return
      }

      setSubmitted(true)
      setFormData({ name: '', email: '', message: '' })
      setTimeout(() => {
        setSubmitted(false)
      }, 3800)
    } catch {
      setErrorMsg('Network error. Please try again or reach out via email.')
    } finally {
      setSending(false)
    }
  }

  return (
    <section id="contact" className="py-4 position-relative">
      <SEO 
        title="Contact Amit Chavda | Web & Full Stack Developer"
        description="Contact Amit Chavda for freelance web development projects, full-stack MERN applications, or software engineering job opportunities in Ahmedabad."
        keywords="Contact Amit Chavda, Hire MERN Developer Ahmedabad, Hire React Developer Ahmedabad, Freelance Web Developer Ahmedabad"
        canonicalUrl="https://chavdaamit.in/contact"
      />
      <div className="container py-2 max-w-6xl mx-auto">
        {/* Section Heading */}
        <ScrollReveal className="text-center mb-4">
          <h2 className="section-title">
            <i className="bi bi-envelope-fill me-2 text-cyan"></i> Contact
          </h2>
          <div className="section-title-underline"></div>
        </ScrollReveal>

        {/* Top Header Text Banner */}
        <ScrollReveal delay={0.05} className="mb-4 text-center text-md-start">
          <span className="badge-connect-pill mb-3 d-inline-flex align-items-center gap-2 px-3 py-1.5 rounded-pill small fw-semibold text-cyan bg-cyan bg-opacity-10 border border-cyan border-opacity-20">
            <span className="pulse-dot-cyan"></span> Open for Full-Time Opportunities & Projects
          </span>

          <h3 className="fs-2 fw-bold text-custom-heading mb-2" style={{ fontFamily: "'Outfit', 'Syne', sans-serif" }}>
            Let's talk about everything!
          </h3>

          <p className="text-custom-muted mb-4 fs-6 lh-base mx-auto mx-md-0" style={{ maxWidth: '620px' }}>
            Feel free to reach out to me for web development projects, freelance inquiries, or software engineering job opportunities.
          </p>
        </ScrollReveal>

        {/* 2-Column Row starting EXACTLY at Location Card & Contact Form Card */}
        <div className="row g-4 g-lg-5 align-items-start">
          {/* Left Column: Location, Email, Phone Cards + Social Icons */}
          <ScrollReveal delay={0.08} className="col-lg-5 mb-4 mb-lg-0">
            <div className="d-flex flex-column gap-3 mb-4">
              {/* Location Card */}
              <BorderGlow
                className="p-3"
                borderRadius={16}
                edgeSensitivity={30}
                glowRadius={30}
                glowIntensity={1.1}
                colors={['#00d2ff', '#a855f7', '#38bdf8']}
              >
                <div className="d-flex align-items-center gap-3">
                  <div className="contact-icon-wrapper rounded-circle d-flex align-items-center justify-content-center text-primary bg-primary bg-opacity-10">
                    <i className="bi bi-geo-alt-fill fs-5"></i>
                  </div>
                  <div>
                    <h5 className="fs-6 fw-bold text-custom-heading mb-1">Location</h5>
                    <p className="text-custom-muted small mb-0">Naroda, Ahmedabad, Gujarat - 382340</p>
                  </div>
                </div>
              </BorderGlow>

              {/* Email Card */}
              <BorderGlow
                className="p-3"
                borderRadius={16}
                edgeSensitivity={30}
                glowRadius={30}
                glowIntensity={1.1}
                colors={['#00d2ff', '#a855f7', '#38bdf8']}
              >
                <div className="d-flex align-items-center gap-3">
                  <div className="contact-icon-wrapper rounded-circle d-flex align-items-center justify-content-center text-primary bg-primary bg-opacity-10">
                    <i className="bi bi-envelope-fill fs-5"></i>
                  </div>
                  <div>
                    <h5 className="fs-6 fw-bold text-custom-heading mb-1">Email</h5>
                    <a href="mailto:chavdaamit1011@gmail.com" className="text-custom-muted small text-decoration-none hover-white mb-0 text-break d-block">
                      chavdaamit1011@gmail.com
                    </a>
                  </div>
                </div>
              </BorderGlow>

              {/* Phone Card */}
              <BorderGlow
                className="p-3"
                borderRadius={16}
                edgeSensitivity={30}
                glowRadius={30}
                glowIntensity={1.1}
                colors={['#00d2ff', '#a855f7', '#38bdf8']}
              >
                <div className="d-flex align-items-center gap-3">
                  <div className="contact-icon-wrapper rounded-circle d-flex align-items-center justify-content-center text-primary bg-primary bg-opacity-10">
                    <i className="bi bi-telephone-fill fs-5"></i>
                  </div>
                  <div>
                    <h5 className="fs-6 fw-bold text-custom-heading mb-1">Phone</h5>
                    <a href="tel:+919998320342" className="text-custom-muted small text-decoration-none hover-white mb-0">
                      +91-9998320342
                    </a>
                  </div>
                </div>
              </BorderGlow>
            </div>

            {/* Social Links (GitHub, LinkedIn, Instagram, WhatsApp) */}
            <div className="d-flex justify-content-center justify-content-md-start align-items-center gap-3">
              <a
                href="https://github.com/chavdaamit1011-svg"
                target="_blank"
                rel="noopener noreferrer"
                className="custom-card p-3 text-custom-heading text-decoration-none d-flex align-items-center justify-content-center rounded-circle"
                style={{ width: '45px', height: '45px' }}
                aria-label="GitHub"
                title="GitHub"
              >
                <i className="bi bi-github fs-5 text-github"></i>
              </a>
              <a
                href="https://www.linkedin.com/in/amit-chavda-9ab181355/"
                target="_blank"
                rel="noopener noreferrer"
                className="custom-card p-3 text-custom-heading text-decoration-none d-flex align-items-center justify-content-center rounded-circle"
                style={{ width: '45px', height: '45px' }}
                aria-label="LinkedIn"
                title="LinkedIn"
              >
                <i className="bi bi-linkedin fs-5 text-linkedin"></i>
              </a>
              <a
                href="https://www.instagram.com/chavda_amit_111/"
                target="_blank"
                rel="noopener noreferrer"
                className="custom-card p-3 text-custom-heading text-decoration-none d-flex align-items-center justify-content-center rounded-circle"
                style={{ width: '45px', height: '45px' }}
                aria-label="Instagram"
                title="Instagram"
              >
                <i className="bi bi-instagram fs-5 text-instagram"></i>
              </a>
              <a
                href="https://wa.me/919998320342"
                target="_blank"
                rel="noopener noreferrer"
                className="custom-card p-3 text-custom-heading text-decoration-none d-flex align-items-center justify-content-center rounded-circle"
                style={{ width: '45px', height: '45px' }}
                aria-label="WhatsApp"
                title="WhatsApp"
              >
                <i className="bi bi-whatsapp fs-5 text-whatsapp"></i>
              </a>
            </div>
          </ScrollReveal>

          {/* Right Column: Compact Contact Form Card starting ALIGNED with Location Card */}
          <ScrollReveal delay={0.14} className="col-lg-7">
            <BorderGlow
              className="p-4 p-md-4 position-relative overflow-hidden"
              borderRadius={18}
              edgeSensitivity={35}
              glowRadius={35}
              glowIntensity={1.2}
              colors={['#00d2ff', '#a855f7', '#38bdf8']}
            >
              {/* Form / Full-Card Animated Thank You State */}
              <div style={{ minHeight: '286px' }} className="d-flex flex-column justify-content-center">
                <AnimatePresence mode="wait">
                  {submitted ? (
                    <motion.div
                      key="contact-thankyou"
                      initial={{ opacity: 0, scale: 0.92, y: 12 }}
                      animate={{ opacity: 1, scale: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.96, y: -10 }}
                      transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
                      className="d-flex flex-column align-items-center justify-content-center text-center py-4 px-2 position-relative"
                    >
                      {/* Lottie Success Animation */}
                      <SuccessLottie />

                      <motion.h4
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.35, delay: 0.24 }}
                        className="fs-3 fw-bold text-custom-heading mb-2"
                        style={{ fontFamily: "'Outfit', 'Syne', sans-serif" }}
                      >
                        Thank You!
                      </motion.h4>

                      <motion.p
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.35, delay: 0.34 }}
                        className="text-custom-muted mb-4"
                        style={{ maxWidth: '340px', fontSize: '0.95rem', lineHeight: 1.55 }}
                      >
                        Your message has been sent successfully. I&apos;ll get back to you soon!
                      </motion.p>

                      {/* Auto-reset progress indicator */}
                      <div
                        className="rounded-pill overflow-hidden"
                        style={{
                          width: '160px',
                          height: '4px',
                          background: 'rgba(16, 185, 129, 0.16)',
                        }}
                      >
                        <motion.div
                          initial={{ scaleX: 1 }}
                          animate={{ scaleX: 0 }}
                          transition={{ duration: 3.7, ease: 'linear' }}
                          style={{
                            width: '100%',
                            height: '100%',
                            transformOrigin: 'left center',
                            background: 'linear-gradient(90deg, #10b981, #06b6d4)',
                          }}
                        />
                      </div>
                    </motion.div>
                  ) : (
                    <motion.div
                      key="contact-form"
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -10 }}
                      transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                    >
                      {/* Form Header */}
                      <div className="d-flex align-items-center gap-3 mb-3">
                        <div className="rounded-circle p-2 bg-primary bg-opacity-10 text-primary d-flex align-items-center justify-content-center" style={{ width: '42px', height: '42px' }}>
                          <i className="bi bi-send-fill fs-6"></i>
                        </div>
                        <h4 className="fs-5 fw-bold text-custom-heading mb-0">Send me a message</h4>
                      </div>

                      {errorMsg && (
                        <div className="alert alert-danger py-2 px-3 mb-3 small" role="alert">
                          {errorMsg}
                        </div>
                      )}

                      <form onSubmit={handleSubmit}>
                        <div className="row g-3 mb-3">
                          <div className="col-md-6">
                            <div className="contact-input-group">
                              <i className="bi bi-person contact-input-icon"></i>
                              <input
                                type="text"
                                required
                                minLength={2}
                                maxLength={100}
                                placeholder="Your Name"
                                value={formData.name}
                                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                className="form-control contact-input-field"
                              />
                            </div>
                          </div>
                          <div className="col-md-6">
                            <div className="contact-input-group">
                              <i className="bi bi-envelope contact-input-icon"></i>
                              <input
                                type="email"
                                required
                                maxLength={120}
                                pattern="[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$"
                                placeholder="Your Email"
                                value={formData.email}
                                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                                className="form-control contact-input-field"
                              />
                            </div>
                          </div>
                        </div>

                        <div className="mb-3">
                          <div className="contact-input-group align-items-start">
                            <i className="bi bi-chat-text contact-input-icon pt-2"></i>
                            <textarea
                              rows={3}
                              required
                              minLength={5}
                              maxLength={2000}
                              placeholder="Your Message"
                              value={formData.message}
                              onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                              className="form-control contact-input-field"
                              style={{ paddingTop: '0.65rem' }}
                            ></textarea>
                          </div>
                        </div>

                        <button
                          type="submit"
                          disabled={sending}
                          className="btn btn-primary-gradient btn-md rounded-pill w-100 py-2.5 fs-6 fw-bold d-flex align-items-center justify-content-center gap-2"
                        >
                          <i className={`bi ${sending ? 'bi-hourglass-split' : 'bi-send-fill'}`}></i>{' '}
                          {sending ? 'Sending...' : 'Send Message'}
                        </button>
                      </form>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </BorderGlow>
          </ScrollReveal>
        </div>
      </div>
    </section>
  )
}
