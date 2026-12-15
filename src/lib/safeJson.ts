// One JSON parser for everything that did not come from our own code this second: imports, key files, the
// clipboard, localStorage. It refuses prototype-pollution keys, absurd nesting and oversized text before any
// caller touches the result.

export const JSON_MAX_DEPTH = 24
const FORBIDDEN = new Set(['__proto__', 'constructor', 'prototype'])

export type SafeJson = { ok: true; value: unknown } | { ok: false; error: string }

/** Deepest bracket nesting in the text, counted without recursing and ignoring brackets inside strings. */
export function jsonDepth(text: string): number {
  let depth = 0, max = 0, inStr = false
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i)
    if (inStr) {
      if (c === 92) i++ // backslash: skip the escaped character
      else if (c === 34) inStr = false
    } else if (c === 34) inStr = true
    else if (c === 123 || c === 91) { if (++depth > max) max = depth }
    else if (c === 125 || c === 93) depth--
  }
  return max
}

export function safeJsonParse(text: string, opts: { maxLength?: number; maxDepth?: number } = {}): SafeJson {
  const { maxLength = 8 * 1024 * 1024, maxDepth = JSON_MAX_DEPTH } = opts
  if (text.length > maxLength) return { ok: false, error: 'That file is too large.' }
  if (jsonDepth(text) > maxDepth) return { ok: false, error: 'That file is nested too deeply to be a Homestead file.' }
  let bad = false
  let value: unknown
  try {
    value = JSON.parse(text, (k, v: unknown) => { if (FORBIDDEN.has(k)) bad = true; return v })
  } catch { return { ok: false, error: 'That file is not valid JSON.' } }
  if (bad) return { ok: false, error: 'That file contains keys Homestead never writes, so it was not opened.' }
  return { ok: true, value }
}

/** For stored data: the parsed value, or the fallback when the text is missing, broken or unsafe. */
export function parseJsonOr<T>(text: string | null | undefined, fallback: T): T {
  if (!text) return fallback
  const r = safeJsonParse(text, { maxLength: 50 * 1024 * 1024 })
  return r.ok ? (r.value as T) : fallback
}
