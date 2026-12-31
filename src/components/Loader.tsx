import React from 'react'

interface LoaderProps {
  loading: boolean
  forceLight?: boolean
}

export default function Loader({ loading, forceLight = false }: LoaderProps) {
  if (!loading) return null

  return (
    <div className={`loader-overlay${forceLight ? ' loader-overlay--light' : ''}`}>
      <div className="loader">
        <div className="load-inner load-one"></div>
        <div className="load-inner load-two"></div>
        <div className="load-inner load-three"></div>
        <span className="text">Loading...</span>
      </div>
    </div>
  )
}
