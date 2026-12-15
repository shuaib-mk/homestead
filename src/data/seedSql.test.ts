import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { SEED_ENTRIES, SEED_HOMESTEADS, SEED_VIEWS } from './seeds'

// The migration creates the sample pages (browsers may not). This fails when seeds.ts changes and the SQL does not.
// Regenerate section 6 with: node scripts/gen-sample-seed.mjs
const sql = readFileSync(new URL('../../supabase/migrations/20250108000001_server_hardening.sql', import.meta.url), 'utf8')

describe('sample pages in the migration match src/data/seeds.ts', () => {
  it('has every page, with the same name, title, theme and blocks', () => {
    for (const h of SEED_HOMESTEADS) {
      expect(sql).toContain(`'${h.id}', '${h.neighbourhood}', '${h.name.replace(/'/g, "''")}', '${h.title.replace(/'/g, "''")}', $j$${JSON.stringify(h.theme)}$j$::jsonb, $j$${JSON.stringify(h.blocks)}$j$::jsonb, true,`)
    }
  })
  it('has every sample guestbook entry and starting view count', () => {
    for (const e of SEED_ENTRIES) {
      expect(sql).toContain(JSON.stringify({ id: e.id, homestead_id: e.homesteadId, author_name: e.author, message: e.message }).slice(0, -1))
    }
    for (const [id, n] of Object.entries(SEED_VIEWS)) expect(sql).toContain(`seed_page_views('${id}', ${n})`)
  })
  it('does not let anon insert a page without a key', () => {
    expect(sql).toMatch(/create policy "claim an address"[^;]*with check \(edit_token_hash is not null\);/)
    expect(sql).not.toMatch(/with check \(edit_token_hash is not null or/)
  })
})
