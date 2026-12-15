import type { Bulletin, GuestbookEntry, Homestead, NeighbourhoodSlug, PageStamp, PageStats } from '../../types'
import { SEED_ENTRIES, SEED_HOMESTEADS, SEED_VIEWS } from '../../data/seeds'
import { COOLDOWN_MS, checkEntry } from '../guestbook'
import { BULLETIN_MAX, checkBulletin, checkReply, checkStamperName, isStampId } from '../community'
import { uid } from '../ids'
import { starterBlocks, starterTheme } from '../starter'
import { validateName } from '../validateName'
import { formatEditKey, parseEditKey } from '../editKey'
import { getToken, hashToken, newToken, saveToken } from './editToken'
import { RepoError, type Repo } from './types'
import { parseJsonOr } from '../safeJson'

const P = 'homestead:v1:'

/** localStorage with in-memory fallback (private mode / quota). */
const memory = new Map<string, string>()
function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(P + key) ?? memory.get(P + key)
    return parseJsonOr<T>(raw, fallback)
  } catch {
    const raw = memory.get(P + key)
    return parseJsonOr<T>(raw, fallback)
  }
}
function write(key: string, value: unknown): void {
  const raw = JSON.stringify(value)
  memory.set(P + key, raw)
  try { localStorage.setItem(P + key, raw) } catch { /* in-memory copy keeps the session working */ }
}

function ensureSeeded(): void {
  if (read<boolean>('seeded', false)) return
  write('homesteads', SEED_HOMESTEADS)
  write('guestbook', SEED_ENTRIES)
  write('views', SEED_VIEWS)
  write('owned', [])
  write('seeded', true)
}

const homesteads = () => (ensureSeeded(), read<Homestead[]>('homesteads', []))
const entries = () => (ensureSeeded(), read<GuestbookEntry[]>('guestbook', []))

/** Same quotas as the SQL functions (hs_rate_check): events per scope and kind in the last 10 minutes and 24 hours. */
function rateCheck(scope: string, kind: string, max10: number, max24: number): void {
  const now = Date.now()
  const key = `${scope}:${kind}`
  const all = read<Record<string, number[]>>('rate', {})
  const recent = (all[key] ?? []).filter((t) => now - t < 86_400_000)
  if (recent.filter((t) => now - t < 600_000).length >= max10 || recent.length >= max24) {
    throw new RepoError('Too many requests here right now. Try again in a little while.')
  }
  write('rate', { ...all, [key]: [...recent, now] })
}

interface StampRow { homesteadId: string; stamper: string; stamp: string; createdAt: string }
const stampRows = () => (ensureSeeded(), read<StampRow[]>('stamps', []))
const requireOwner = (homesteadId: string, what: string) => {
  if (!localRepo.isOwner(homesteadId)) throw new RepoError(`Only the owner of this page can ${what}.`)
}

/**
 * Demo mode mirrors the Supabase edit-key model: the browser keeps the token (editToken.ts), the store keeps only its
 * SHA-256 hash under 'keyHashes'. In demo mode both live in this browser, so the key restores ownership after the
 * ownership list is cleared, but it cannot move a page to another browser (the page itself is only stored here).
 */
async function issueKey(homesteadId: string): Promise<string> {
  const token = getToken(homesteadId) ?? newToken()
  saveToken(homesteadId, token)
  write('keyHashes', { ...read<Record<string, string>>('keyHashes', {}), [homesteadId]: await hashToken(token) })
  return token
}

export const localRepo: Repo = {
  mode: 'demo',

  async listHomesteads(opts) {
    const all = homesteads()
    return (opts?.publishedOnly ? all.filter((h) => h.published) : all)
      .slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  },

  async getHomestead(neighbourhood, name) {
    return homesteads().find((h) => h.neighbourhood === neighbourhood && h.name === name) ?? null
  },

  async isNameAvailable(neighbourhood, name) {
    return !homesteads().some((h) => h.neighbourhood === neighbourhood && h.name === name)
  },

  async createHomestead(neighbourhood: NeighbourhoodSlug, name: string) {
    const check = validateName(name)
    if (!check.ok) throw new RepoError(check.error)
    if (!(await this.isNameAvailable(neighbourhood, name))) {
      throw new RepoError('That address was just taken. Try another name.')
    }
    const h: Homestead = {
      id: uid(), neighbourhood, name, title: `${name}'s page`,
      theme: starterTheme(neighbourhood), blocks: starterBlocks(name),
      published: true, createdAt: new Date().toISOString(),
    }
    write('homesteads', [...homesteads(), h])
    write('owned', [...read<string[]>('owned', []), h.id])
    await issueKey(h.id)
    write('views', { ...read<Record<string, number>>('views', {}), [h.id]: 0 })
    return h
  },

  async saveHomestead(h) {
    const all = homesteads()
    if (!all.some((x) => x.id === h.id)) throw new RepoError('That homestead no longer exists.')
    requireOwner(h.id, 'change it')
    const saved: Homestead = { ...h, theme: { ...h.theme, updatedAt: new Date().toISOString() } }
    write('homesteads', all.map((x) => (x.id === h.id ? saved : x)))
    return saved
  },

  isOwner(id) {
    ensureSeeded()
    return read<string[]>('owned', []).includes(id)
  },

  async getEditKey(h) {
    if (!localRepo.isOwner(h.id)) return null
    const hash = read<Record<string, string>>('keyHashes', {})[h.id]
    const held = getToken(h.id)
    const token = held && hash === (await hashToken(held)) ? held : await issueKey(h.id)
    return formatEditKey({ neighbourhood: h.neighbourhood, name: h.name, homesteadId: h.id, token })
  },

  async restoreEditKey(raw) {
    const parsed = parseEditKey(raw)
    if (!parsed.ok) throw new RepoError(parsed.error)
    const { homesteadId, token } = parsed.key
    const h = homesteads().find((x) => x.id === homesteadId)
    if (!h) throw new RepoError('No page in this browser matches that edit key. In demo mode pages live in the browser that made them.')
    const hash = read<Record<string, string>>('keyHashes', {})[h.id]
    if (!hash || hash !== (await hashToken(token))) throw new RepoError('That edit key does not match this page.')
    saveToken(h.id, token)
    const owned = read<string[]>('owned', [])
    if (!owned.includes(h.id)) write('owned', [...owned, h.id])
    return { neighbourhood: h.neighbourhood, name: h.name }
  },

  async rotateEditKey(h) {
    requireOwner(h.id, 'make a new edit key')
    const token = newToken()
    write('keyHashes', { ...read<Record<string, string>>('keyHashes', {}), [h.id]: await hashToken(token) })
    saveToken(h.id, token)
    return formatEditKey({ neighbourhood: h.neighbourhood, name: h.name, homesteadId: h.id, token })
  },

  async listGuestbook(homesteadId) {
    const owner = localRepo.isOwner(homesteadId)
    return entries().filter((x) => x.homesteadId === homesteadId && (owner || !x.hidden))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  },

  async signGuestbook(homesteadId, author, message) {
    const check = checkEntry(author, message)
    if (!check.ok) throw new RepoError(check.error)
    const last = read<number>('lastSign', 0)
    const wait = COOLDOWN_MS - (Date.now() - last)
    if (wait > 0) throw new RepoError(`Easy there. You can sign again in ${Math.ceil(wait / 1000)} seconds.`)
    const entry: GuestbookEntry = {
      id: uid(), homesteadId, author: check.author, message: check.message, createdAt: new Date().toISOString(),
    }
    write('guestbook', [...entries(), entry])
    write('lastSign', Date.now())
    return entry
  },

  async deleteGuestbookEntry(entryId) {
    write('guestbook', entries().filter((x) => x.id !== entryId))
  },

  async setEntryFlags(entryId, homesteadId, flags) {
    requireOwner(homesteadId, 'moderate entries')
    write('guestbook', entries().map((x) => (x.id === entryId && x.homesteadId === homesteadId ? { ...x, ...flags } : x)))
  },

  async replyToEntry(entryId, homesteadId, reply) {
    requireOwner(homesteadId, 'reply to entries')
    const check = checkReply(reply)
    if (!check.ok) throw new RepoError(check.error)
    write('guestbook', entries().map((x) => {
      if (x.id !== entryId || x.homesteadId !== homesteadId) return x
      return check.value
        ? { ...x, reply: check.value, repliedAt: new Date().toISOString(), seen: true }
        : { ...x, reply: undefined, repliedAt: undefined }
    }))
  },

  async reactToEntry(entryId, stamp) {
    if (!isStampId(stamp)) throw new RepoError('That stamp does not exist.')
    const entry = entries().find((x) => x.id === entryId && !x.hidden)
    if (!entry) throw new RepoError('That entry does not exist.')
    rateCheck(entry.homesteadId, 'react', 30, 300)
    const count = Math.min((entry.reactions?.[stamp] ?? 0) + 1, 9999)
    write('guestbook', entries().map((x) => (x.id === entryId ? { ...x, reactions: { ...x.reactions, [stamp]: count } } : x)))
    return count
  },

  async listStamps(homesteadId) {
    return stampRows().filter((r) => r.homesteadId === homesteadId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((r): PageStamp => ({ stamper: r.stamper, stamp: r.stamp, createdAt: r.createdAt }))
  },

  async stampPage(homesteadId, name, stamp) {
    const check = checkStamperName(name)
    if (!check.ok) throw new RepoError(check.error)
    if (!isStampId(stamp)) throw new RepoError('That stamp does not exist.')
    if (!homesteads().some((h) => h.id === homesteadId && h.published)) throw new RepoError('That page does not exist.')
    rateCheck(homesteadId, 'stamp', 10, 100)
    const rest = stampRows().filter((r) => !(r.homesteadId === homesteadId && r.stamper === check.value))
    write('stamps', [...rest, { homesteadId, stamper: check.value, stamp, createdAt: new Date().toISOString() }])
  },

  async getBulletin(neighbourhood): Promise<Bulletin | null> {
    ensureSeeded()
    return read<Bulletin[]>('bulletins', []).find((b) => b.neighbourhood === neighbourhood) ?? null
  },

  async setBulletin(homesteadId, note) {
    requireOwner(homesteadId, 'pin a bulletin')
    const check = checkBulletin(note)
    if (!check.ok) throw new RepoError(check.error)
    const home = homesteads().find((h) => h.id === homesteadId)
    if (!home) throw new RepoError('That homestead no longer exists.')
    const others = read<Bulletin[]>('bulletins', []).filter((b) => b.neighbourhood !== home.neighbourhood)
    if (!check.value) { write('bulletins', others); return }
    if (!home.published) throw new RepoError('Publish your page before pinning a bulletin.')
    if (check.value.length > BULLETIN_MAX) throw new RepoError('That note is too long.')
    rateCheck(home.neighbourhood, 'bulletin', 3, 20)
    write('bulletins', [...others, { neighbourhood: home.neighbourhood, note: check.value, homesteadId, updatedAt: new Date().toISOString() }])
  },

  async getStats() {
    const views = read<Record<string, number>>('views', {})
    const out: Record<string, PageStats> = {}
    ensureSeeded()
    for (const h of homesteads().filter((x) => x.published)) {
      out[h.id] = {
        views: views[h.id] ?? 0,
        entries: entries().filter((e) => e.homesteadId === h.id && !e.hidden).length,
        stamps: stampRows().filter((r) => r.homesteadId === h.id).length,
      }
    }
    return out
  },

  async getViews(id) {
    ensureSeeded()
    return read<Record<string, number>>('views', {})[id] ?? 0
  },

  async incrementViews(id) {
    ensureSeeded()
    const views = read<Record<string, number>>('views', {})
    const next = (views[id] ?? 0) + 1
    write('views', { ...views, [id]: next })
    return next
  },
}
