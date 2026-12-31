import React, { useState, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Plus,
  Trash2,
  Pencil,
  Upload,
  X,
  ExternalLink,
  Check,
  Briefcase,
  GraduationCap,
  Award,
  FolderGit2,
  Code2,
  FileText,
} from 'lucide-react'
import {
  type ContentSectionKey,
  type PortfolioContentStore,
  type ManagedProject,
  type ManagedSkill,
  type ManagedCertificate,
  type ManagedExperience,
  type ManagedEducation,
  makeContentId,
  fileToDataUrl,
  compressImageFile,
} from '../utils/portfolioContent'
import { validateImageFile, validatePdfFile } from '../utils/fileValidation'
import MotionButton from './MotionButton'
import type { ConfirmModalState } from './ConfirmModal'

function isPdfMediaUrl(url: string): boolean {
  if (!url) return false
  const lower = url.toLowerCase()
  return lower.startsWith('data:application/pdf') || /\.pdf(\?.*|#.*)?$/.test(lower)
}

interface AdminContentManagerProps {
  section: ContentSectionKey
  content: PortfolioContentStore
  onUpdate: <K extends ContentSectionKey>(section: K, items: PortfolioContentStore[K]) => void
  onToast: (msg: string) => void
  onConfirm: (cfg: Omit<ConfirmModalState, 'open'>) => void
}

function ImageLogoPicker({
  label,
  value,
  onChange,
  onError,
  allowPdf = false,
}: {
  label: string
  value: string
  onChange: (val: string) => void
  onError?: (msg: string) => void
  allowPdf?: boolean
}) {
  const inputRef = useRef<HTMLInputElement>(null)

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    const isPdf = file.type.toLowerCase() === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')
    if (isPdf && allowPdf) {
      const check = await validatePdfFile(file)
      if (!check.valid) {
        onError?.(check.error || 'Invalid PDF file')
        e.target.value = ''
        return
      }
    } else {
      const check = await validateImageFile(file)
      if (!check.valid) {
        onError?.(
          allowPdf
            ? 'Only PNG, JPG, WEBP, GIF images or valid PDF files are allowed.'
            : check.error || 'Invalid image file'
        )
        e.target.value = ''
        return
      }
    }

    try {
      const dataUrl = isPdf
        ? await fileToDataUrl(file)
        : await compressImageFile(file)
      onChange(dataUrl)
    } catch {
      onError?.('Failed to read file')
    }
    e.target.value = ''
  }

  const isPdfValue = isPdfMediaUrl(value)

  return (
    <div className="d-flex flex-column gap-2">
      <label className="form-label fw-semibold small mb-0" style={{ color: '#334155' }}>
        {label}
      </label>
      <div className="d-flex flex-wrap align-items-center gap-2">
        {value ? (
          <div
            className="position-relative d-inline-flex align-items-center justify-content-center"
            style={{
              width: 56,
              height: 56,
              borderRadius: 16,
              background: isPdfValue ? '#fef2f2' : '#ffffff',
              border: isPdfValue ? '1px solid #fecaca' : '1px solid #e2e8f0',
              overflow: 'hidden',
              flexShrink: 0,
            }}
          >
            {isPdfValue ? (
              <div className="d-flex flex-column align-items-center justify-content-center" style={{ color: '#dc2626' }}>
                <FileText size={20} />
                <span style={{ fontSize: '0.58rem', fontWeight: 700, letterSpacing: '0.04em' }}>PDF</span>
              </div>
            ) : (
              <img src={value} alt={label} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            )}
            <button
              type="button"
              onClick={() => onChange('')}
              className="position-absolute border-0 d-flex align-items-center justify-content-center"
              style={{
                top: 2,
                right: 2,
                width: 18,
                height: 18,
                borderRadius: '50%',
                background: 'rgba(15,23,42,0.75)',
                color: '#fff',
                cursor: 'pointer',
              }}
              title="Remove"
            >
              <X size={11} />
            </button>
          </div>
        ) : null}

        <input
          type="text"
          value={value.startsWith('data:') ? '' : value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={allowPdf ? 'Paste image/PDF URL or upload' : 'Paste image/logo URL or upload'}
          className="clay-input flex-grow-1 px-3 py-2 small"
          style={{ minWidth: 180 }}
        />

        <input
          ref={inputRef}
          type="file"
          accept={
            allowPdf
              ? 'image/png,image/jpeg,image/webp,image/gif,application/pdf,.pdf'
              : 'image/png,image/jpeg,image/webp,image/gif'
          }
          onChange={handleFile}
          className="d-none"
        />
        <MotionButton type="button" onClick={() => inputRef.current?.click()} className="py-2 px-3">
          <Upload size={14} /> {allowPdf ? 'Upload Img/PDF' : 'Upload'}
        </MotionButton>
      </div>
    </div>
  )
}

export default function AdminContentManager({
  section,
  content,
  onUpdate,
  onToast,
  onConfirm,
}: AdminContentManagerProps) {
  const [editingId, setEditingId] = useState<string | null>(null)
  const [isFormOpen, setIsFormOpen] = useState(false)

  // Reset form visibility whenever switching tabs
  React.useEffect(() => {
    setIsFormOpen(false)
    setEditingId(null)
  }, [section])

  // Project form
  const [projForm, setProjForm] = useState({
    title: '',
    domain: '',
    category: 'Web App',
    imgUrl: '',
    description: '',
    tags: '',
    liveUrl: '',
    githubUrl: '',
  })

  // Skill form
  const [skillForm, setSkillForm] = useState({
    name: '',
    category: 'Frontend',
    level: 'Advanced',
  })

  // Certificate form
  const [certForm, setCertForm] = useState({
    title: '',
    issuer: '',
    issueDate: '',
    credentialUrl: '',
    imageUrl: '',
  })

  // Experience form
  const [expForm, setExpForm] = useState({
    role: '',
    company: '',
    companyLogoUrl: '',
    duration: '',
    location: '',
    description: '',
  })

  // Education form
  const [eduForm, setEduForm] = useState({
    degree: '',
    institution: '',
    logoUrl: '',
    duration: '',
    score: '',
    description: '',
  })

  const resetForms = () => {
    setEditingId(null)
    setIsFormOpen(false)
    setProjForm({ title: '', domain: '', category: 'Web App', imgUrl: '', description: '', tags: '', liveUrl: '', githubUrl: '' })
    setSkillForm({ name: '', category: 'Frontend', level: 'Advanced' })
    setCertForm({ title: '', issuer: '', issueDate: '', credentialUrl: '', imageUrl: '' })
    setExpForm({ role: '', company: '', companyLogoUrl: '', duration: '', location: '', description: '' })
    setEduForm({ degree: '', institution: '', logoUrl: '', duration: '', score: '', description: '' })
  }

  const sectionMeta: Record<ContentSectionKey, { title: string; addLabel: string; count: number; icon: React.ComponentType<{ size?: number; color?: string }> }> = {
    projects: { title: 'Projects', addLabel: 'Add Project', count: content.projects.length, icon: FolderGit2 },
    skills: { title: 'Skills', addLabel: 'Add Skill', count: content.skills.length, icon: Code2 },
    certificates: { title: 'Certificates', addLabel: 'Add Certificate', count: content.certificates.length, icon: Award },
    experience: { title: 'Experience', addLabel: 'Add Experience', count: content.experience.length, icon: Briefcase },
    education: { title: 'Education', addLabel: 'Add Education', count: content.education.length, icon: GraduationCap },
  }
  const meta = sectionMeta[section]
  const MetaIcon = meta.icon

  // ---- PROJECTS ----
  const handleProjectSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!projForm.title.trim()) return
    const item: ManagedProject = {
      id: editingId || makeContentId('proj'),
      title: projForm.title.trim(),
      domain: projForm.domain.trim() || projForm.liveUrl.replace(/^https?:\/\//, '').split('/')[0] || '',
      category: projForm.category.trim() || 'Web App',
      imgUrl: projForm.imgUrl.trim(),
      description: projForm.description.trim(),
      tags: projForm.tags.split(',').map((t) => t.trim()).filter(Boolean),
      liveUrl: projForm.liveUrl.trim(),
      githubUrl: projForm.githubUrl.trim(),
    }
    const next = editingId
      ? content.projects.map((p) => (p.id === editingId ? item : p))
      : [item, ...content.projects]
    onUpdate('projects', next)
    onToast(editingId ? 'Project updated' : 'Project added')
    resetForms()
  }

  // ---- SKILLS ----
  const handleSkillSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!skillForm.name.trim()) return
    const item: ManagedSkill = {
      id: editingId || makeContentId('sk'),
      name: skillForm.name.trim(),
      category: skillForm.category.trim() || 'Frontend',
      level: skillForm.level.trim() || 'Advanced',
    }
    const next = editingId
      ? content.skills.map((s) => (s.id === editingId ? item : s))
      : [item, ...content.skills]
    onUpdate('skills', next)
    onToast(editingId ? 'Skill updated' : 'Skill added')
    resetForms()
  }

  // ---- CERTIFICATES ----
  const handleCertSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!certForm.title.trim()) return
    const item: ManagedCertificate = {
      id: editingId || makeContentId('cert'),
      title: certForm.title.trim(),
      issuer: certForm.issuer.trim(),
      issueDate: certForm.issueDate.trim(),
      credentialUrl: certForm.credentialUrl.trim(),
      imageUrl: certForm.imageUrl.trim(),
    }
    const next = editingId
      ? content.certificates.map((c) => (c.id === editingId ? item : c))
      : [item, ...content.certificates]
    onUpdate('certificates', next)
    onToast(editingId ? 'Certificate updated' : 'Certificate added')
    resetForms()
  }

  // ---- EXPERIENCE ----
  const handleExpSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!expForm.role.trim() || !expForm.company.trim()) return
    const item: ManagedExperience = {
      id: editingId || makeContentId('exp'),
      role: expForm.role.trim(),
      company: expForm.company.trim(),
      companyLogoUrl: expForm.companyLogoUrl.trim(),
      duration: expForm.duration.trim(),
      location: expForm.location.trim(),
      description: expForm.description.trim(),
    }
    const next = editingId
      ? content.experience.map((x) => (x.id === editingId ? item : x))
      : [item, ...content.experience]
    onUpdate('experience', next)
    onToast(editingId ? 'Experience updated' : 'Experience added')
    resetForms()
  }

  // ---- EDUCATION ----
  const handleEduSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!eduForm.degree.trim() || !eduForm.institution.trim()) return
    const item: ManagedEducation = {
      id: editingId || makeContentId('edu'),
      degree: eduForm.degree.trim(),
      institution: eduForm.institution.trim(),
      logoUrl: eduForm.logoUrl.trim(),
      duration: eduForm.duration.trim(),
      score: eduForm.score.trim(),
      description: eduForm.description.trim(),
    }
    const next = editingId
      ? content.education.map((x) => (x.id === editingId ? item : x))
      : [item, ...content.education]
    onUpdate('education', next)
    onToast(editingId ? 'Education updated' : 'Education added')
    resetForms()
  }

  return (
    <motion.div
      key={section}
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
      className="d-flex flex-column gap-4"
    >
      {/* Clean Action Bar — Form opens smoothly on click */}
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2">
        <div className="d-flex align-items-center gap-2">
          <MetaIcon size={18} color="#2563eb" />
          <span className="fw-bold" style={{ color: '#0f172a', fontSize: '0.98rem' }}>
            {meta.title}
          </span>
          <span className="clay-badge" style={{ background: '#eff6ff', color: '#1d4ed8' }}>
            {meta.count} total
          </span>
        </div>
        <MotionButton
          variant={isFormOpen ? 'default' : 'primary'}
          onClick={() => {
            if (isFormOpen) {
              resetForms()
            } else {
              setEditingId(null)
              setIsFormOpen(true)
            }
          }}
        >
          {isFormOpen ? <X size={15} /> : <Plus size={15} />}
          {isFormOpen ? 'Close Form' : meta.addLabel}
        </MotionButton>
      </div>

      {/* PROJECTS TAB */}
      {section === 'projects' && (
        <>
          <AnimatePresence initial={false}>
            {isFormOpen && (
              <motion.form
                key="proj-form"
                onSubmit={handleProjectSubmit}
                initial={{ opacity: 0, height: 0, y: -10 }}
                animate={{ opacity: 1, height: 'auto', y: 0 }}
                exit={{ opacity: 0, height: 0, y: -10 }}
                transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                style={{ overflow: 'hidden' }}
              >
                <div className="clay-card p-4">
                  <div className="d-flex align-items-center justify-content-between mb-3">
                    <h5 className="fw-bold mb-0 d-flex align-items-center gap-2" style={{ color: '#0f172a' }}>
                      <FolderGit2 size={18} color="#2563eb" />
                      {editingId ? 'Edit Project' : 'Add New Project'}
                    </h5>
                    <MotionButton type="button" onClick={resetForms} className="py-1 px-3">
                      Cancel
                    </MotionButton>
                  </div>
                  <div className="row g-3">
                    <div className="col-md-6">
                      <input
                        required
                        value={projForm.title}
                        onChange={(e) => setProjForm({ ...projForm, title: e.target.value })}
                        placeholder="Project title *"
                        className="clay-input w-100 px-3 py-2 small"
                      />
                    </div>
                    <div className="col-md-3">
                      <input
                        value={projForm.category}
                        onChange={(e) => setProjForm({ ...projForm, category: e.target.value })}
                        placeholder="Category (e.g. Web App)"
                        className="clay-input w-100 px-3 py-2 small"
                      />
                    </div>
                    <div className="col-md-3">
                      <input
                        value={projForm.domain}
                        onChange={(e) => setProjForm({ ...projForm, domain: e.target.value })}
                        placeholder="Domain (optional)"
                        className="clay-input w-100 px-3 py-2 small"
                      />
                    </div>
                    <div className="col-md-6">
                      <input
                        value={projForm.liveUrl}
                        onChange={(e) => setProjForm({ ...projForm, liveUrl: e.target.value })}
                        placeholder="Live URL (https://...)"
                        className="clay-input w-100 px-3 py-2 small"
                      />
                    </div>
                    <div className="col-md-6">
                      <input
                        value={projForm.githubUrl}
                        onChange={(e) => setProjForm({ ...projForm, githubUrl: e.target.value })}
                        placeholder="GitHub URL (optional)"
                        className="clay-input w-100 px-3 py-2 small"
                      />
                    </div>
                    <div className="col-md-6">
                      <input
                        value={projForm.tags}
                        onChange={(e) => setProjForm({ ...projForm, tags: e.target.value })}
                        placeholder="Tech tags (comma separated: React, Node.js, MongoDB)"
                        className="clay-input w-100 px-3 py-2 small"
                      />
                    </div>
                    <div className="col-md-6">
                      <ImageLogoPicker
                        label="Project Thumbnail / PDF / Logo"
                        value={projForm.imgUrl}
                        onChange={(val) => setProjForm({ ...projForm, imgUrl: val })}
                        onError={onToast}
                        allowPdf
                      />
                    </div>
                    <div className="col-12">
                      <textarea
                        rows={2}
                        value={projForm.description}
                        onChange={(e) => setProjForm({ ...projForm, description: e.target.value })}
                        placeholder="Short project description..."
                        className="clay-input w-100 px-3 py-2 small"
                      />
                    </div>
                    <div className="col-12">
                      <MotionButton type="submit" variant="primary">
                        {editingId ? <Check size={15} /> : <Plus size={15} />}
                        {editingId ? 'Save Changes' : 'Add Project'}
                      </MotionButton>
                    </div>
                  </div>
                </div>
              </motion.form>
            )}
          </AnimatePresence>

          <div className="row g-3">
            <AnimatePresence>
              {content.projects.map((p) => (
                <motion.div key={p.id} layout initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} className="col-md-6 col-xl-4">
                  <div className="clay-card p-3 h-100 d-flex flex-column gap-2">
                    {p.imgUrl && (
                      isPdfMediaUrl(p.imgUrl) ? (
                        <div
                          className="d-flex flex-column align-items-center justify-content-center gap-1"
                          style={{
                            width: '100%',
                            height: 140,
                            borderRadius: 16,
                            background: '#fef2f2',
                            border: '1px solid #fecaca',
                            color: '#dc2626',
                          }}
                        >
                          <FileText size={32} />
                          <span className="small fw-semibold">PDF Document</span>
                          <a
                            href={p.imgUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="small text-decoration-none fw-semibold"
                            style={{ color: '#b91c1c' }}
                          >
                            Open PDF
                          </a>
                        </div>
                      ) : (
                        <img src={p.imgUrl} alt={p.title} style={{ width: '100%', height: 140, objectFit: 'cover', borderRadius: 16 }} />
                      )
                    )}
                    <div className="d-flex align-items-start justify-content-between gap-2">
                      <div>
                        <div className="fw-bold" style={{ color: '#0f172a' }}>{p.title}</div>
                        <span className="small" style={{ color: '#64748b' }}>{p.category}{p.domain ? ` • ${p.domain}` : ''}</span>
                      </div>
                      {p.liveUrl && (
                        <a href={p.liveUrl} target="_blank" rel="noopener noreferrer" style={{ color: '#2563eb' }}>
                          <ExternalLink size={15} />
                        </a>
                      )}
                    </div>
                    <p className="small mb-1" style={{ color: '#475569' }}>{p.description}</p>
                    <div className="d-flex flex-wrap gap-1 mb-2">
                      {p.tags.map((t) => (
                        <span key={t} className="clay-badge" style={{ background: '#eff6ff', color: '#1d4ed8', fontSize: '0.68rem' }}>
                          {t}
                        </span>
                      ))}
                    </div>
                    <div className="mt-auto d-flex gap-2">
                      <MotionButton
                        className="py-1 px-3 flex-grow-1"
                        onClick={() => {
                          setEditingId(p.id)
                          setIsFormOpen(true)
                          window.scrollTo({ top: 0, behavior: 'smooth' })
                          setProjForm({
                            title: p.title,
                            domain: p.domain,
                            category: p.category,
                            imgUrl: p.imgUrl,
                            description: p.description,
                            tags: p.tags.join(', '),
                            liveUrl: p.liveUrl,
                            githubUrl: p.githubUrl || '',
                          })
                        }}
                      >
                        <Pencil size={13} /> Edit
                      </MotionButton>
                      <MotionButton
                        variant="danger"
                        className="py-1 px-3"
                        onClick={() => {
                          onConfirm({
                            title: 'Delete project?',
                            message: `"${p.title}" and its thumbnail will be permanently removed.`,
                            confirmLabel: 'Delete',
                            tone: 'danger',
                            icon: 'trash',
                            onConfirm: () => {
                              onUpdate('projects', content.projects.filter((x) => x.id !== p.id))
                              onToast('Project deleted')
                            },
                          })
                        }}
                      >
                        <Trash2 size={13} />
                      </MotionButton>
                    </div>
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        </>
      )}

      {/* SKILLS TAB */}
      {section === 'skills' && (
        <>
          <AnimatePresence initial={false}>
            {isFormOpen && (
              <motion.form
                key="skill-form"
                onSubmit={handleSkillSubmit}
                initial={{ opacity: 0, height: 0, y: -10 }}
                animate={{ opacity: 1, height: 'auto', y: 0 }}
                exit={{ opacity: 0, height: 0, y: -10 }}
                transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                style={{ overflow: 'hidden' }}
              >
                <div className="clay-card p-4">
                  <div className="d-flex align-items-center justify-content-between mb-3">
                    <h5 className="fw-bold mb-0 d-flex align-items-center gap-2" style={{ color: '#0f172a' }}>
                      <Code2 size={18} color="#2563eb" />
                      {editingId ? 'Edit Skill' : 'Add New Skill'}
                    </h5>
                    <MotionButton type="button" onClick={resetForms} className="py-1 px-3">Cancel</MotionButton>
                  </div>
                  <div className="row g-3 align-items-end">
                    <div className="col-md-4">
                      <input
                        required
                        value={skillForm.name}
                        onChange={(e) => setSkillForm({ ...skillForm, name: e.target.value })}
                        placeholder="Skill name (e.g. React.js) *"
                        className="clay-input w-100 px-3 py-2 small"
                      />
                    </div>
                    <div className="col-md-3">
                      <select
                        value={skillForm.category}
                        onChange={(e) => setSkillForm({ ...skillForm, category: e.target.value })}
                        className="clay-input w-100 px-3 py-2 small"
                      >
                        <option>Frontend</option>
                        <option>Backend</option>
                        <option>Database</option>
                        <option>Language</option>
                        <option>Tools &amp; Cloud</option>
                        <option>AI / ML</option>
                      </select>
                    </div>
                    <div className="col-md-3">
                      <select
                        value={skillForm.level}
                        onChange={(e) => setSkillForm({ ...skillForm, level: e.target.value })}
                        className="clay-input w-100 px-3 py-2 small"
                      >
                        <option>Expert</option>
                        <option>Advanced</option>
                        <option>Intermediate</option>
                        <option>Beginner</option>
                      </select>
                    </div>
                    <div className="col-md-2 d-flex gap-2">
                      <MotionButton type="submit" variant="primary" className="w-100 py-2">
                        {editingId ? <Check size={15} /> : <Plus size={15} />}
                        {editingId ? 'Save' : 'Add'}
                      </MotionButton>
                    </div>
                  </div>
                </div>
              </motion.form>
            )}
          </AnimatePresence>

          <div className="clay-card p-4">
            <div className="d-flex flex-wrap gap-2">
              {content.skills.map((s) => (
                <div
                  key={s.id}
                  className="d-inline-flex align-items-center gap-2 px-3 py-2"
                  style={{ borderRadius: 999, background: '#eff6ff', border: '1px solid #dbeafe' }}
                >
                  <span className="fw-bold small" style={{ color: '#0f172a' }}>{s.name}</span>
                  <span className="clay-badge py-0 px-2" style={{ background: '#fff', color: '#475569', fontSize: '0.68rem' }}>
                    {s.category} • {s.level}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(s.id)
                      setIsFormOpen(true)
                      window.scrollTo({ top: 0, behavior: 'smooth' })
                      setSkillForm({ name: s.name, category: s.category, level: s.level })
                    }}
                    className="border-0 bg-transparent p-0"
                    style={{ color: '#2563eb', cursor: 'pointer' }}
                  >
                    <Pencil size={13} />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onConfirm({
                        title: 'Delete skill?',
                        message: `"${s.name}" will be removed from your skills list.`,
                        confirmLabel: 'Delete',
                        tone: 'danger',
                        icon: 'trash',
                        onConfirm: () => {
                          onUpdate('skills', content.skills.filter((x) => x.id !== s.id))
                          onToast('Skill deleted')
                        },
                      })
                    }}
                    className="border-0 bg-transparent p-0"
                    style={{ color: '#dc2626', cursor: 'pointer' }}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              ))}
              {content.skills.length === 0 && (
                <p className="small mb-0" style={{ color: '#94a3b8' }}>No skills added yet.</p>
              )}
            </div>
          </div>
        </>
      )}

      {/* CERTIFICATES TAB */}
      {section === 'certificates' && (
        <>
          <AnimatePresence initial={false}>
            {isFormOpen && (
              <motion.form
                key="cert-form"
                onSubmit={handleCertSubmit}
                initial={{ opacity: 0, height: 0, y: -10 }}
                animate={{ opacity: 1, height: 'auto', y: 0 }}
                exit={{ opacity: 0, height: 0, y: -10 }}
                transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                style={{ overflow: 'hidden' }}
              >
                <div className="clay-card p-4">
                  <div className="d-flex align-items-center justify-content-between mb-3">
                    <h5 className="fw-bold mb-0 d-flex align-items-center gap-2" style={{ color: '#0f172a' }}>
                      <Award size={18} color="#2563eb" />
                      {editingId ? 'Edit Certificate' : 'Add New Certificate'}
                    </h5>
                    <MotionButton type="button" onClick={resetForms} className="py-1 px-3">Cancel</MotionButton>
                  </div>
                  <div className="row g-3">
                    <div className="col-md-6">
                      <input
                        required
                        value={certForm.title}
                        onChange={(e) => setCertForm({ ...certForm, title: e.target.value })}
                        placeholder="Certificate title *"
                        className="clay-input w-100 px-3 py-2 small"
                      />
                    </div>
                    <div className="col-md-3">
                      <input
                        value={certForm.issuer}
                        onChange={(e) => setCertForm({ ...certForm, issuer: e.target.value })}
                        placeholder="Issuer (e.g. Coursera, Google)"
                        className="clay-input w-100 px-3 py-2 small"
                      />
                    </div>
                    <div className="col-md-3">
                      <input
                        value={certForm.issueDate}
                        onChange={(e) => setCertForm({ ...certForm, issueDate: e.target.value })}
                        placeholder="Date (e.g. Jan 2026)"
                        className="clay-input w-100 px-3 py-2 small"
                      />
                    </div>
                    <div className="col-md-6">
                      <input
                        value={certForm.credentialUrl}
                        onChange={(e) => setCertForm({ ...certForm, credentialUrl: e.target.value })}
                        placeholder="Credential URL (optional)"
                        className="clay-input w-100 px-3 py-2 small"
                      />
                    </div>
                    <div className="col-md-6">
                      <ImageLogoPicker
                        label="Certificate Image / PDF / Logo"
                        value={certForm.imageUrl}
                        onChange={(val) => setCertForm({ ...certForm, imageUrl: val })}
                        onError={onToast}
                        allowPdf
                      />
                    </div>
                    <div className="col-12">
                      <MotionButton type="submit" variant="primary">
                        {editingId ? <Check size={15} /> : <Plus size={15} />}
                        {editingId ? 'Save Changes' : 'Add Certificate'}
                      </MotionButton>
                    </div>
                  </div>
                </div>
              </motion.form>
            )}
          </AnimatePresence>

          <div className="row g-3">
            {content.certificates.map((c) => (
              <div key={c.id} className="col-md-6 col-xl-4">
                <div className="clay-card p-3 h-100 d-flex flex-column gap-2">
                  {c.imageUrl && (
                    isPdfMediaUrl(c.imageUrl) ? (
                      <div
                        className="d-flex flex-column align-items-center justify-content-center gap-1"
                        style={{
                          width: '100%',
                          height: 140,
                          borderRadius: 16,
                          background: '#fef2f2',
                          border: '1px solid #fecaca',
                          color: '#dc2626',
                        }}
                      >
                        <FileText size={32} />
                        <span className="small fw-semibold">Certificate PDF</span>
                        <a
                          href={c.imageUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="small text-decoration-none fw-semibold"
                          style={{ color: '#b91c1c' }}
                        >
                          Open PDF
                        </a>
                      </div>
                    ) : (
                      <img src={c.imageUrl} alt={c.title} style={{ width: '100%', height: 140, objectFit: 'cover', borderRadius: 16 }} />
                    )
                  )}
                  <div className="fw-bold" style={{ color: '#0f172a' }}>{c.title}</div>
                  <div className="small" style={{ color: '#64748b' }}>
                    {c.issuer || '—'} {c.issueDate ? `• ${c.issueDate}` : ''}
                  </div>
                  <div className="mt-auto d-flex gap-2 pt-2">
                    <MotionButton
                      className="py-1 px-3 flex-grow-1"
                      onClick={() => {
                        setEditingId(c.id)
                        setIsFormOpen(true)
                        window.scrollTo({ top: 0, behavior: 'smooth' })
                        setCertForm({ title: c.title, issuer: c.issuer, issueDate: c.issueDate, credentialUrl: c.credentialUrl, imageUrl: c.imageUrl })
                      }}
                    >
                      <Pencil size={13} /> Edit
                    </MotionButton>
                    <MotionButton
                      variant="danger"
                      className="py-1 px-3"
                      onClick={() => {
                        onConfirm({
                          title: 'Delete certificate?',
                          message: `"${c.title}" and its attached image/PDF will be permanently removed.`,
                          confirmLabel: 'Delete',
                          tone: 'danger',
                          icon: 'trash',
                          onConfirm: () => {
                            onUpdate('certificates', content.certificates.filter((x) => x.id !== c.id))
                            onToast('Certificate deleted')
                          },
                        })
                      }}
                    >
                      <Trash2 size={13} />
                    </MotionButton>
                  </div>
                </div>
              </div>
            ))}
            {content.certificates.length === 0 && (
              <div className="col-12">
                <div className="clay-card p-4 text-center small" style={{ color: '#94a3b8' }}>
                  No certificates added yet. Use the form above to add one with its image or logo.
                </div>
              </div>
            )}
          </div>
        </>
      )}

      {/* EXPERIENCE TAB */}
      {section === 'experience' && (
        <>
          <AnimatePresence initial={false}>
            {isFormOpen && (
              <motion.form
                key="exp-form"
                onSubmit={handleExpSubmit}
                initial={{ opacity: 0, height: 0, y: -10 }}
                animate={{ opacity: 1, height: 'auto', y: 0 }}
                exit={{ opacity: 0, height: 0, y: -10 }}
                transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                style={{ overflow: 'hidden' }}
              >
                <div className="clay-card p-4">
                  <div className="d-flex align-items-center justify-content-between mb-3">
                    <h5 className="fw-bold mb-0 d-flex align-items-center gap-2" style={{ color: '#0f172a' }}>
                      <Briefcase size={18} color="#2563eb" />
                      {editingId ? 'Edit Experience' : 'Add Work Experience'}
                    </h5>
                    <MotionButton type="button" onClick={resetForms} className="py-1 px-3">Cancel</MotionButton>
                  </div>
                  <div className="row g-3">
                    <div className="col-md-6">
                      <input
                        required
                        value={expForm.role}
                        onChange={(e) => setExpForm({ ...expForm, role: e.target.value })}
                        placeholder="Role / Job Title *"
                        className="clay-input w-100 px-3 py-2 small"
                      />
                    </div>
                    <div className="col-md-6">
                      <input
                        required
                        value={expForm.company}
                        onChange={(e) => setExpForm({ ...expForm, company: e.target.value })}
                        placeholder="Company Name *"
                        className="clay-input w-100 px-3 py-2 small"
                      />
                    </div>
                    <div className="col-md-3">
                      <input
                        value={expForm.duration}
                        onChange={(e) => setExpForm({ ...expForm, duration: e.target.value })}
                        placeholder="Duration (e.g. 2025 - Present)"
                        className="clay-input w-100 px-3 py-2 small"
                      />
                    </div>
                    <div className="col-md-3">
                      <input
                        value={expForm.location}
                        onChange={(e) => setExpForm({ ...expForm, location: e.target.value })}
                        placeholder="Location"
                        className="clay-input w-100 px-3 py-2 small"
                      />
                    </div>
                    <div className="col-md-6">
                      <ImageLogoPicker
                        label="Company Logo"
                        value={expForm.companyLogoUrl}
                        onChange={(val) => setExpForm({ ...expForm, companyLogoUrl: val })}
                        onError={onToast}
                      />
                    </div>
                    <div className="col-12">
                      <textarea
                        rows={2}
                        value={expForm.description}
                        onChange={(e) => setExpForm({ ...expForm, description: e.target.value })}
                        placeholder="Key responsibilities & achievements..."
                        className="clay-input w-100 px-3 py-2 small"
                      />
                    </div>
                    <div className="col-12">
                      <MotionButton type="submit" variant="primary">
                        {editingId ? <Check size={15} /> : <Plus size={15} />}
                        {editingId ? 'Save Changes' : 'Add Experience'}
                      </MotionButton>
                    </div>
                  </div>
                </div>
              </motion.form>
            )}
          </AnimatePresence>

          <div className="d-flex flex-column gap-3">
            {content.experience.map((x) => (
              <div key={x.id} className="clay-card p-3 p-md-4 d-flex flex-column flex-md-row align-items-start justify-content-between gap-3">
                <div className="d-flex align-items-start gap-3 flex-grow-1" style={{ minWidth: 0 }}>
                  {x.companyLogoUrl ? (
                    <img
                      src={x.companyLogoUrl}
                      alt={x.company}
                      style={{ width: 56, height: 56, borderRadius: 16, objectFit: 'cover', border: '1px solid #e2e8f0', flexShrink: 0 }}
                    />
                  ) : (
                    <div className="clay-icon flex-shrink-0" style={{ width: 56, height: 56, background: '#eff6ff', color: '#2563eb' }}>
                      <Briefcase size={22} />
                    </div>
                  )}
                  <div className="flex-grow-1" style={{ minWidth: 0 }}>
                    <div className="fw-bold fs-6" style={{ color: '#0f172a' }}>{x.role}</div>
                    <div className="small fw-semibold" style={{ color: '#2563eb' }}>
                      {x.company} {x.duration ? `• ${x.duration}` : ''} {x.location ? `• ${x.location}` : ''}
                    </div>
                    {x.description && <p className="small mb-0 mt-1" style={{ color: '#475569' }}>{x.description}</p>}
                  </div>
                </div>
                <div className="d-flex gap-2 flex-shrink-0">
                  <MotionButton
                    className="py-1 px-3"
                    onClick={() => {
                      setEditingId(x.id)
                      setIsFormOpen(true)
                      window.scrollTo({ top: 0, behavior: 'smooth' })
                      setExpForm({
                        role: x.role,
                        company: x.company,
                        companyLogoUrl: x.companyLogoUrl,
                        duration: x.duration,
                        location: x.location,
                        description: x.description,
                      })
                    }}
                  >
                    <Pencil size={13} /> Edit
                  </MotionButton>
                  <MotionButton
                    variant="danger"
                    className="py-1 px-3"
                    onClick={() => {
                      onConfirm({
                        title: 'Delete experience?',
                        message: `"${x.role}" at "${x.company}" will be permanently removed.`,
                        confirmLabel: 'Delete',
                        tone: 'danger',
                        icon: 'trash',
                        onConfirm: () => {
                          onUpdate('experience', content.experience.filter((item) => item.id !== x.id))
                          onToast('Experience deleted')
                        },
                      })
                    }}
                  >
                    <Trash2 size={13} />
                  </MotionButton>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {/* EDUCATION TAB */}
      {section === 'education' && (
        <>
          <AnimatePresence initial={false}>
            {isFormOpen && (
              <motion.form
                key="edu-form"
                onSubmit={handleEduSubmit}
                initial={{ opacity: 0, height: 0, y: -10 }}
                animate={{ opacity: 1, height: 'auto', y: 0 }}
                exit={{ opacity: 0, height: 0, y: -10 }}
                transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                style={{ overflow: 'hidden' }}
              >
                <div className="clay-card p-4">
                  <div className="d-flex align-items-center justify-content-between mb-3">
                    <h5 className="fw-bold mb-0 d-flex align-items-center gap-2" style={{ color: '#0f172a' }}>
                      <GraduationCap size={18} color="#2563eb" />
                      {editingId ? 'Edit Education' : 'Add Education'}
                    </h5>
                    <MotionButton type="button" onClick={resetForms} className="py-1 px-3">Cancel</MotionButton>
                  </div>
                  <div className="row g-3">
                    <div className="col-md-6">
                      <input
                        required
                        value={eduForm.degree}
                        onChange={(e) => setEduForm({ ...eduForm, degree: e.target.value })}
                        placeholder="Degree / Course *"
                        className="clay-input w-100 px-3 py-2 small"
                      />
                    </div>
                    <div className="col-md-6">
                      <input
                        required
                        value={eduForm.institution}
                        onChange={(e) => setEduForm({ ...eduForm, institution: e.target.value })}
                        placeholder="University / College *"
                        className="clay-input w-100 px-3 py-2 small"
                      />
                    </div>
                    <div className="col-md-3">
                      <input
                        value={eduForm.duration}
                        onChange={(e) => setEduForm({ ...eduForm, duration: e.target.value })}
                        placeholder="Duration (e.g. 2022 - 2026)"
                        className="clay-input w-100 px-3 py-2 small"
                      />
                    </div>
                    <div className="col-md-3">
                      <input
                        value={eduForm.score}
                        onChange={(e) => setEduForm({ ...eduForm, score: e.target.value })}
                        placeholder="CGPA / %"
                        className="clay-input w-100 px-3 py-2 small"
                      />
                    </div>
                    <div className="col-md-6">
                      <ImageLogoPicker
                        label="Institution Logo"
                        value={eduForm.logoUrl}
                        onChange={(val) => setEduForm({ ...eduForm, logoUrl: val })}
                        onError={onToast}
                      />
                    </div>
                    <div className="col-12">
                      <textarea
                        rows={2}
                        value={eduForm.description}
                        onChange={(e) => setEduForm({ ...eduForm, description: e.target.value })}
                        placeholder="Highlights or coursework..."
                        className="clay-input w-100 px-3 py-2 small"
                      />
                    </div>
                    <div className="col-12">
                      <MotionButton type="submit" variant="primary">
                        {editingId ? <Check size={15} /> : <Plus size={15} />}
                        {editingId ? 'Save Changes' : 'Add Education'}
                      </MotionButton>
                    </div>
                  </div>
                </div>
              </motion.form>
            )}
          </AnimatePresence>

          <div className="d-flex flex-column gap-3">
            {content.education.map((ed) => (
              <div key={ed.id} className="clay-card p-3 p-md-4 d-flex flex-column flex-md-row align-items-start justify-content-between gap-3">
                <div className="d-flex align-items-start gap-3 flex-grow-1" style={{ minWidth: 0 }}>
                  {ed.logoUrl ? (
                    <img
                      src={ed.logoUrl}
                      alt={ed.institution}
                      style={{ width: 56, height: 56, borderRadius: 16, objectFit: 'cover', border: '1px solid #e2e8f0', flexShrink: 0 }}
                    />
                  ) : (
                    <div className="clay-icon flex-shrink-0" style={{ width: 56, height: 56, background: '#eff6ff', color: '#2563eb' }}>
                      <GraduationCap size={22} />
                    </div>
                  )}
                  <div className="flex-grow-1" style={{ minWidth: 0 }}>
                    <div className="fw-bold fs-6" style={{ color: '#0f172a' }}>{ed.degree}</div>
                    <div className="small fw-semibold" style={{ color: '#2563eb' }}>
                      {ed.institution} {ed.duration ? `• ${ed.duration}` : ''} {ed.score ? `• ${ed.score}` : ''}
                    </div>
                    {ed.description && <p className="small mb-0 mt-1" style={{ color: '#475569' }}>{ed.description}</p>}
                  </div>
                </div>
                <div className="d-flex gap-2 flex-shrink-0">
                  <MotionButton
                    className="py-1 px-3"
                    onClick={() => {
                      setEditingId(ed.id)
                      setIsFormOpen(true)
                      window.scrollTo({ top: 0, behavior: 'smooth' })
                      setEduForm({
                        degree: ed.degree,
                        institution: ed.institution,
                        logoUrl: ed.logoUrl,
                        duration: ed.duration,
                        score: ed.score,
                        description: ed.description,
                      })
                    }}
                  >
                    <Pencil size={13} /> Edit
                  </MotionButton>
                  <MotionButton
                    variant="danger"
                    className="py-1 px-3"
                    onClick={() => {
                      onConfirm({
                        title: 'Delete education?',
                        message: `"${ed.degree}" from "${ed.institution}" will be permanently removed.`,
                        confirmLabel: 'Delete',
                        tone: 'danger',
                        icon: 'trash',
                        onConfirm: () => {
                          onUpdate('education', content.education.filter((item) => item.id !== ed.id))
                          onToast('Education deleted')
                        },
                      })
                    }}
                  >
                    <Trash2 size={13} />
                  </MotionButton>
                </div>
              </div>
            ))}
            {content.education.length === 0 && (
              <div className="clay-card p-4 text-center small" style={{ color: '#94a3b8' }}>
                No education entries added yet. Use the form above to add one.
              </div>
            )}
          </div>
        </>
      )}
    </motion.div>
  )
}
