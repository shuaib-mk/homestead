// The edit key is the owner token plus the page it belongs to, in one line that can be copied, saved to a file
// or scanned as a QR code. Anyone holding it can edit the page. The server (or the demo store) only keeps a hash.
import { NEIGHBOURHOODS } from '../data/neighbourhoods'
import type { NeighbourhoodSlug } from '../types'

export const KEY_PREFIX = 'homestead-key:1'

export interface EditKey { neighbourhood: NeighbourhoodSlug; name: string; homesteadId: string; token: string }

export function formatEditKey(k: EditKey): string {
  return `${KEY_PREFIX}:${k.neighbourhood}:${k.name}:${k.homesteadId}:${k.token}`
}

export type ParsedKey = { ok: true; key: EditKey } | { ok: false; error: string }

/** Accepts the bare key or a key file (extra lines and spaces are ignored). */
export function parseEditKey(input: string): ParsedKey {
  const line = input.split(/\r?\n/).map((l) => l.trim()).find((l) => l.startsWith(KEY_PREFIX + ':'))
  if (!line) return { ok: false, error: 'That does not look like a Homestead edit key. It starts with "homestead-key:1:".' }
  const m = /^homestead-key:1:([a-z]+):([a-z0-9-]{3,24}):([0-9a-f-]{36}):([0-9a-f]{64})$/.exec(line)
  if (!m) return { ok: false, error: 'That edit key is incomplete or has a typo. Copy it again in full.' }
  if (!NEIGHBOURHOODS.some((n) => n.slug === m[1])) return { ok: false, error: 'That edit key names a neighbourhood that does not exist.' }
  return { ok: true, key: { neighbourhood: m[1] as NeighbourhoodSlug, name: m[2], homesteadId: m[3], token: m[4] } }
}

/** Contents of the downloadable key file. */
export function keyFileText(k: EditKey, origin: string): string {
  return [
    `Homestead edit key for ${origin}/${k.neighbourhood}/${k.name}`,
    '',
    formatEditKey(k),
    '',
    'Keep this file private. Anyone who has this key can edit the page.',
    `To edit from another browser, open ${origin}/build/${k.neighbourhood}/${k.name} and choose "I have an edit key".`,
    '',
  ].join('\n')
}
