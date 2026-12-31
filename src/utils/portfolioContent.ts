import { projects as defaultProjects } from '../data/projectsData'
import featureEngCertImg from '../assets/Chavda Amit - Feature Engineering.png'

export type ContentSectionKey =
  | 'projects'
  | 'skills'
  | 'certificates'
  | 'experience'
  | 'education'

export interface ManagedProject {
  id: string
  title: string
  domain: string
  category: string
  imgUrl: string
  description: string
  tags: string[]
  liveUrl: string
  githubUrl?: string
}

export interface ManagedSkill {
  id: string
  name: string
  category: string
  level: string
}

export interface ManagedCertificate {
  id: string
  title: string
  issuer: string
  issueDate: string
  credentialUrl: string
  imageUrl: string
}

export interface ManagedExperience {
  id: string
  role: string
  company: string
  companyLogoUrl: string
  duration: string
  location: string
  description: string
}

export interface ManagedEducation {
  id: string
  degree: string
  institution: string
  logoUrl: string
  duration: string
  score: string
  description: string
}

export interface PortfolioContentStore {
  projects: ManagedProject[]
  skills: ManagedSkill[]
  certificates: ManagedCertificate[]
  experience: ManagedExperience[]
  education: ManagedEducation[]
}

const CONTENT_STORAGE_KEY = 'portfolio_content_store_v2'

const claudeCertSvg = `data:image/svg+xml;utf8,<svg viewBox="0 0 800 550" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg"><rect width="800" height="550" rx="12" fill="%2374835c"/><rect x="140" y="40" width="520" height="60" rx="30" fill="none" stroke="%231c2518" stroke-width="4"/><circle cx="175" cy="70" r="18" fill="none" stroke="%231c2518" stroke-width="3"/><path d="M 167 70 L 173 76 L 183 64" fill="none" stroke="%231c2518" stroke-width="3" stroke-linecap="round"/><text x="210" y="76" font-family="sans-serif" font-size="20" font-weight="bold" fill="%231c2518" letter-spacing="3">CERTIFICATE of COMPLETION</text><text x="400" y="210" font-family="serif" font-size="44" font-weight="bold" fill="%231c2518" text-anchor="middle">Chavda Amit</text><text x="400" y="260" font-family="sans-serif" font-size="20" fill="%231c2518" text-anchor="middle">has completed</text><text x="400" y="340" font-family="sans-serif" font-size="44" font-weight="900" fill="%231c2518" text-anchor="middle">Claude Code in Action</text><text x="400" y="480" font-family="sans-serif" font-size="24" font-weight="900" fill="%231c2518" text-anchor="middle" letter-spacing="4">ANTHROP%5CC</text></svg>`

const redWhiteCertSvg = `data:image/svg+xml;utf8,<svg viewBox="0 0 800 520" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg"><rect width="800" height="520" rx="12" fill="%23ffffff"/><rect x="20" y="20" width="760" height="480" rx="8" fill="none" stroke="%23ef4444" stroke-width="3" stroke-dasharray="8 6"/><text x="400" y="100" font-family="sans-serif" font-size="32" font-weight="bold" fill="%23ef4444" text-anchor="middle">RED %26 WHITE</text><text x="400" y="130" font-family="sans-serif" font-size="14" font-weight="bold" fill="%2364748b" text-anchor="middle" letter-spacing="3">MULTIMEDIA EDUCATION</text><text x="400" y="230" font-family="serif" font-size="44" font-weight="bold" fill="%230f172a" text-anchor="middle">Chavda Amit</text><text x="400" y="270" font-family="sans-serif" font-size="18" fill="%230284c7" text-anchor="middle">Full Stack Web Development (MERN Stack)</text><rect x="220" y="320" width="360" height="46" rx="23" fill="rgba(34, 197, 94, 0.15)" stroke="%2322c55e" stroke-width="2"/><text x="400" y="350" font-family="sans-serif" font-size="15" font-weight="bold" fill="%2316a34a" text-anchor="middle">Course Completed • Certificate Pending</text><text x="400" y="430" font-family="sans-serif" font-size="13" fill="%2364748b" text-anchor="middle">May 2025 – April 2026</text></svg>`

function seedDefaultContent(): PortfolioContentStore {
  return {
    projects: defaultProjects.map((p) => ({
      id: p.id,
      title: p.title,
      domain: p.domain,
      category: 'Web App',
      imgUrl: p.imgUrl,
      description: p.description,
      tags: p.tags,
      liveUrl: p.link,
      githubUrl: '',
    })),
    skills: [
      { id: 'sk_react', name: 'React.js', category: 'Frontend', level: 'Expert' },
      { id: 'sk_next', name: 'Next.js', category: 'Frontend', level: 'Advanced' },
      { id: 'sk_node', name: 'Node.js', category: 'Backend', level: 'Advanced' },
      { id: 'sk_express', name: 'Express.js', category: 'Backend', level: 'Advanced' },
      { id: 'sk_mongo', name: 'MongoDB', category: 'Database', level: 'Advanced' },
      { id: 'sk_ts', name: 'TypeScript', category: 'Language', level: 'Advanced' },
      { id: 'sk_js', name: 'JavaScript', category: 'Language', level: 'Expert' },
      { id: 'sk_html', name: 'HTML5', category: 'Frontend', level: 'Expert' },
      { id: 'sk_css', name: 'CSS3', category: 'Frontend', level: 'Expert' },
      { id: 'sk_tailwind', name: 'Tailwind CSS', category: 'Frontend', level: 'Advanced' },
      { id: 'sk_bootstrap', name: 'Bootstrap', category: 'Frontend', level: 'Advanced' },
      { id: 'sk_git', name: 'Git', category: 'Tools & Cloud', level: 'Advanced' },
      { id: 'sk_github', name: 'GitHub', category: 'Tools & Cloud', level: 'Advanced' },
      { id: 'sk_rest', name: 'REST APIs', category: 'Backend', level: 'Advanced' },
      { id: 'sk_firebase', name: 'Firebase', category: 'Database', level: 'Intermediate' },
      { id: 'sk_antigravity', name: 'Antigravity AI', category: 'AI / ML', level: 'Expert' },
      { id: 'sk_claude', name: 'Claude 3.5 Sonnet', category: 'AI / ML', level: 'Expert' },
      { id: 'sk_openai', name: 'ChatGPT / OpenAI Codex', category: 'AI / ML', level: 'Expert' },
      { id: 'sk_copilot', name: 'Microsoft Copilot', category: 'AI / ML', level: 'Advanced' },
    ],
    certificates: [
      {
        id: 'cert_claude',
        title: 'Claude Code in Action',
        issuer: 'Anthropic',
        issueDate: '2026',
        credentialUrl: '',
        imageUrl: claudeCertSvg,
      },
      {
        id: 'cert_kaggle',
        title: 'Feature Engineering',
        issuer: 'Kaggle (Google)',
        issueDate: '2026',
        credentialUrl: '',
        imageUrl: featureEngCertImg,
      },
      {
        id: 'cert_redwhite',
        title: 'Full Stack Web Development',
        issuer: 'Red & White Multimedia Education',
        issueDate: '2025-2026',
        credentialUrl: '',
        imageUrl: redWhiteCertSvg,
      },
    ],
    experience: [
      {
        id: 'exp_kalpit',
        role: 'Website Developer (MERN Stack - Next.js)',
        company: 'Kalpit Evolution',
        companyLogoUrl: '/Kalpitevolution.jpeg',
        duration: '1 May 2026 – Present',
        location: 'Naroda, Ahmedabad - 382340',
        description:
          'Working on live client web projects using React.js, Next.js, Node.js, Express, and MongoDB to deliver high-performance responsive web applications.',
      },
    ],
    education: [
      {
        id: 'edu_mca',
        degree: 'Master of Computer Application (MCA)',
        institution: 'Monark University',
        logoUrl: '',
        duration: '2025 – 2027 (Pursuing)',
        score: 'Pursuing',
        description:
          'Specializing in Advanced Software Engineering, Cloud Computing, Database Architectures, and Full Stack Web Application Development.',
      },
      {
        id: 'edu_rnw',
        degree: 'Full Stack Web Development (MERN Stack)',
        institution: 'Red & White Multimedia Education',
        logoUrl: '',
        duration: '2025 – 2026 (Completed)',
        score: 'Completed',
        description:
          'Completed intensive professional diploma training in React.js, Next.js, Node.js, Express, MongoDB, RESTful APIs, and modern full-stack web application development.',
      },
      {
        id: 'edu_bcom',
        degree: 'Bachelor of Commerce (B.Com)',
        institution: 'Monark University',
        logoUrl: '',
        duration: '2021 – 2024 (First Class)',
        score: 'First Class',
        description:
          'Graduated with First Class honors, acquiring strong analytical, business management, and problem-solving skills.',
      },
    ],
  }
}

export function getContentStore(): PortfolioContentStore {
  if (typeof window === 'undefined') return seedDefaultContent()
  try {
    const raw = localStorage.getItem(CONTENT_STORAGE_KEY)
    if (!raw) return seedDefaultContent()
    const parsed = JSON.parse(raw) as Partial<PortfolioContentStore>
    const defaults = seedDefaultContent()
    return {
      projects: Array.isArray(parsed.projects) ? parsed.projects : defaults.projects,
      skills: Array.isArray(parsed.skills) ? parsed.skills : defaults.skills,
      certificates: Array.isArray(parsed.certificates) ? parsed.certificates : defaults.certificates,
      experience: Array.isArray(parsed.experience) ? parsed.experience : defaults.experience,
      education: Array.isArray(parsed.education) ? parsed.education : defaults.education,
    }
  } catch {
    return seedDefaultContent()
  }
}

export function saveContentSection<K extends ContentSectionKey>(
  section: K,
  items: PortfolioContentStore[K]
) {
  if (typeof window === 'undefined') return
  const store = getContentStore()
  const updated: PortfolioContentStore = {
    ...store,
    [section]: items,
  }
  try {
    localStorage.setItem(CONTENT_STORAGE_KEY, JSON.stringify(updated))
    window.dispatchEvent(new CustomEvent('portfolio-content-updated'))
  } catch {
    // Handle storage quota cleanly
  }

  // Sync with MongoDB API in the background
  fetch('/api/content', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ section, items }),
  }).catch(() => {
    // Gracefully fallback to localStorage if API is unavailable
  })
}

export async function fetchContentFromMongo(): Promise<PortfolioContentStore> {
  try {
    const res = await fetch('/api/content', { cache: 'no-store' })
    if (!res.ok) throw new Error('API unavailable')
    const json = (await res.json()) as { data?: Partial<PortfolioContentStore> }
    if (json?.data && Object.keys(json.data).length > 0) {
      const current = getContentStore()
      return {
        projects: Array.isArray(json.data.projects) ? json.data.projects : current.projects,
        skills: Array.isArray(json.data.skills) ? json.data.skills : current.skills,
        certificates: Array.isArray(json.data.certificates) ? json.data.certificates : current.certificates,
        experience: Array.isArray(json.data.experience) ? json.data.experience : current.experience,
        education: Array.isArray(json.data.education) ? json.data.education : current.education,
      }
    }
  } catch {
    // Fallback cleanly
  }
  return getContentStore()
}

export function makeContentId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`
}

export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result || ''))
    reader.onerror = () => reject(new Error('Failed to read image'))
    reader.readAsDataURL(file)
  })
}
