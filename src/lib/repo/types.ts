import type { Bulletin, GuestbookEntry, PageStamp, PageStats, Homestead, NeighbourhoodSlug } from '../../types'

export class RepoError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'RepoError'
  }
}

export interface Repo {
  readonly mode: 'demo' | 'supabase'
  listHomesteads(opts?: { publishedOnly?: boolean }): Promise<Homestead[]>
  getHomestead(neighbourhood: string, name: string): Promise<Homestead | null>
  isNameAvailable(neighbourhood: NeighbourhoodSlug, name: string): Promise<boolean>
  /** Creates a published homestead with the starter template. Throws RepoError if taken. */
  createHomestead(neighbourhood: NeighbourhoodSlug, name: string): Promise<Homestead>
  saveHomestead(h: Homestead): Promise<Homestead>
  /** True when this browser created the homestead (owner controls). */
  isOwner(homesteadId: string): boolean
  /** Owner only. The edit key (see lib/editKey.ts) held by this browser, or null when it holds none. */
  getEditKey(h: Homestead): Promise<string | null>
  /** Checks the key against the stored hash; on a match this browser becomes an owner. Throws RepoError otherwise. */
  restoreEditKey(key: string): Promise<{ neighbourhood: NeighbourhoodSlug; name: string }>
  /**
   * Owner only. Makes a new edit key and retires the old one: after this call the old key no longer restores or edits
   * the page. Returns the new key. If the call fails the old key keeps working.
   */
  rotateEditKey(h: Homestead): Promise<string>
  listGuestbook(homesteadId: string): Promise<GuestbookEntry[]>
  /** Validates, sanitises and stores. Throws RepoError with a plain-words message. */
  signGuestbook(homesteadId: string, author: string, message: string): Promise<GuestbookEntry>
  deleteGuestbookEntry(entryId: string, homesteadId: string): Promise<void>
  /** Owner only. Any subset of seen, hidden, pinned. */
  setEntryFlags(entryId: string, homesteadId: string, flags: { seen?: boolean; hidden?: boolean; pinned?: boolean }): Promise<void>
  /** Owner only. An empty reply removes the reply. */
  replyToEntry(entryId: string, homesteadId: string, reply: string): Promise<void>
  /** Anyone, rate limited. Returns the new count for that stamp on the entry. */
  reactToEntry(entryId: string, stamp: string): Promise<number>
  listStamps(homesteadId: string): Promise<PageStamp[]>
  /** Anyone, spam checked and rate limited. One stamp per name per page. */
  stampPage(homesteadId: string, name: string, stamp: string): Promise<void>
  getBulletin(neighbourhood: NeighbourhoodSlug): Promise<Bulletin | null>
  /** Owner of any page in the neighbourhood. An empty note clears it. */
  setBulletin(homesteadId: string, note: string): Promise<void>
  /** Counters for the Explore leaderboards, keyed by homestead id (published pages only). */
  getStats(): Promise<Record<string, PageStats>>
  getViews(homesteadId: string): Promise<number>
  /** Increments and returns the new count. */
  incrementViews(homesteadId: string): Promise<number>
}
