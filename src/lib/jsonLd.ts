import type { Homestead, Neighbourhood } from '../types'
import { pageLang } from './language'

/** schema.org description of one homestead page, used on the live page and in the saved copy. */
export function pageJsonLd(h: Homestead, hood: Neighbourhood, origin: string): Record<string, unknown> {
  const url = `${origin}/${hood.slug}/${h.name}`
  return {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    name: h.title,
    url,
    inLanguage: pageLang(h.theme),
    description: `${h.title}, a homestead at /${hood.slug}/${h.name} in ${hood.name}.`,
    dateCreated: h.createdAt,
    dateModified: h.theme.updatedAt ?? h.createdAt,
    isPartOf: { '@type': 'WebSite', name: 'Homestead', url: origin },
    about: { '@type': 'Place', name: hood.name, description: hood.tagline },
  }
}

/** JSON that is safe inside a <script> data block: no "<" can close the element early. */
export function scriptJson(value: unknown): string {
  return JSON.stringify(value).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029')
}
