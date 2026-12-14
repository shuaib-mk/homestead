import type { Block, NeighbourhoodSlug, Theme } from '../types'
import { getNeighbourhood } from '../data/neighbourhoods'
import { ymd } from './blockLogic'
import { uid } from './ids'

export function starterTheme(slug: NeighbourhoodSlug): Theme {
  return { pattern: getNeighbourhood(slug)?.pattern ?? 'plain', fontPair: 'press', accent: 0 }
}

export function starterBlocks(name: string): Block[] {
  return [
    { id: uid(), type: 'header', title: `Welcome to ${name}'s page`, subtitle: 'Pull up a chair. I just moved in.' },
    { id: uid(), type: 'text', body: 'This is my little corner of the internet. I am still unpacking boxes, so check back soon.\n\nSign the guestbook before you go!' },
    { id: uid(), type: 'guestbook', heading: 'Sign my guestbook' },
    { id: uid(), type: 'counter', label: 'You are visitor number' },
  ]
}

export function newBlock(type: Block['type']): Block {
  const id = uid()
  switch (type) {
    case 'header': return { id, type, title: 'A new heading', subtitle: 'A short line underneath' }
    case 'text': return { id, type, body: 'Write something about yourself here.' }
    case 'image': return { id, type, url: '', alt: '', caption: '' }
    case 'gallery': return { id, type, images: [{ url: '', alt: '' }, { url: '', alt: '' }] }
    case 'linklist': return { id, type, heading: 'My favourite corners of the web', links: [{ label: 'Explore Homestead', url: 'https://homesteadd.vercel.app/explore' }] }
    case 'guestbook': return { id, type, heading: 'Sign my guestbook' }
    case 'counter': return { id, type, label: 'You are visitor number' }
    case 'webring': return { id, type }
    case 'divider': return { id, type, style: 'rainbow' }
    case 'construction': return { id, type, message: 'This page is under construction' }
    case 'stamps': return { id, type, stamps: ['house', 'star', 'heart'] }
    case 'columns': return { id, type, side: 'left', url: '', alt: '', body: 'Write a few lines here. The picture sits beside them on wide screens and above them on phones.' }
    case 'nowplaying': return { id, type, label: 'Now playing', text: 'Artist - Song title' }
    case 'quote': return { id, type, heading: 'Quote of the day', quotes: ['Write one quote per line.', 'A new one shows each day.', 'They cycle in order.'] }
    case 'mood': return { id, type, mood: 'Cheerful', status: 'Writing my page and drinking tea.' }
    case 'countdown': return { id, type, label: 'Days until the big day', date: ymd(new Date(Date.now() + 30 * 86_400_000)) }
    case 'recipe': return { id, type, title: 'Grandma\'s pancakes', serves: '4', time: '20 minutes', ingredients: ['2 cups flour', '2 eggs', '1.5 cups milk'], steps: 'Whisk everything together.\nFry in a hot buttered pan until golden.' }
    case 'bookmarks': return { id, type, heading: 'Bookmark shelf', items: [{ label: 'A site worth keeping', url: 'https://homesteadd.vercel.app/explore', note: 'Why I like it.' }] }
    case 'top8': return { id, type, heading: 'My Top 8', friends: [{ name: 'A neighbour', url: 'soho/lenses-by-mara' }] }
    case 'nowpage': return { id, type, heading: 'Now', items: [{ label: 'Reading', text: 'Something good' }, { label: 'Making', text: 'This page' }] }
    case 'poll': return { id, type, question: 'Best snack?', options: ['Crisps', 'Biscuits', 'Fruit'] }
    case 'guestmap': return { id, type, heading: 'Visitors from', places: ['Lisbon', 'Osaka', 'Nairobi'] }
    case 'linkcard': return { id, type, title: 'My favourite song', url: '' }
    case 'avatar': return { id, type, url: '', alt: 'My pixel art avatar' }
    case 'buttons': return { id, type, heading: 'My 88x31 wall', buttons: [{ text: 'Homestead', bg: '#1a1a1a', fg: '#ffffff', url: 'https://homesteadd.vercel.app' }] }
    case 'sound': return { id, type, label: 'chiptune' }
  }
}

export type TemplateId = 'starter' | 'band' | 'recipe' | 'photos' | 'project'
export interface Template {
  id: TemplateId
  label: string
  description: string
  theme: (slug: NeighbourhoodSlug) => Theme
  blocks: (name: string) => Block[]
}

const stamps = (...s: string[]): Block => ({ id: uid(), type: 'stamps', stamps: s })

/** Starting points offered when claiming an address and in the builder. Images are left empty on purpose. */
export const TEMPLATES: Template[] = [
  { id: 'starter', label: 'Blank starter', description: 'A heading, a note, a guestbook and a counter.', theme: starterTheme, blocks: starterBlocks },
  {
    id: 'band', label: 'Band page', description: 'Tour dates, links to your music, a guestbook for fans.',
    theme: (slug) => ({ ...starterTheme(slug), pattern: 'starfield', accent: 1 }),
    blocks: (name) => [
      { id: uid(), type: 'header', title: name, subtitle: 'Loud, local and live' },
      { id: uid(), type: 'columns', side: 'left', url: '', alt: 'The band on stage', body: 'We are a band from the neighbourhood. Add a few lines about your sound, who plays what, and where you rehearse.' },
      { id: uid(), type: 'linklist', heading: 'Listen and follow', links: [{ label: 'Our latest record', url: '' }, { label: 'Tour dates', url: '' }, { label: 'Merch table', url: '' }] },
      { id: uid(), type: 'divider', style: 'zigzag' },
      { id: uid(), type: 'guestbook', heading: 'Fan mail' },
      { id: uid(), type: 'counter', label: 'Gig-goers so far' },
    ],
  },
  {
    id: 'recipe', label: 'Recipe page', description: 'One recipe with a photo, ingredients and method.',
    theme: (slug) => ({ ...starterTheme(slug), pattern: 'tiles', fontPair: 'zine' }),
    blocks: (name) => [
      { id: uid(), type: 'header', title: `${name}'s kitchen`, subtitle: 'A recipe worth writing down' },
      { id: uid(), type: 'image', url: '', alt: 'The finished dish', caption: 'Fresh out of the oven' },
      { id: uid(), type: 'text', body: 'Ingredients\n\n2 cups flour, 1 cup sugar, a pinch of salt. Replace this with your own list.' },
      { id: uid(), type: 'text', body: 'Method\n\nMix, bake, share. Tell the story of where this recipe came from.' },
      { id: uid(), type: 'guestbook', heading: 'Tell me how it turned out' },
    ],
  },
  {
    id: 'photos', label: 'Photo wall', description: 'A gallery of six pictures with a short caption.',
    theme: (slug) => ({ ...starterTheme(slug), pattern: 'grid', accent: 2 }),
    blocks: (name) => [
      { id: uid(), type: 'header', title: `${name}'s photo wall`, subtitle: 'Pictures from around here' },
      { id: uid(), type: 'gallery', images: Array.from({ length: 6 }, (_, i) => ({ url: '', alt: `Photo ${i + 1}` })) },
      { id: uid(), type: 'text', body: 'Say where and when these were taken.' },
      stamps('sun', 'star', 'heart'),
      { id: uid(), type: 'guestbook', heading: 'Leave a comment' },
    ],
  },
  {
    id: 'project', label: 'Project page', description: 'What you are making, progress notes and where to follow along.',
    theme: (slug) => ({ ...starterTheme(slug), pattern: 'grid', fontPair: 'typewriter' }),
    blocks: (name) => [
      { id: uid(), type: 'header', title: `${name}: a project`, subtitle: 'Work in progress' },
      { id: uid(), type: 'construction', message: 'Building in public' },
      { id: uid(), type: 'columns', side: 'right', url: '', alt: 'A sketch or screenshot of the project', body: 'What is it, who is it for, and why are you making it? Keep it short.' },
      { id: uid(), type: 'linklist', heading: 'Follow along', links: [{ label: 'Source code', url: '' }, { label: 'Progress log', url: '' }] },
      { id: uid(), type: 'webring' },
      { id: uid(), type: 'counter', label: 'People watching' },
    ],
  },
]

export function getTemplate(id: string): Template | undefined {
  return TEMPLATES.find((t) => t.id === id)
}
