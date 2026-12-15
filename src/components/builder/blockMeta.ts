import {
  BookOpen, Bookmark, CalendarClock, ChefHat, Hash, Headphones, MapPin, Music, Quote, Smile, SquareUser, Users, Vote, Volume2, Newspaper, MousePointer2, HardHat, Columns2, Heading1, Image, Images, Link, Link2, Minus, Stamp, Type, type LucideIcon,
} from 'lucide-react'
import type { Block, BlockType } from '../../types'

export const BLOCK_META: Record<BlockType, { label: string; hint: string; Icon: LucideIcon }> = {
  header: { label: 'Heading', hint: 'A big title with a subtitle', Icon: Heading1 },
  text: { label: 'Text', hint: 'Paragraphs about you', Icon: Type },
  image: { label: 'Image', hint: 'One picture with a caption', Icon: Image },
  gallery: { label: 'Gallery', hint: 'Up to six pictures', Icon: Images },
  linklist: { label: 'Link list', hint: 'Your favourite places on the web', Icon: Link },
  guestbook: { label: 'Guestbook', hint: 'Let visitors sign', Icon: BookOpen },
  counter: { label: 'Hit counter', hint: 'Count your visitors', Icon: Hash },
  webring: { label: 'Webring', hint: 'Hop between neighbours', Icon: Link2 },
  divider: { label: 'Divider', hint: 'A line to separate sections', Icon: Minus },
  construction: { label: 'Under construction', hint: 'Hazard stripes, very 1998', Icon: HardHat },
  stamps: { label: 'Stamp wall', hint: 'Little badges of honour', Icon: Stamp },
  columns: { label: 'Picture and text', hint: 'Picture on one side, words on the other', Icon: Columns2 },
  nowplaying: { label: 'Now playing', hint: 'The song on your stereo', Icon: Headphones },
  quote: { label: 'Quote of the day', hint: 'A new quote from your list each day', Icon: Quote },
  mood: { label: 'Mood and status', hint: 'How you are doing today', Icon: Smile },
  countdown: { label: 'Countdown', hint: 'Days until something you care about', Icon: CalendarClock },
  recipe: { label: 'Recipe card', hint: 'Ingredients and method', Icon: ChefHat },
  bookmarks: { label: 'Bookmark shelf', hint: 'Links with a note on each', Icon: Bookmark },
  top8: { label: 'Top 8 friends', hint: 'Link to other homesteads', Icon: Users },
  nowpage: { label: 'Now page', hint: 'What you are up to these days', Icon: Newspaper },
  poll: { label: 'Poll', hint: 'One question, votes kept in each browser', Icon: Vote },
  guestmap: { label: 'Guest map', hint: 'Cities your visitors come from, typed by you', Icon: MapPin },
  linkcard: { label: 'YouTube or Spotify card', hint: 'A link card, no embedded player', Icon: Music },
  avatar: { label: 'Pixel avatar', hint: 'Draw a 16 by 16 picture of yourself', Icon: SquareUser },
  buttons: { label: '88x31 buttons', hint: 'Make and show tiny web buttons', Icon: MousePointer2 },
  sound: { label: 'Sound toggle', hint: 'Chiptune that only plays when asked', Icon: Volume2 },
}

export const BLOCK_ORDER: BlockType[] = ['header', 'text', 'image', 'gallery', 'linklist', 'guestbook', 'counter', 'webring', 'divider', 'construction', 'stamps', 'columns', 'nowplaying', 'quote', 'mood', 'countdown', 'recipe', 'bookmarks', 'top8', 'nowpage', 'poll', 'guestmap', 'linkcard', 'avatar', 'buttons', 'sound']

export interface BlockCategory { id: string; label: string; chip: string; types: BlockType[] }

/** Palette groups. Every block type appears in exactly one group (tested). `chip` is the tint behind each tile's icon. */
export const CATEGORIES: BlockCategory[] = [
  { id: 'basics', label: 'Basics', chip: 'bg-sun', types: ['header', 'text', 'columns', 'divider', 'construction'] },
  { id: 'media', label: 'Media', chip: 'bg-sky-tint', types: ['image', 'gallery', 'avatar', 'nowplaying', 'linkcard', 'sound'] },
  { id: 'community', label: 'Community', chip: 'bg-moss-tint', types: ['guestbook', 'counter', 'webring', 'top8', 'poll', 'guestmap'] },
  { id: 'fun', label: 'Fun', chip: 'bg-brick-tint', types: ['stamps', 'buttons', 'mood', 'quote', 'countdown'] },
  { id: 'info', label: 'Info', chip: 'bg-plum-tint', types: ['linklist', 'bookmarks', 'recipe', 'nowpage'] },
]

/** Group block types for the palette, keeping category order and dropping empty groups. */
export function groupBlocks(types: BlockType[]): { category: BlockCategory; types: BlockType[] }[] {
  const keep = new Set(types)
  return CATEGORIES.map((category) => ({ category, types: category.types.filter((t) => keep.has(t)) })).filter((g) => g.types.length > 0)
}

/** One short line describing a block's content, for the block list. */
export function blockSummary(b: Block): string {
  switch (b.type) {
    case 'header': return b.title
    case 'text': return b.body.replace(/\s+/g, ' ')
    case 'image': return b.caption || b.alt || b.url
    case 'gallery': return `${b.images.length} picture${b.images.length === 1 ? '' : 's'}`
    case 'linklist': return b.heading
    case 'guestbook': return b.heading
    case 'counter': return b.label
    case 'webring': return 'Neighbourhood webring'
    case 'divider': return `${b.style} style`
    case 'construction': return b.message
    case 'stamps': return `${b.stamps.length} stamp${b.stamps.length === 1 ? '' : 's'}`
    case 'columns': return b.body.replace(/\s+/g, ' ')
    case 'nowplaying': return b.text
    case 'quote': return `${b.quotes.filter((q) => q.trim()).length} quotes`
    case 'mood': return b.mood
    case 'countdown': return `${b.label} ${b.date}`.trim()
    case 'recipe': return b.title
    case 'bookmarks': return `${b.items.length} bookmark${b.items.length === 1 ? '' : 's'}`
    case 'top8': return `${b.friends.length} friend${b.friends.length === 1 ? '' : 's'}`
    case 'nowpage': return b.heading
    case 'poll': return b.question
    case 'guestmap': return `${b.places.filter((p) => p.trim()).length} places`
    case 'linkcard': return b.title || b.url
    case 'avatar': return b.alt || 'Pixel avatar'
    case 'buttons': return `${b.buttons.length} button${b.buttons.length === 1 ? '' : 's'}`
    case 'sound': return b.label
  }
}
