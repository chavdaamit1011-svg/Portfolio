import React from 'react'
import { Link } from 'react-router-dom'
import SEO from './SEO'
import { RetroTvError } from './ui/404-error-page'

export default function NotFound() {
  return (
    <div className="container py-4 text-center d-flex flex-column align-items-center justify-content-center" style={{ minHeight: '76vh' }}>
      <SEO
        title="404 Page Not Found | Amit Chavda"
        description="The requested page could not be found. Return to Amit Chavda's portfolio homepage."
        canonicalUrl="https://chavdaamit.in/"
      />
      <div style={{ transform: 'scale(0.85)', marginTop: '-2rem', marginBottom: '-1rem' }}>
        <RetroTvError errorCode="404" errorMessage="NOT FOUND" />
      </div>
      <p className="text-custom-muted mb-4 mx-auto fs-6" style={{ maxWidth: 440 }}>
        Sorry, the page you are looking for doesn&apos;t exist or has been moved.
      </p>
      <Link
        to="/"
        className="btn btn-cyan hero-liquid-btn rounded-pill px-4 py-3 fw-semibold text-decoration-none d-inline-flex align-items-center gap-2"
      >
        <i className="bi bi-house-door-fill"></i> Return to Homepage
      </Link>
    </div>
  )
}
