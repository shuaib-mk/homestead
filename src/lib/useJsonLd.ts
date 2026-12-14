import { useEffect } from 'react'
import { scriptJson } from './jsonLd'

const ID = 'hs-jsonld'

/**
 * Puts one schema.org JSON-LD data block in <head> while the page is shown. A data block is never executed, so the
 * CSP (script-src 'self', no inline scripts) does not apply to it.
 */
export function useJsonLd(data: Record<string, unknown> | null): void {
  const json = data ? scriptJson(data) : ''
  useEffect(() => {
    if (!json) return
    const el = document.createElement('script')
    el.type = 'application/ld+json'
    el.id = ID
    el.textContent = json
    document.getElementById(ID)?.remove()
    document.head.appendChild(el)
    return () => { el.remove() }
  }, [json])
}
