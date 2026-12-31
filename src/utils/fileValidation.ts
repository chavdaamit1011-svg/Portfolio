// Client-side strict file validation (MIME + size + binary magic-byte header)
// Blocks renamed executables, SVG/HTML scripts, and oversized uploads.

export const MAX_IMAGE_BYTES = 3 * 1024 * 1024 // 3 MB
export const MAX_PDF_BYTES = 5 * 1024 * 1024 // 5 MB

export interface FileValidationResult {
  valid: boolean
  error?: string
}

async function readHeaderBytes(file: File, length = 16): Promise<Uint8Array> {
  const slice = file.slice(0, length)
  const buf = await slice.arrayBuffer()
  return new Uint8Array(buf)
}

export async function validateImageFile(file: File): Promise<FileValidationResult> {
  const allowedMimes = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'image/gif']
  if (!allowedMimes.includes(file.type.toLowerCase())) {
    return { valid: false, error: 'Only PNG, JPG, WEBP, or GIF images are allowed.' }
  }
  if (file.size <= 0 || file.size > MAX_IMAGE_BYTES) {
    return { valid: false, error: 'Image must be smaller than 3 MB.' }
  }

  const h = await readHeaderBytes(file, 12)
  const isPng = h[0] === 0x89 && h[1] === 0x50 && h[2] === 0x4e && h[3] === 0x47
  const isJpeg = h[0] === 0xff && h[1] === 0xd8 && h[2] === 0xff
  const isGif = h[0] === 0x47 && h[1] === 0x49 && h[2] === 0x46 && h[3] === 0x38
  const isWebp =
    h[0] === 0x52 &&
    h[1] === 0x49 &&
    h[2] === 0x46 &&
    h[3] === 0x46 &&
    h[8] === 0x57 &&
    h[9] === 0x45 &&
    h[10] === 0x42 &&
    h[11] === 0x50

  if (!isPng && !isJpeg && !isGif && !isWebp) {
    return { valid: false, error: 'Invalid image content. File signature does not match.' }
  }

  return { valid: true }
}

export async function validatePdfFile(file: File): Promise<FileValidationResult> {
  if (file.type.toLowerCase() !== 'application/pdf') {
    return { valid: false, error: 'Only valid PDF files are allowed.' }
  }
  if (file.size <= 0 || file.size > MAX_PDF_BYTES) {
    return { valid: false, error: 'PDF must be smaller than 5 MB.' }
  }

  const h = await readHeaderBytes(file, 5)
  // Real PDF magic header: %PDF-
  const isPdf = h[0] === 0x25 && h[1] === 0x50 && h[2] === 0x44 && h[3] === 0x46 && h[4] === 0x2d
  if (!isPdf) {
    return { valid: false, error: 'Invalid PDF content. File header does not match %PDF-.' }
  }

  return { valid: true }
}
