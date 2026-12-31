import React, { useEffect } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { AlertTriangle, Trash2, LogOut, Ban, ShieldAlert } from 'lucide-react'

export type ConfirmTone = 'danger' | 'warning' | 'primary'

export interface ConfirmModalState {
  open: boolean
  title: string
  message: string
  confirmLabel?: string
  cancelLabel?: string
  tone?: ConfirmTone
  icon?: 'trash' | 'logout' | 'block' | 'alert'
  onConfirm: () => void
}

interface ConfirmModalProps {
  state: ConfirmModalState | null
  onClose: () => void
}

const TONE_STYLES: Record<
  ConfirmTone,
  { iconBg: string; iconColor: string; btnBg: string; btnShadow: string }
> = {
  danger: {
    iconBg: 'linear-gradient(145deg, #fee2e2, #fecaca)',
    iconColor: '#dc2626',
    btnBg: 'linear-gradient(145deg, #ef4444, #dc2626)',
    btnShadow: '0 10px 22px -6px rgba(220,38,38,0.45)',
  },
  warning: {
    iconBg: 'linear-gradient(145deg, #fef3c7, #fde68a)',
    iconColor: '#b45309',
    btnBg: 'linear-gradient(145deg, #f59e0b, #d97706)',
    btnShadow: '0 10px 22px -6px rgba(217,119,6,0.4)',
  },
  primary: {
    iconBg: 'linear-gradient(145deg, #eff6ff, #dbeafe)',
    iconColor: '#2563eb',
    btnBg: 'linear-gradient(145deg, #2563eb, #1d4ed8)',
    btnShadow: '0 10px 22px -6px rgba(37,99,235,0.45)',
  },
}

export default function ConfirmModal({ state, onClose }: ConfirmModalProps) {
  const isOpen = Boolean(state?.open)

  useEffect(() => {
    if (!isOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [isOpen, onClose])

  const tone = state?.tone || 'danger'
  const styles = TONE_STYLES[tone]

  const renderIcon = () => {
    switch (state?.icon) {
      case 'logout':
        return <LogOut size={24} />
      case 'block':
        return <Ban size={24} />
      case 'alert':
        return <ShieldAlert size={24} />
      case 'trash':
      default:
        return tone === 'warning' ? <AlertTriangle size={24} /> : <Trash2 size={24} />
    }
  }

  return (
    <AnimatePresence>
      {isOpen && state && (
        <motion.div
          key="confirm-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onClick={onClose}
          className="position-fixed top-0 start-0 w-100 h-100 d-flex align-items-center justify-content-center p-3"
          style={{
            zIndex: 99990,
            background: 'rgba(15, 23, 42, 0.38)',
            backdropFilter: 'blur(6px)',
          }}
        >
          <motion.div
            key="confirm-card"
            initial={{ opacity: 0, scale: 0.92, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 8 }}
            transition={{ type: 'spring', stiffness: 360, damping: 26 }}
            onClick={(e) => e.stopPropagation()}
            className="p-4 text-center w-100"
            style={{
              maxWidth: 400,
              borderRadius: 24,
              background: '#ffffff',
              border: '1px solid rgba(226,232,240,0.95)',
              boxShadow: '0 28px 60px -18px rgba(15,23,42,0.28), inset 0 2px 3px rgba(255,255,255,0.95)',
            }}
          >
            <div
              className="mx-auto mb-3 d-flex align-items-center justify-content-center rounded-4"
              style={{
                width: 56,
                height: 56,
                background: styles.iconBg,
                color: styles.iconColor,
                boxShadow: 'inset 0 2px 4px rgba(255,255,255,0.85)',
              }}
            >
              {renderIcon()}
            </div>

            <h5 className="fw-bold mb-2" style={{ color: '#0f172a', letterSpacing: '-0.02em' }}>
              {state.title}
            </h5>
            <p className="small mb-4" style={{ color: '#64748b', lineHeight: 1.55 }}>
              {state.message}
            </p>

            <div className="d-flex align-items-center justify-content-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="flex-grow-1 border-0 py-2.5 px-3 rounded-pill fw-semibold small"
                style={{
                  background: '#f1f5f9',
                  color: '#334155',
                  cursor: 'pointer',
                  transition: 'background 0.16s ease',
                }}
              >
                {state.cancelLabel || 'Cancel'}
              </button>
              <button
                type="button"
                onClick={() => {
                  const fn = state.onConfirm
                  onClose()
                  fn()
                }}
                className="flex-grow-1 border-0 py-2.5 px-3 rounded-pill fw-semibold small"
                style={{
                  background: styles.btnBg,
                  color: '#ffffff',
                  boxShadow: styles.btnShadow,
                  cursor: 'pointer',
                  transition: 'transform 0.12s ease',
                }}
              >
                {state.confirmLabel || 'Confirm'}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
