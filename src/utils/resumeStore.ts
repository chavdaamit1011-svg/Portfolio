import { useEffect, useState } from 'react'
import defaultResumePdf from '../assets/Amit-1.pdf.pdf'

export interface ManagedResume {
  fileName: string
  fileUrl: string
  updatedAt: string
}

const RESUME_STORAGE_KEY = 'portfolio_resume_v1'

export function getStoredResume(): ManagedResume {
  const fallback: ManagedResume = {
    fileName: 'Amit_Chavda_Resume.pdf',
    fileUrl: defaultResumePdf,
    updatedAt: '',
  }
  if (typeof window === 'undefined') return fallback
  try {
    const raw = localStorage.getItem(RESUME_STORAGE_KEY)
    if (!raw) return fallback
    const parsed = JSON.parse(raw) as Partial<ManagedResume>
    if (!parsed.fileUrl) return fallback
    return {
      fileName: parsed.fileName?.trim() || 'Amit_Chavda_Resume.pdf',
      fileUrl: parsed.fileUrl,
      updatedAt: parsed.updatedAt || '',
    }
  } catch {
    return fallback
  }
}

export function saveStoredResume(resume: ManagedResume) {
  if (typeof window === 'undefined') return
  try {
    localStorage.setItem(RESUME_STORAGE_KEY, JSON.stringify(resume))
    window.dispatchEvent(new CustomEvent('portfolio-resume-updated'))
  } catch {
    // Ignore quota error
  }

  // Sync with MongoDB API in background
  fetch('/api/content', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ section: 'resume', items: [resume] }),
  }).catch(() => {
    // Fallback cleanly to localStorage
  })
}

export function resetStoredResume() {
  if (typeof window === 'undefined') return
  localStorage.removeItem(RESUME_STORAGE_KEY)
  window.dispatchEvent(new CustomEvent('portfolio-resume-updated'))
  fetch('/api/content', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ section: 'resume', items: [] }),
  }).catch(() => {})
}

export async function fetchResumeFromMongo(): Promise<ManagedResume> {
  try {
    const res = await fetch('/api/content', { cache: 'no-store' })
    if (!res.ok) throw new Error('API unavailable')
    const json = (await res.json()) as { data?: { resume?: ManagedResume[] } }
    const remote = json?.data?.resume?.[0]
    if (remote?.fileUrl) {
      return {
        fileName: remote.fileName || 'Amit_Chavda_Resume.pdf',
        fileUrl: remote.fileUrl,
        updatedAt: remote.updatedAt || '',
      }
    }
  } catch {
    // Fallback cleanly
  }
  return getStoredResume()
}

export function useActiveResume(): ManagedResume {
  const [resume, setResume] = useState<ManagedResume>(() => getStoredResume())

  useEffect(() => {
    let active = true
    const syncLocal = () => setResume(getStoredResume())
    window.addEventListener('portfolio-resume-updated', syncLocal)
    window.addEventListener('storage', syncLocal)

    fetchResumeFromMongo().then((remote) => {
      if (active) setResume(remote)
    })

    return () => {
      active = false
      window.removeEventListener('portfolio-resume-updated', syncLocal)
      window.removeEventListener('storage', syncLocal)
    }
  }, [])

  return resume
}
