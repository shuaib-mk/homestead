import { ExternalLink, HardHat, ImageOff, RotateCw } from 'lucide-react'
import { useState } from 'react'
import { safeImageUrl, safeUrl } from '../../lib/safeUrl'
import type { Block } from '../../types'
import { getStamp } from './stamps'

type Of<T extends Block['type']> = Extract<Block, { type: T }>

export function HeaderBlock({ block, level }: { block: Of<'header'>; level: 1 | 2 }) {
  const H = level === 1 ? 'h1' : 'h2'
  return (
    <div className="hs-card hs-accent p-6 text-center @2xl:p-8">
      <H className="text-2xl uppercase leading-tight @2xl:text-4xl" style={{ fontFamily: 'var(--hs-heading)' }}>{block.title}</H>
      {block.subtitle && <p className="mt-2 text-lg opacity-90">{block.subtitle}</p>}
    </div>
  )
}

export function TextBlock({ block }: { block: Of<'text'> }) {
  const paras = block.body.split(/\n{2,}/).filter((p) => p.trim())
  return (
    <div className="hs-card bg-white p-5 @2xl:p-6">
      {paras.length === 0 && <p className="text-neutral-600">Nothing written here yet.</p>}
      {paras.map((p, i) => <p key={i} className="whitespace-pre-line text-lg leading-relaxed [&:not(:first-child)]:mt-4">{p}</p>)}
    </div>
  )
}

/** compact drops the sentence in the fallback, for small square tiles (the alt text still labels it). */
export function SafeImg({ url, alt, className, compact }: { url: string; alt: string; className?: string; compact?: boolean }) {
  const [failedFor, setFailedFor] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)
  const src = safeImageUrl(url)
  if (!src || failedFor === src) {
    return (
      <div className={`flex h-full ${compact ? "" : "min-h-32"} flex-col items-center justify-center gap-2 overflow-auto bg-neutral-100 p-2 text-center text-sm [overflow-wrap:anywhere] @sm:p-4 text-neutral-700 ${className ?? ''}`} role="img" aria-label={alt || 'Image unavailable'}>
        <ImageOff aria-hidden size={28} />
        <span className={compact ? 'sr-only' : undefined}>{src ? 'This image could not be loaded.' : 'No image yet.'}</span>
        {src && (
          <button type="button" className="btn btn-paper !min-h-11 !px-3 !text-xs" onClick={() => { setFailedFor(null); setAttempt((n) => n + 1) }}>
            <RotateCw aria-hidden size={14} /> Try again
          </button>
        )}
      </div>
    )
  }
  return <img key={attempt} src={src} alt={alt} loading="lazy" onError={() => setFailedFor(src)} className={`block h-full w-full object-cover ${className ?? ''}`} />
}

export function ImageBlock({ block }: { block: Of<'image'> }) {
  return (
    <figure className="hs-card overflow-hidden bg-white">
      <div className="aspect-[16/10] bg-neutral-100"><SafeImg url={block.url} alt={block.alt} /></div>
      {block.caption && <figcaption className="border-t-[3px] border-ink p-3 text-center">{block.caption}</figcaption>}
    </figure>
  )
}

export function GalleryBlock({ block }: { block: Of<'gallery'> }) {
  const images = block.images.slice(0, 6)
  return (
    <div className="hs-card grid grid-cols-2 gap-3 bg-white p-3 @2xl:grid-cols-3">
      {images.map((img, i) => (
        <div key={i} className="aspect-square overflow-hidden rounded-chunk border-[3px] border-ink"><SafeImg url={img.url} alt={img.alt} compact /></div>
      ))}
    </div>
  )
}

export function LinkListBlock({ block }: { block: Of<'linklist'> }) {
  return (
    <div className="hs-card bg-white p-5 @2xl:p-6">
      <h2 className="mb-3 text-xl uppercase" style={{ fontFamily: 'var(--hs-heading)' }}>{block.heading}</h2>
      <ul className="grid gap-2">
        {block.links.map((l, i) => {
          const href = safeUrl(l.url)
          return (
            <li key={i}>
              {href ? (
                <a href={href} target="_blank" rel="noopener noreferrer" className="hs-link group">
                  <span className="min-w-0 flex-1 break-words">{l.label || href}</span>
                  <ExternalLink aria-hidden size={18} className="shrink-0" />
                  <span className="sr-only">(opens in a new tab)</span>
                </a>
              ) : (
                <span className="hs-link opacity-60"><span className="flex-1">{l.label || 'Link needs a web address'}</span></span>
              )}
            </li>
          )
        })}
        {block.links.length === 0 && <li className="text-neutral-600">No links yet.</li>}
      </ul>
    </div>
  )
}

const DIVIDERS: Record<Of<'divider'>['style'], string> = {
  line: 'hs-div-line', dots: 'hs-div-dots', rainbow: 'hs-div-rainbow', zigzag: 'hs-div-zigzag',
  dashed: 'hs-div-dashed', checker: 'hs-div-checker', wave: 'hs-div-wave', stars: 'hs-div-stars',
}
export function DividerBlock({ block }: { block: Of<'divider'> }) {
  return <div role="separator" className={`h-4 ${DIVIDERS[block.style] ?? DIVIDERS.line}`} />
}

export function ConstructionBlock({ block }: { block: Of<'construction'> }) {
  return (
    <div className="hs-card hs-hazard flex items-center justify-center gap-3 p-4 text-center">
      <HardHat aria-hidden size={28} className="shrink-0" />
      <p className="font-display text-sm uppercase @2xl:text-base">{block.message}</p>
    </div>
  )
}

export function StampsBlock({ block }: { block: Of<'stamps'> }) {
  const stamps = block.stamps.map(getStamp).filter((s): s is NonNullable<typeof s> => !!s)
  return (
    <div className="hs-card flex flex-wrap justify-center gap-3 bg-white p-4">
      {stamps.length === 0 && <p className="text-neutral-600">The stamp wall is empty.</p>}
      {stamps.map(({ id, label, Icon }, i) => (
        <span key={`${id}-${i}`} title={label} role="img" aria-label={label}
          className="hs-stamp" style={{ transform: `rotate(${((i * 37) % 9) - 4}deg)` }}>
          <Icon aria-hidden size={28} strokeWidth={2.5} />
        </span>
      ))}
    </div>
  )
}

export function ColumnsBlock({ block }: { block: Of<'columns'> }) {
  const paras = block.body.split(/\n{2,}/).filter((p) => p.trim())
  return (
    <div className={`hs-card grid items-center gap-4 bg-white p-4 @2xl:grid-cols-2 @2xl:p-5 ${block.side === 'right' ? '@2xl:[&>*:first-child]:order-2' : ''}`}>
      <div className="aspect-[4/3] overflow-hidden rounded-chunk border-[3px] border-ink bg-neutral-100"><SafeImg url={block.url} alt={block.alt} /></div>
      <div>
        {paras.length === 0 && <p className="text-neutral-600">Nothing written here yet.</p>}
        {paras.map((p, i) => <p key={i} className="whitespace-pre-line text-lg leading-relaxed [&:not(:first-child)]:mt-4">{p}</p>)}
      </div>
    </div>
  )
}
