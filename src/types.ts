export type NeighbourhoodSlug =
  | 'siliconvalley' | 'heartland' | 'soho' | 'sunsetstrip' | 'enchantedforest' | 'motorcity'

export type Pattern = 'starfield' | 'tiles' | 'clouds' | 'grid' | 'plain' | 'netscape' | 'stripes' | 'ruled'
export type FontPair = 'press' | 'zine' | 'typewriter' | 'netscape'
export type DividerStyle = 'line' | 'dots' | 'rainbow' | 'zigzag' | 'dashed' | 'checker' | 'wave' | 'stars'

/** Material of the street sign: each neighbourhood has its own. */
export type SignStyle = 'plate' | 'wood' | 'enamel' | 'neon' | 'mossy' | 'hazard'

export interface Neighbourhood {
  slug: NeighbourhoodSlug
  name: string
  tagline: string
  vibe: string
  /** 5 colours: [0] main, [1] second, [2] third, [3] dark, [4] light tint */
  palette: [string, string, string, string, string]
  pattern: Pattern
  /** Street sign look on the public page. */
  sign: SignStyle
}

export interface Theme {
  pattern: Pattern
  fontPair: FontPair
  /** index into neighbourhood palette (0-2) */
  accent: number
  /** Optional custom accent as '#rrggbb'. Overrides the palette accent when set. */
  customAccent?: string
  /** Opt-in pixel trail behind the cursor on the live page. Off unless true. */
  cursorTrail?: boolean
  /** Opt-in skippable "dial-up" loading screen on the live page. Off unless true. */
  dialup?: boolean
  /** BCP 47 language of the page content, e.g. 'en' or 'ar'. Absent means English. Sets lang and dir (RTL languages). */
  lang?: string
  /** ISO time of the last save, stamped by the repo. Shown as "Last updated". */
  updatedAt?: string
}

export interface LinkItem { label: string; url: string }
export interface GalleryImage { url: string; alt: string }

export interface BookmarkItem { label: string; url: string; note: string }
export interface FriendItem { name: string; url: string }
export interface NowItem { label: string; text: string }
export interface WebButton { text: string; bg: string; fg: string; url: string }

export type BlockSpacing = 'tight' | 'normal' | 'roomy'

interface BaseBlock {
  id: string
  /** Optional '#rrggbb' background override for the block's card. */
  bg?: string
  /** Vertical breathing room around the block. Default is normal. */
  space?: BlockSpacing
}
export type Block =
  | (BaseBlock & { type: 'header'; title: string; subtitle: string })
  | (BaseBlock & { type: 'text'; body: string })
  | (BaseBlock & { type: 'image'; url: string; alt: string; caption: string })
  | (BaseBlock & { type: 'gallery'; images: GalleryImage[] })
  | (BaseBlock & { type: 'linklist'; heading: string; links: LinkItem[] })
  | (BaseBlock & { type: 'guestbook'; heading: string })
  | (BaseBlock & { type: 'counter'; label: string })
  | (BaseBlock & { type: 'webring' })
  | (BaseBlock & { type: 'divider'; style: DividerStyle })
  | (BaseBlock & { type: 'construction'; message: string })
  | (BaseBlock & { type: 'stamps'; stamps: string[] })
  | (BaseBlock & { type: 'columns'; side: 'left' | 'right'; url: string; alt: string; body: string })
  | (BaseBlock & { type: 'nowplaying'; label: string; text: string })
  | (BaseBlock & { type: 'quote'; heading: string; quotes: string[] })
  | (BaseBlock & { type: 'mood'; mood: string; status: string })
  | (BaseBlock & { type: 'countdown'; label: string; date: string })
  | (BaseBlock & { type: 'recipe'; title: string; serves: string; time: string; ingredients: string[]; steps: string })
  | (BaseBlock & { type: 'bookmarks'; heading: string; items: BookmarkItem[] })
  | (BaseBlock & { type: 'top8'; heading: string; friends: FriendItem[] })
  | (BaseBlock & { type: 'nowpage'; heading: string; items: NowItem[] })
  | (BaseBlock & { type: 'poll'; question: string; options: string[] })
  | (BaseBlock & { type: 'guestmap'; heading: string; places: string[] })
  | (BaseBlock & { type: 'linkcard'; title: string; url: string })
  | (BaseBlock & { type: 'avatar'; url: string; alt: string })
  | (BaseBlock & { type: 'buttons'; heading: string; buttons: WebButton[] })
  | (BaseBlock & { type: 'sound'; label: string })

export type BlockType = Block['type']

export interface Homestead {
  id: string
  neighbourhood: NeighbourhoodSlug
  name: string
  title: string
  theme: Theme
  blocks: Block[]
  published: boolean
  createdAt: string
}

export interface GuestbookEntry {
  id: string
  homesteadId: string
  author: string
  message: string
  createdAt: string
  /** Owner-only moderation state. Absent on entries from older data. */
  seen?: boolean
  hidden?: boolean
  pinned?: boolean
  reply?: string
  repliedAt?: string
  /** Stamp id -> count. */
  reactions?: Record<string, number>
}

export interface PageStamp { stamper: string; stamp: string; createdAt: string }
export interface Bulletin { neighbourhood: NeighbourhoodSlug; note: string; homesteadId: string | null; updatedAt: string }
export interface PageStats { views: number; entries: number; stamps: number }
