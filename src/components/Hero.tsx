import React, { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import SEO from './SEO'
import MagneticButton from './MagneticButton'
import EyeFollowButton from './EyeFollowButton'
import resumePdf from '../assets/Amit-1.pdf.pdf'

const phrases = [
  'Full Stack Web Developer',
  'Best Next.js & React Expert',
  'Freelance Web Developer',
  'MERN Stack Developer',
]

export default function Hero() {
  const [text, setText] = useState('')
  const [phraseIndex, setPhraseIndex] = useState(0)
  const [isDeleting, setIsDeleting] = useState(false)
  const [typingSpeed, setTypingSpeed] = useState(120)

  useEffect(() => {
    const currentPhrase = phrases[phraseIndex]

    const handleTyping = () => {
      if (isDeleting) {
        setText(currentPhrase.substring(0, text.length - 1))
        setTypingSpeed(40)
      } else {
        setText(currentPhrase.substring(0, text.length + 1))
        setTypingSpeed(100)
      }

      if (!isDeleting && text === currentPhrase) {
        setTypingSpeed(2000)
        setIsDeleting(true)
      } else if (isDeleting && text === '') {
        setIsDeleting(false)
        setPhraseIndex((prev) => (prev + 1) % phrases.length)
        setTypingSpeed(300)
      }
    }

    const timer = setTimeout(handleTyping, typingSpeed)
    return () => clearTimeout(timer)
  }, [text, isDeleting, phraseIndex, typingSpeed])

  return (
    <section
      id="home"
      className="position-relative d-flex align-items-center justify-content-center min-vh-100 text-center px-3 overflow-hidden"
      style={{ paddingTop: '100px', paddingBottom: '60px' }}
    >
      <SEO 
        title="Amit Chavda | MERN Stack Developer & Web Developer in Ahmedabad"
        description="Amit Chavda is a MERN Stack Developer and Full Stack Web Developer based in Ahmedabad, Gujarat. Specializing in React.js, Next.js, Node.js, Express, and MongoDB applications."
        keywords="Amit Chavda, MERN Stack Developer Ahmedabad, Full Stack Developer Ahmedabad, React Developer Ahmedabad, Node.js Developer Ahmedabad, Web Developer Ahmedabad"
        canonicalUrl="https://chavdaamit.in/"
      />

      <div className="bg-ambient-light" style={{ top: '20%', left: '50%', transform: 'translate(-50%, -50%)', pointerEvents: 'none' }}></div>

      <div className="container position-relative z-1 max-w-4xl mx-auto d-flex flex-column align-items-center justify-content-center text-center">
        {/* Availability Badge highlighting Full-Time Roles & Projects */}
        <span className="badge rounded-pill bg-cyan bg-opacity-10 text-cyan border border-cyan border-opacity-20 px-3.5 py-2 mb-3 small fw-semibold d-inline-flex align-items-center gap-2">
          <span className="pulse-dot-cyan"></span> Open for Full-Time Roles & Projects
        </span>

        <p className="text-custom-muted fs-5 mb-2 font-medium text-center w-100">Hello, I'm</p>

        <h1 className="display-2 hero-name-text text-custom-heading mb-3 text-center w-100">
          CHAVDA <span className="text-gradient-cyan-purple">AMIT</span>
        </h1>

        <div className="fs-3 text-custom-heading font-medium mb-3 min-h-12 d-flex align-items-center justify-content-center text-center w-100">
          <span>{text}</span>
          <span className="typing-cursor"></span>
        </div>

        <p className="text-custom-muted fs-6 mb-4 mx-auto lh-base" style={{ maxWidth: '640px' }}>
          MERN Stack & Full Stack Web Developer based in Ahmedabad, Gujarat. Building high-performance React.js, Next.js, Node.js, and AI-driven web applications.
        </p>

        {/* Perfectly Balanced Symmetrical Center Aligned Buttons Trio with Glossy Black Venom Magnetic Effect */}
        <div className="d-flex flex-wrap justify-content-center align-items-center gap-3 mt-3 mb-4 w-100 mx-auto">
          <MagneticButton strength={0.22} blobColor="#0a0b0e">
            <Link
              to="/projects"
              data-track="Hero - View My Work"
              className="rounded-pill px-4 py-3 fs-6 fw-semibold position-relative z-2 d-inline-flex align-items-center justify-content-center text-white text-decoration-none"
              style={{
                minWidth: '165px',
                background: 'linear-gradient(180deg, #2b2f38 0%, #0d0f13 48%, #020304 100%)',
                border: '1px solid rgba(255,255,255,0.18)',
                boxShadow: '0 14px 28px -8px rgba(0,0,0,0.45), inset 0 2px 3px rgba(255,255,255,0.32), inset 0 -4px 8px rgba(0,0,0,0.6)',
              }}
            >
              View My Work
            </Link>
          </MagneticButton>
          <MagneticButton strength={0.22} blobColor="#0a0b0e">
            <EyeFollowButton
              to="/contact"
              text="Contact Me"
              dataTrack="Hero - Contact Me"
              buttonColor="linear-gradient(180deg, #2b2f38 0%, #0d0f13 48%, #020304 100%)"
              textColor="#ffffff"
              eyeColor="#ffffff"
              pupilColor="#0a0b0e"
              eyeCount={2}
              eyeSize={28}
              pupilSize={11}
              eyeGap={4}
              range={6}
              blinking
            />
          </MagneticButton>
          <MagneticButton strength={0.22} blobColor="#0a0b0e" className="d-none d-md-inline-flex">
            <a
              href={resumePdf}
              download="Amit_Chavda_Resume.pdf"
              target="_blank"
              rel="noopener noreferrer"
              data-track="Hero - Download Resume"
              className="rounded-pill px-4 py-3 fs-6 fw-semibold position-relative z-2 d-inline-flex align-items-center justify-content-center gap-2 text-white text-decoration-none"
              style={{
                minWidth: '185px',
                background: 'linear-gradient(180deg, #2b2f38 0%, #0d0f13 48%, #020304 100%)',
                border: '1px solid rgba(255,255,255,0.18)',
                boxShadow: '0 14px 28px -8px rgba(0,0,0,0.45), inset 0 2px 3px rgba(255,255,255,0.32), inset 0 -4px 8px rgba(0,0,0,0.6)',
              }}
            >
              <i className="bi bi-download"></i> Download Resume
            </a>
          </MagneticButton>
        </div>

        {/* Hero Social Icon Bar */}
        <div className="d-flex justify-content-center align-items-center gap-3 mt-3 position-relative z-2 w-100 mx-auto">
          <a
            href="https://github.com/chavdaamit1011-svg"
            target="_blank"
            rel="noopener noreferrer"
            className="custom-card p-3 text-custom-heading text-decoration-none d-flex align-items-center justify-content-center rounded-circle"
            style={{ width: '44px', height: '44px' }}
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
            style={{ width: '44px', height: '44px' }}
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
            style={{ width: '44px', height: '44px' }}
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
            style={{ width: '44px', height: '44px' }}
            aria-label="WhatsApp"
            title="WhatsApp"
          >
            <i className="bi bi-whatsapp fs-5 text-whatsapp"></i>
          </a>
        </div>
      </div>
    </section>
  )
}
