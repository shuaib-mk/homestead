// Display preferences: reduced motion and high contrast. An explicit choice is kept in localStorage;
// until the visitor makes one, the operating system's prefers-* setting decides.
export type Pref = 'motion' | 'contrast'
export type Store = Pick<Storage, 'getItem' | 'setItem'>
export type Media = (query: string) => { matches: boolean }

export const PREF_KEY = (p: Pref) => `homestead:v1:pref:${p}`
const QUERY: Record<Pref, string> = { motion: '(prefers-reduced-motion: reduce)', contrast: '(prefers-contrast: more)' }

/** Value of the preference: true means "reduce motion" or "high contrast". */
export function readPref(p: Pref, store: Store | null, media: Media | null): boolean {
  try {
    const v = store?.getItem(PREF_KEY(p))
    if (v === 'on') return true
    if (v === 'off') return false
  } catch { /* storage blocked: fall through to the system setting */ }
  return !!media?.(QUERY[p]).matches
}

export function writePref(p: Pref, on: boolean, store: Store | null) {
  try { store?.setItem(PREF_KEY(p), on ? 'on' : 'off') } catch { /* stays for this session only */ }
}

const env = () => ({
  store: typeof localStorage === 'undefined' ? null : localStorage,
  media: typeof matchMedia === 'function' ? (q: string) => matchMedia(q) : null,
})

/** Mirrors the preference onto <html> so CSS can react: data-motion="reduce|full", data-contrast="high|normal". */
export function applyPrefs(root: HTMLElement = document.documentElement) {
  const { store, media } = env()
  root.dataset.motion = readPref('motion', store, media) ? 'reduce' : 'full'
  root.dataset.contrast = readPref('contrast', store, media) ? 'high' : 'normal'
}

export function setPref(p: Pref, on: boolean) {
  writePref(p, on, env().store)
  applyPrefs()
}

export const motionReduced = () => readPref('motion', env().store, env().media)
export const contrastHigh = () => readPref('contrast', env().store, env().media)
