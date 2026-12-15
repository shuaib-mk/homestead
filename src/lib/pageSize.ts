// Size of a page's blocks as the server counts it: octet_length(blocks::text) on a jsonb column.
// jsonb prints a space after every ":" and "," outside strings, and the limit is in UTF-8 bytes, not UTF-16 units.
// JSON.stringify(...).length undercounts both, so a page near the budget could pass the browser and fail the save.
const encoder = new TextEncoder()

export function jsonbBytes(value: unknown): number {
  const json = JSON.stringify(value) ?? 'null'
  let spaces = 0
  let inString = false
  for (let i = 0; i < json.length; i++) {
    const c = json[i]
    if (inString) {
      if (c === '\\') i++
      else if (c === '"') inString = false
    } else if (c === '"') inString = true
    else if (c === ':' || c === ',') spaces++
  }
  return encoder.encode(json).length + spaces
}
