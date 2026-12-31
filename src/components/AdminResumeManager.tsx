import React, { useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { FileText, Upload, ExternalLink, RotateCcw, Check, Download } from 'lucide-react'
import {
  getStoredResume,
  saveStoredResume,
  resetStoredResume,
  type ManagedResume,
} from '../utils/resumeStore'
import { fileToDataUrl } from '../utils/portfolioContent'
import { validatePdfFile } from '../utils/fileValidation'
import MotionButton from './MotionButton'
import type { ConfirmModalState } from './ConfirmModal'

interface AdminResumeManagerProps {
  onToast: (msg: string) => void
  onConfirm: (cfg: Omit<ConfirmModalState, 'open'>) => void
}

export default function AdminResumeManager({ onToast, onConfirm }: AdminResumeManagerProps) {
  const [resume, setResume] = useState<ManagedResume>(() => getStoredResume())
  const [fileNameInput, setFileNameInput] = useState(resume.fileName)
  const [urlInput, setUrlInput] = useState(resume.fileUrl.startsWith('data:') ? '' : resume.fileUrl)
  const fileRef = useRef<HTMLInputElement>(null)

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const check = await validatePdfFile(file)
    if (!check.valid) {
      onToast(check.error || 'Invalid PDF file')
      e.target.value = ''
      return
    }
    try {
      const dataUrl = await fileToDataUrl(file)
      const updated: ManagedResume = {
        fileName: fileNameInput.trim() || file.name || 'Amit_Chavda_Resume.pdf',
        fileUrl: dataUrl,
        updatedAt: new Date().toISOString(),
      }
      saveStoredResume(updated)
      setResume(updated)
      setUrlInput('')
      onToast('Resume uploaded! Portfolio download updated.')
    } catch {
      onToast('Failed to read PDF file')
    }
    e.target.value = ''
  }

  const handleSaveUrl = (e: React.FormEvent) => {
    e.preventDefault()
    if (!urlInput.trim()) return
    const updated: ManagedResume = {
      fileName: fileNameInput.trim() || 'Amit_Chavda_Resume.pdf',
      fileUrl: urlInput.trim(),
      updatedAt: new Date().toISOString(),
    }
    saveStoredResume(updated)
    setResume(updated)
    onToast('Resume URL saved! Portfolio download updated.')
  }

  const handleReset = () => {
    resetStoredResume()
    const def = getStoredResume()
    setResume(def)
    setFileNameInput(def.fileName)
    setUrlInput('')
    onToast('Reset to default portfolio resume')
  }

  return (
    <motion.div
      key="resume-tab"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
      className="d-flex flex-column gap-4"
    >
      {/* Current Active Resume Card */}
      <div className="clay-card p-4 d-flex flex-wrap align-items-center justify-content-between gap-3">
        <div className="d-flex align-items-center gap-3">
          <div
            className="clay-icon flex-shrink-0"
            style={{ width: 54, height: 54, background: 'linear-gradient(145deg, #eff6ff, #dbeafe)', color: '#2563eb' }}
          >
            <FileText size={24} />
          </div>
          <div>
            <div className="fw-bold fs-6" style={{ color: '#0f172a' }}>{resume.fileName}</div>
            <div className="small" style={{ color: '#64748b' }}>
              {resume.updatedAt
                ? `Updated ${new Date(resume.updatedAt).toLocaleString()}`
                : 'Currently using default portfolio PDF'}
            </div>
          </div>
        </div>

        <div className="d-flex flex-wrap gap-2">
          <a href={resume.fileUrl} target="_blank" rel="noopener noreferrer" className="text-decoration-none">
            <MotionButton>
              <ExternalLink size={15} /> Preview
            </MotionButton>
          </a>
          <a href={resume.fileUrl} download={resume.fileName} className="text-decoration-none">
            <MotionButton variant="primary">
              <Download size={15} /> Download
            </MotionButton>
          </a>
          <MotionButton
            variant="danger"
            onClick={() =>
              onConfirm({
                title: 'Reset resume to default?',
                message: 'Your custom uploaded resume PDF will be removed and replaced with the default portfolio PDF.',
                confirmLabel: 'Reset Default',
                tone: 'danger',
                icon: 'trash',
                onConfirm: handleReset,
              })
            }
          >
            <RotateCcw size={15} /> Reset Default
          </MotionButton>
        </div>
      </div>

      {/* Upload / Update Form */}
      <div className="clay-card p-4">
        <h5 className="fw-bold mb-1" style={{ color: '#0f172a' }}>Update Portfolio Resume</h5>
        <p className="small mb-4" style={{ color: '#64748b' }}>
          Jo bhi PDF resume yaha upload ya link karoge, wahi pure portfolio ke <strong>Download Resume</strong> button se download hoga.
        </p>

        <div className="row g-3">
          <div className="col-md-6">
            <label className="form-label fw-semibold small" style={{ color: '#334155' }}>
              Download File Name
            </label>
            <input
              type="text"
              value={fileNameInput}
              onChange={(e) => setFileNameInput(e.target.value)}
              placeholder="Amit_Chavda_Resume.pdf"
              className="clay-input w-100 px-3 py-2 small"
            />
          </div>

          <div className="col-md-6 d-flex flex-column justify-content-end">
            <input ref={fileRef} type="file" accept="application/pdf" onChange={handleFileUpload} className="d-none" />
            <MotionButton type="button" variant="primary" onClick={() => fileRef.current?.click()} className="py-2">
              <Upload size={15} /> Upload New PDF Resume
            </MotionButton>
          </div>
        </div>

        <form onSubmit={handleSaveUrl} className="row g-3 mt-2 pt-3" style={{ borderTop: '1px solid rgba(148,163,184,0.16)' }}>
          <div className="col-md-9">
            <label className="form-label fw-semibold small" style={{ color: '#334155' }}>
              Or Paste Hosted PDF URL
            </label>
            <input
              type="url"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="https://example.com/Amit_Chavda_Resume.pdf"
              className="clay-input w-100 px-3 py-2 small"
            />
          </div>
          <div className="col-md-3 d-flex align-items-end">
            <MotionButton type="submit" className="w-100 py-2">
              <Check size={15} /> Save URL
            </MotionButton>
          </div>
        </form>
      </div>
    </motion.div>
  )
}
