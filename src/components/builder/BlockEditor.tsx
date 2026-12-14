import { Link2, Plus, Trash2 } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { checkLinks, type LinkResult } from '../../lib/linkCheck'
import type { Block, BlockSpacing, DividerStyle } from '../../types'
import { STAMPS } from '../blocks/stamps'
import { BLOCK_META } from './blockMeta'
import ColorField from './ColorField'
import { Field, TextInput, urlError } from './fields'
import ImageSource from './ImageSource'
import { Avatar, Bookmarks, Buttons, Countdown, GuestMap, LinkCard, Mood, NowPage, NowPlaying, Poll, Quotes, Recipe, SoundEd, Top8 } from './NewBlockEditors'

type Of<T extends Block['type']> = Extract<Block, { type: T }>

function Header({ b, set }: { b: Of<'header'>; set: (b: Block) => void }) {
  return (<>
    <TextInput label="Title" value={b.title} max={80} onChange={(title) => set({ ...b, title })} />
    <TextInput label="Subtitle" value={b.subtitle} max={140} onChange={(subtitle) => set({ ...b, subtitle })} />
  </>)
}

function Text({ b, set }: { b: Of<'text'>; set: (b: Block) => void }) {
  return (
    <Field label="Text" hint="Leave a blank line between paragraphs.">
      {({ id, describedBy }) => <textarea id={id} className="field min-h-40" rows={7} maxLength={3000} value={b.body} aria-describedby={describedBy} onChange={(e) => set({ ...b, body: e.target.value })} />}
    </Field>
  )
}

function ImageEd({ b, set, pageBytes }: { b: Of<'image'>; set: (b: Block) => void; pageBytes: number }) {
  return (<>
    <ImageSource label="Image web address" url={b.url} alt={b.alt} pageBytes={pageBytes} onUrl={(url) => set({ ...b, url })} />
    <TextInput label="Alt text" value={b.alt} max={200} hint="Describe the picture for people who cannot see it." onChange={(alt) => set({ ...b, alt })} />
    <TextInput label="Caption" value={b.caption} max={200} onChange={(caption) => set({ ...b, caption })} />
  </>)
}

function Gallery({ b, set, pageBytes }: { b: Of<'gallery'>; set: (b: Block) => void; pageBytes: number }) {
  const upd = (i: number, patch: Partial<{ url: string; alt: string }>) => set({ ...b, images: b.images.map((im, j) => (j === i ? { ...im, ...patch } : im)) })
  return (<>
    {b.images.map((im, i) => (
      <fieldset key={i} className="grid gap-3 rounded-chunk border-[3px] border-ink p-3">
        <legend className="px-1 font-display text-xs uppercase">Picture {i + 1}</legend>
        <ImageSource label="Web address" url={im.url} alt={im.alt} pageBytes={pageBytes} onUrl={(url) => upd(i, { url })} />
        <TextInput label="Alt text" value={im.alt} max={200} onChange={(alt) => upd(i, { alt })} />
        <button type="button" className="btn btn-paper justify-self-start" onClick={() => set({ ...b, images: b.images.filter((_, j) => j !== i) })}><Trash2 aria-hidden size={16} /> Remove picture {i + 1}</button>
      </fieldset>
    ))}
    {b.images.length === 0 && <p className="text-neutral-700">No pictures yet. Add one below.</p>}
    <button type="button" className="btn btn-paper justify-self-start" disabled={b.images.length >= 6} onClick={() => set({ ...b, images: [...b.images, { url: '', alt: '' }] })}><Plus aria-hidden size={16} /> Add picture</button>
    {b.images.length >= 6 && <p className="text-sm text-neutral-700">Galleries hold up to six pictures.</p>}
  </>)
}

function LinkList({ b, set }: { b: Of<'linklist'>; set: (b: Block) => void }) {
  const [results, setResults] = useState<LinkResult[] | null>(null)
  const upd = (i: number, patch: Partial<{ label: string; url: string }>) => set({ ...b, links: b.links.map((l, j) => (j === i ? { ...l, ...patch } : l)) })
  return (<>
    <TextInput label="Heading" value={b.heading} max={80} onChange={(heading) => set({ ...b, heading })} />
    {b.links.map((l, i) => (
      <fieldset key={i} className="grid gap-3 rounded-chunk border-[3px] border-ink p-3">
        <legend className="px-1 font-display text-xs uppercase">Link {i + 1}</legend>
        <TextInput label="Label" value={l.label} max={80} onChange={(label) => upd(i, { label })} />
        <TextInput label="Web address" value={l.url} max={500} placeholder="https://..." error={urlError(l.url)} onChange={(url) => upd(i, { url })} />
        <button type="button" className="btn btn-paper justify-self-start" onClick={() => set({ ...b, links: b.links.filter((_, j) => j !== i) })}><Trash2 aria-hidden size={16} /> Remove link {i + 1}</button>
      </fieldset>
    ))}
    {b.links.length === 0 && <p className="text-neutral-700">No links yet. Add your first one below.</p>}
    <button type="button" className="btn btn-paper justify-self-start" disabled={b.links.length >= 10} onClick={() => set({ ...b, links: [...b.links, { label: '', url: '' }] })}><Plus aria-hidden size={16} /> Add link</button>
    <div className="grid gap-2 rounded-chunk border-[3px] border-dashed border-ink p-3">
      <button type="button" className="btn btn-paper justify-self-start" onClick={() => setResults(checkLinks(b.links))}><Link2 aria-hidden size={16} /> Check my links</button>
      <p className="text-sm text-neutral-700">This checks that each address is well formed, uses https and is not repeated. It cannot tell whether the other website is online: browsers do not let one site look inside another, and this site's security policy blocks it too.</p>
      {results && (
        <ul role="status" aria-label="Link check results" className="grid gap-1 text-sm">
          {results.length === 0 && <li>There are no links to check.</li>}
          {results.map((r) => <li key={r.index} className={r.kind === 'ok' ? 'text-emerald-800' : 'font-medium text-red-700'}>{r.message}</li>)}
        </ul>
      )}
    </div>
  </>)
}

const DIVIDER_STYLES: { id: DividerStyle; label: string }[] = [
  { id: 'line', label: 'Line' }, { id: 'dots', label: 'Dots' }, { id: 'rainbow', label: 'Rainbow' }, { id: 'zigzag', label: 'Zigzag' },
  { id: 'dashed', label: 'Dashed' }, { id: 'checker', label: 'Checker' }, { id: 'wave', label: 'Wave' }, { id: 'stars', label: 'Crosses' },
]

function Divider({ b, set }: { b: Of<'divider'>; set: (b: Block) => void }) {
  return (
    <fieldset>
      <legend className="mb-2 font-display text-xs uppercase">Style</legend>
      <div className="grid grid-cols-2 gap-2">
        {DIVIDER_STYLES.map((s) => (
          <button key={s.id} type="button" aria-pressed={b.style === s.id} onClick={() => set({ ...b, style: s.id })}
            className={`btn !text-xs ${b.style === s.id ? 'btn-brick' : 'btn-paper'}`}>{s.label}</button>
        ))}
      </div>
    </fieldset>
  )
}

function Stamps({ b, set }: { b: Of<'stamps'>; set: (b: Block) => void }) {
  const toggle = (id: string) => set({ ...b, stamps: b.stamps.includes(id) ? b.stamps.filter((s) => s !== id) : [...b.stamps, id] })
  return (
    <fieldset>
      <legend className="mb-1 font-display text-xs uppercase">Pick your stamps</legend>
      <p className="mb-2 text-sm text-neutral-700">{b.stamps.length} of {STAMPS.length} on the wall.</p>
      <div className="grid grid-cols-4 gap-2">
        {STAMPS.map(({ id, label, Icon }) => {
          const on = b.stamps.includes(id)
          return (
            <button key={id} type="button" aria-pressed={on} aria-label={label} title={label} onClick={() => toggle(id)}
              className={`flex size-14 items-center justify-center rounded-chunk border-[3px] border-ink transition-[transform,background-color] duration-150 hover:bg-sun active:scale-95 ${on ? 'bg-sun shadow-hard-sm' : 'border-dashed bg-white'}`}>
              <Icon aria-hidden size={26} strokeWidth={2.5} />
            </button>
          )
        })}
      </div>
    </fieldset>
  )
}

function Columns({ b, set, pageBytes }: { b: Of<'columns'>; set: (b: Block) => void; pageBytes: number }) {
  return (<>
    <fieldset>
      <legend className="mb-2 font-display text-xs uppercase">Picture position</legend>
      <div className="grid grid-cols-2 gap-2">
        {(['left', 'right'] as const).map((side) => (
          <button key={side} type="button" aria-pressed={b.side === side} onClick={() => set({ ...b, side })}
            className={`btn !text-xs ${b.side === side ? 'btn-brick' : 'btn-paper'}`}>{side === 'left' ? 'Picture on the left' : 'Picture on the right'}</button>
        ))}
      </div>
      <p className="mt-1 text-sm text-neutral-700">On a narrow screen the picture always sits above the text.</p>
    </fieldset>
    <ImageSource label="Image web address" url={b.url} alt={b.alt} pageBytes={pageBytes} onUrl={(url) => set({ ...b, url })} />
    <TextInput label="Alt text" value={b.alt} max={200} hint="Describe the picture for people who cannot see it." onChange={(alt) => set({ ...b, alt })} />
    <Field label="Text" hint="Leave a blank line between paragraphs.">
      {({ id, describedBy }) => <textarea id={id} className="field min-h-32" rows={5} maxLength={1500} value={b.body} aria-describedby={describedBy} onChange={(e) => set({ ...b, body: e.target.value })} />}
    </Field>
  </>)
}

const SPACING: { id: BlockSpacing; label: string }[] = [{ id: 'tight', label: 'Tight' }, { id: 'normal', label: 'Normal' }, { id: 'roomy', label: 'Roomy' }]

function BlockLook({ b, set }: { b: Block; set: (b: Block) => void }) {
  const space = b.space ?? 'normal'
  return (
    <fieldset className="grid gap-3 rounded-chunk border-[3px] border-ink p-3">
      <legend className="px-1 font-display text-xs uppercase">Block look</legend>
      <div>
        <p className="mb-1 font-display text-xs uppercase">Spacing around this block</p>
        <div className="grid grid-cols-3 gap-2">
          {SPACING.map((s) => (
            <button key={s.id} type="button" aria-pressed={space === s.id}
              onClick={() => { const { space: _drop, ...rest } = b; void _drop; set((s.id === 'normal' ? rest : { ...rest, space: s.id }) as Block) }}
              className={`btn !px-2 !text-xs ${space === s.id ? 'btn-brick' : 'btn-paper'}`}>{s.label}</button>
          ))}
        </div>
      </div>
      {b.type !== 'divider' && (
        <ColorField label="Background colour" value={b.bg} hint="Leave empty to use the theme. Text switches to white or dark automatically."
          onChange={(bg) => set({ ...b, bg })}
          onReset={() => { const { bg: _drop, ...rest } = b; void _drop; set(rest as Block) }} />
      )}
    </fieldset>
  )
}

export default function BlockEditor({ block, onChange, pageBytes = 0 }: { block: Block; onChange: (b: Block) => void; pageBytes?: number }) {
  const { label } = BLOCK_META[block.type]
  let body: ReactNode
  switch (block.type) {
    case 'header': body = <Header b={block} set={onChange} />; break
    case 'text': body = <Text b={block} set={onChange} />; break
    case 'image': body = <ImageEd b={block} set={onChange} pageBytes={pageBytes} />; break
    case 'gallery': body = <Gallery b={block} set={onChange} pageBytes={pageBytes} />; break
    case 'linklist': body = <LinkList b={block} set={onChange} />; break
    case 'guestbook': body = (<>
      <TextInput label="Heading" value={block.heading} max={80} onChange={(heading) => onChange({ ...block, heading })} />
      <p className="rounded-chunk bg-neutral-100 p-3 text-sm">Signatures show up in the preview. As the owner you will see a Delete button under each entry.</p>
    </>); break
    case 'counter': body = <TextInput label="Label" value={block.label} max={60} onChange={(l) => onChange({ ...block, label: l })} />; break
    case 'webring': body = <p className="rounded-chunk bg-neutral-100 p-3">Nothing to edit. This block links to the other homesteads in your neighbourhood and updates by itself.</p>; break
    case 'divider': body = <Divider b={block} set={onChange} />; break
    case 'construction': body = <TextInput label="Message" value={block.message} max={80} onChange={(message) => onChange({ ...block, message })} />; break
    case 'stamps': body = <Stamps b={block} set={onChange} />; break
    case 'columns': body = <Columns b={block} set={onChange} pageBytes={pageBytes} />; break
    case 'nowplaying': body = <NowPlaying b={block} set={onChange} />; break
    case 'quote': body = <Quotes b={block} set={onChange} />; break
    case 'mood': body = <Mood b={block} set={onChange} />; break
    case 'countdown': body = <Countdown b={block} set={onChange} />; break
    case 'recipe': body = <Recipe b={block} set={onChange} />; break
    case 'bookmarks': body = <Bookmarks b={block} set={onChange} />; break
    case 'top8': body = <Top8 b={block} set={onChange} />; break
    case 'nowpage': body = <NowPage b={block} set={onChange} />; break
    case 'poll': body = <Poll b={block} set={onChange} />; break
    case 'guestmap': body = <GuestMap b={block} set={onChange} />; break
    case 'linkcard': body = <LinkCard b={block} set={onChange} />; break
    case 'avatar': body = <Avatar b={block} set={onChange} />; break
    case 'buttons': body = <Buttons b={block} set={onChange} />; break
    case 'sound': body = <SoundEd b={block} set={onChange} />; break
  }
  return (
    <section aria-label={`${label} settings`} className="grid gap-4">
      <h3 className="text-lg uppercase">{label} settings</h3>
      {body}
      <BlockLook b={block} set={onChange} />
    </section>
  )
}
