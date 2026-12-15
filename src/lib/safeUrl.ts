/** Only http(s) URLs are ever rendered as links or images. Anything else returns null. */
/** Longest link we will render. Real addresses are far shorter; this stops megabyte-sized strings. */
export const URL_MAX = 2048

export function safeUrl(raw: string): string | null {
  const v = raw.trim()
  if (!v || v.length > URL_MAX) return null
  try {
    const u = new URL(v)
    return u.protocol === 'http:' || u.protocol === 'https:' ? u.href : null
  } catch {
    return null
  }
}

/** Largest data: image URL (characters) we accept in a block. Keeps a page well under the 500 kB server limit. */
export const DATA_IMAGE_MAX = 200_000
const DATA_IMAGE = /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/

/** Like safeUrl, but also lets small base64 jpeg/png/webp data URLs through (images dropped into the builder). */
export function safeImageUrl(raw: string): string | null {
  const v = raw.trim()
  if (v.startsWith('data:')) return v.length <= DATA_IMAGE_MAX && DATA_IMAGE.test(v) ? v : null
  return safeUrl(v)
}
