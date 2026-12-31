import React from 'react'
import { motion } from 'framer-motion'

interface MotionButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  children: React.ReactNode
  variant?: 'default' | 'primary' | 'danger' | 'ghost'
  className?: string
}

export default function MotionButton({
  children,
  variant = 'default',
  className = '',
  onClick,
  type = 'button',
  disabled,
  ...rest
}: MotionButtonProps) {
  const variantClass =
    variant === 'primary'
      ? 'clay-btn clay-btn-primary'
      : variant === 'danger'
      ? 'clay-btn clay-btn-danger'
      : variant === 'ghost'
      ? 'border-0 bg-transparent'
      : 'clay-btn'

  return (
    <motion.button
      type={type}
      disabled={disabled}
      onClick={onClick}
      whileHover={{ y: -2, scale: 1.02 }}
      whileTap={{ scale: 0.96, y: 0 }}
      transition={{ type: 'spring', stiffness: 420, damping: 24 }}
      className={`${variantClass} ${className}`}
      {...(rest as Record<string, unknown>)}
    >
      {children}
    </motion.button>
  )
}
