import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { Bulletin, GuestbookEntry, Homestead, NeighbourhoodSlug, PageStamp, PageStats } from '../../types'
import { SEED_ENTRIES, SEED_HOMESTEADS, SEED_VIEWS } from '../../data/seeds'
import { COOLDOWN_MS, checkEntry } from '../guestbook'
import { checkBulletin, checkReply, checkStamperName, isStampId } from '../community'
import { uid } from '../ids'
import { starterBlocks, starterTheme } from '../starter'
import { validateName } from '../validateName'
import { getToken, hashToken, newToken, saveToken } from './editToken'
import { formatEditKey, parseEditKey } from '../editKey'
import { RepoError, type Repo } from './types'

interface HomesteadRow {
  id: string; neighbourhood_slug: string; name: string; title: string
  theme: Homestead['theme']; blocks: Homestead['blocks']; published: boolean; created_at: string
}
interface EntryRow {
  id: string; homestead_id: string; author_name: string; message: string; created_at: string
  seen?: boolean; hidden?: boolean; pinned?: boolean; reply?: string | null; replied_at?: string | null
}

const toHomestead = (r: HomesteadRow): Homestead => ({
  id: r.id, neighbourhood: r.neighbourhood_slug as NeighbourhoodSlug, name: r.name, title: r.title,
  theme: r.theme, blocks: r.blocks, published: r.published, createdAt: r.created_at,
})
const toEntry = (r: EntryRow): GuestbookEntry => ({
  id: r.id, homesteadId: r.homestead_id, author: r.author_name, message: r.message, createdAt: r.created_at,
  seen: r.seen ?? false, hidden: r.hidden ?? false, pinned: r.pinned ?? false,
  reply: r.reply ?? undefined, repliedAt: r.replied_at ?? undefined,
})

/** The hash column is not readable by the anon role, so never select('*') on homesteads. */
const HOMESTEAD_COLS = 'id, neighbourhood_slug, name, title, theme, blocks, published, created_at'

const LAST_SIGN_KEY = 'homestead:v1:lastSign'
const lastSign = { at: 0 }
const readLastSign = (): number => {
  try { return Number(localStorage.getItem(LAST_SIGN_KEY) ?? 0) || lastSign.at } catch { return lastSign.at }
}
const writeLastSign = (t: number): void => {
  lastSign.at = t
  try { localStorage.setItem(LAST_SIGN_KEY, String(t)) } catch { /* memory copy keeps the cooldown for this session */ }
}

function fail(action: string, error: { message: string } | null): never {
  throw new RepoError(`Could not ${action}. ${error?.message ?? 'Please try again.'}`)
}

export function createSupabaseRepo(url: string, anonKey: string): Repo {
  const db: SupabaseClient = createClient(url, anonKey)
  let seeding: Promise<void> | null = null

  /**
   * Idempotent and safe on an existing database. Inserts any missing sample homesteads, sample guestbook entries
   * (fixed ids, so duplicates are ignored) and starting page counters (only set when a page has no counter yet).
   * Sample pages carry no edit token, so nobody can edit them. Failures are ignored: seeding is cosmetic.
   */
  function ensureSeeded(): Promise<void> {
    seeding ??= (async () => {
      const ids = SEED_HOMESTEADS.map((h) => h.id)
      const { data: have, error } = await db.from('homesteads').select('id', { count: 'exact' }).in('id', ids)
      if (error) return
      const present = new Set((have as { id: string }[]).map((r) => r.id))
      if (present.size === 0) {
        const { count } = await db.from('homesteads').select('id', { count: 'exact', head: true })
        // A database that already has other pages but none of ours was not set up for samples: leave it alone.
        if ((count ?? 0) > 0) return
      }
      const missing = SEED_HOMESTEADS.filter((h) => !present.has(h.id))
      if (missing.length) {
        await db.from('homesteads').insert(missing.map((h) => ({
          id: h.id, neighbourhood_slug: h.neighbourhood, name: h.name, title: h.title,
          theme: h.theme, blocks: h.blocks, published: true, created_at: h.createdAt,
        })))
      }
      const { count: entryCount } = await db.from('guestbook_entries').select('id', { count: 'exact', head: true }).in('homestead_id', ids)
      if ((entryCount ?? 0) === 0) {
        await db.rpc('seed_guestbook_entries', { entries: SEED_ENTRIES.map((x) => ({
          id: x.id, homestead_id: x.homesteadId, author_name: x.author, message: x.message, created_at: x.createdAt,
        })) })
      }
      const { data: counted } = await db.from('page_views').select('homestead_id').in('homestead_id', ids)
      const hasCounter = new Set((counted as { homestead_id: string }[] | null)?.map((r) => r.homestead_id))
      await Promise.all(Object.entries(SEED_VIEWS).filter(([id]) => !hasCounter.has(id))
        .map(([id, n]) => db.rpc('seed_page_views', { hid: id, n })))
    })().catch(() => undefined)
    return seeding
  }

  return {
    mode: 'supabase',

    async listHomesteads(opts) {
      await ensureSeeded()
      let q = db.from('homesteads').select(HOMESTEAD_COLS).order('created_at', { ascending: false })
      if (opts?.publishedOnly) q = q.eq('published', true)
      const { data, error } = await q
      if (error) fail('load homesteads', error)
      return (data as HomesteadRow[]).map(toHomestead)
    },

    async getHomestead(neighbourhood, name) {
      await ensureSeeded()
      const { data, error } = await db.from('homesteads').select(HOMESTEAD_COLS)
        .eq('neighbourhood_slug', neighbourhood).eq('name', name).maybeSingle()
      if (error) fail('load this homestead', error)
      return data ? toHomestead(data as HomesteadRow) : null
    },

    async isNameAvailable(neighbourhood, name) {
      const { count, error } = await db.from('homesteads').select('id', { count: 'exact', head: true })
        .eq('neighbourhood_slug', neighbourhood).eq('name', name)
      if (error) fail('check that name', error)
      return (count ?? 0) === 0
    },

    async createHomestead(neighbourhood, name) {
      const check = validateName(name)
      if (!check.ok) throw new RepoError(check.error)
      const h: Homestead = {
        id: uid(), neighbourhood, name, title: `${name}'s page`,
        theme: starterTheme(neighbourhood), blocks: starterBlocks(name),
        published: true, createdAt: new Date().toISOString(),
      }
      if (!globalThis.crypto?.subtle) throw new RepoError('Your browser cannot create a secure edit key here. Use https or localhost.')
      const token = newToken()
      const { error } = await db.from('homesteads').insert({
        id: h.id, neighbourhood_slug: neighbourhood, name, title: h.title,
        theme: h.theme, blocks: h.blocks, published: true, edit_token_hash: await hashToken(token),
      })
      if (error) {
        if (error.code === '23505') throw new RepoError('That address was just taken. Try another name.')
        fail('claim that address', error)
      }
      saveToken(h.id, token)
      return h
    },

    async saveHomestead(h) {
      const token = getToken(h.id)
      if (!token) throw new RepoError('This browser does not hold the edit key for this page, so it cannot be changed here.')
      const saved: Homestead = { ...h, theme: { ...h.theme, updatedAt: new Date().toISOString() } }
      const { error } = await db.rpc('update_homestead', {
        hid: h.id, token, p_title: h.title, p_theme: saved.theme, p_blocks: h.blocks, p_published: h.published,
      })
      if (error) fail('save your page', error)
      return saved
    },

    isOwner: (id) => getToken(id) !== null,

    async getEditKey(h) {
      const token = getToken(h.id)
      return token ? formatEditKey({ neighbourhood: h.neighbourhood, name: h.name, homesteadId: h.id, token }) : null
    },

    async restoreEditKey(raw) {
      const parsed = parseEditKey(raw)
      if (!parsed.ok) throw new RepoError(parsed.error)
      const { homesteadId, token } = parsed.key
      // check_edit_token compares hashes on the server; the token itself is never stored there.
      const { data: ok, error } = await db.rpc('check_edit_token', { hid: homesteadId, token })
      if (error) fail('check the edit key', error)
      if (ok !== true) throw new RepoError('That edit key does not match this page.')
      const { data: row, error: e2 } = await db.from('homesteads').select('neighbourhood_slug, name').eq('id', homesteadId).maybeSingle()
      if (e2 || !row) fail('find the page for that edit key', e2)
      saveToken(homesteadId, token)
      return { neighbourhood: row.neighbourhood_slug as NeighbourhoodSlug, name: row.name as string }
    },

    async rotateEditKey(h) {
      const old = getToken(h.id)
      if (!old) throw new RepoError('This browser does not hold the edit key for this page, so it cannot make a new one.')
      if (!globalThis.crypto?.subtle) throw new RepoError('Your browser cannot create a secure edit key here. Use https or localhost.')
      const token = newToken()
      const { error } = await db.rpc('rotate_edit_token', { hid: h.id, old_token: old, new_hash: await hashToken(token) })
      if (error) fail('make a new edit key', error)
      saveToken(h.id, token)
      return formatEditKey({ neighbourhood: h.neighbourhood, name: h.name, homesteadId: h.id, token })
    },

    async listGuestbook(homesteadId) {
      // Owners read through a token-checked function so hidden entries come back; everyone else gets the public rows.
      const token = getToken(homesteadId)
      const res = token
        ? await db.rpc('list_guestbook_owner', { hid: homesteadId, token })
        : await db.from('guestbook_entries').select('*').eq('homestead_id', homesteadId).order('created_at', { ascending: false })
      if (res.error) fail('load the guestbook', res.error)
      const entries = (res.data as EntryRow[]).map(toEntry)
      if (entries.length === 0) return entries
      const { data: rx } = await db.from('entry_reactions').select('entry_id, stamp, count').in('entry_id', entries.map((e) => e.id))
      const by = new Map<string, Record<string, number>>()
      for (const r of (rx ?? []) as { entry_id: string; stamp: string; count: number }[]) {
        by.set(r.entry_id, { ...by.get(r.entry_id), [r.stamp]: Number(r.count) })
      }
      return entries.map((e) => ({ ...e, reactions: by.get(e.id) ?? {} }))
    },

    async signGuestbook(homesteadId, author, message) {
      const check = checkEntry(author, message)
      if (!check.ok) throw new RepoError(check.error)
      const wait = COOLDOWN_MS - (Date.now() - readLastSign())
      if (wait > 0) throw new RepoError(`Easy there. You can sign again in ${Math.ceil(wait / 1000)} seconds.`)
      const { data, error } = await db.from('guestbook_entries')
        .insert({ homestead_id: homesteadId, author_name: check.author, message: check.message })
        .select().single()
      if (error) fail('sign the guestbook', error)
      writeLastSign(Date.now())
      return toEntry(data as EntryRow)
    },

    async deleteGuestbookEntry(entryId, homesteadId) {
      const token = homesteadId ? getToken(homesteadId) : null
      if (!token) throw new RepoError('Only the owner of this page can delete entries.')
      const { error } = await db.rpc('delete_guestbook_entry', { entry_id: entryId, token })
      if (error) fail('delete that entry', error)
    },

    async setEntryFlags(entryId, homesteadId, flags) {
      const token = getToken(homesteadId)
      if (!token) throw new RepoError('Only the owner of this page can moderate entries.')
      const { error } = await db.rpc('set_entry_flags', {
        entry_id: entryId, token, p_seen: flags.seen ?? null, p_hidden: flags.hidden ?? null, p_pinned: flags.pinned ?? null,
      })
      if (error) fail('update that entry', error)
    },

    async replyToEntry(entryId, homesteadId, reply) {
      const token = getToken(homesteadId)
      if (!token) throw new RepoError('Only the owner of this page can reply to entries.')
      const check = checkReply(reply)
      if (!check.ok) throw new RepoError(check.error)
      const { error } = await db.rpc('reply_to_entry', { entry_id: entryId, token, p_reply: check.value })
      if (error) fail('save that reply', error)
    },

    async reactToEntry(entryId, stamp) {
      if (!isStampId(stamp)) throw new RepoError('That stamp does not exist.')
      const { data, error } = await db.rpc('react_to_entry', { p_entry: entryId, p_stamp: stamp })
      if (error) fail('add that reaction', error)
      return Number(data)
    },

    async listStamps(homesteadId) {
      const { data, error } = await db.from('page_stamps').select('stamper, stamp, created_at')
        .eq('homestead_id', homesteadId).order('created_at', { ascending: false })
      if (error) fail('load the guest passport', error)
      return (data as { stamper: string; stamp: string; created_at: string }[])
        .map((r): PageStamp => ({ stamper: r.stamper, stamp: r.stamp, createdAt: r.created_at }))
    },

    async stampPage(homesteadId, name, stamp) {
      const check = checkStamperName(name)
      if (!check.ok) throw new RepoError(check.error)
      if (!isStampId(stamp)) throw new RepoError('That stamp does not exist.')
      const { error } = await db.rpc('stamp_page', { hid: homesteadId, p_name: check.value, p_stamp: stamp })
      if (error) fail('stamp this page', error)
    },

    async getBulletin(neighbourhood): Promise<Bulletin | null> {
      const { data, error } = await db.from('neighbourhood_bulletins').select('neighbourhood_slug, note, homestead_id, updated_at')
        .eq('neighbourhood_slug', neighbourhood).maybeSingle()
      if (error) fail('load the bulletin board', error)
      const r = data as { neighbourhood_slug: string; note: string; homestead_id: string | null; updated_at: string } | null
      return r ? { neighbourhood: r.neighbourhood_slug as NeighbourhoodSlug, note: r.note, homesteadId: r.homestead_id, updatedAt: r.updated_at } : null
    },

    async setBulletin(homesteadId, note) {
      const token = getToken(homesteadId)
      if (!token) throw new RepoError('Only the owner of this page can pin a bulletin.')
      const check = checkBulletin(note)
      if (!check.ok) throw new RepoError(check.error)
      const { error } = await db.rpc('set_bulletin', { hid: homesteadId, token, p_note: check.value })
      if (error) fail('pin that note', error)
    },

    async getStats() {
      const { data, error } = await db.rpc('community_stats')
      if (error) fail('load the leaderboards', error)
      const out: Record<string, PageStats> = {}
      for (const r of data as { homestead_id: string; views: number; entries: number; stamps: number }[]) {
        out[r.homestead_id] = { views: Number(r.views), entries: Number(r.entries), stamps: Number(r.stamps) }
      }
      return out
    },

    async getViews(id) {
      const { data, error } = await db.from('page_views').select('count').eq('homestead_id', id).maybeSingle()
      if (error) fail('load the counter', error)
      return Number((data as { count: number } | null)?.count ?? 0)
    },

    async incrementViews(id) {
      const { data, error } = await db.rpc('increment_page_views', { hid: id })
      if (error) fail('update the counter', error)
      return Number(data)
    },
  }
}
