import type { Block } from '../../types'
import GuestbookBlock from './GuestbookBlock'
import HitCounter from './HitCounter'
import {
  ColumnsBlock, ConstructionBlock, DividerBlock, GalleryBlock, HeaderBlock, ImageBlock, LinkListBlock, StampsBlock, TextBlock,
} from './SimpleBlocks'
import {
  AvatarBlock, BookmarksBlock, ButtonsBlock, CountdownBlock, GuestMapBlock, LinkCardBlock, MoodBlock, NowPageBlock, NowPlayingBlock, PollBlock, QuoteBlock, RecipeBlock, SoundBlock, Top8Block,
} from './NewBlocks'
import type { BlockCtx } from './types'
import WebringBlock from './WebringBlock'

/** One renderer for every block type, shared by the public page, the builder preview and (later) export. */
export default function BlockRenderer({ block, ctx }: { block: Block; ctx: BlockCtx }) {
  switch (block.type) {
    case 'header': return <HeaderBlock block={block} level={block.id === ctx.firstHeaderId ? 1 : 2} />
    case 'text': return <TextBlock block={block} />
    case 'image': return <ImageBlock block={block} />
    case 'gallery': return <GalleryBlock block={block} />
    case 'linklist': return <LinkListBlock block={block} />
    case 'guestbook': return <GuestbookBlock heading={block.heading} ctx={ctx} />
    case 'counter': return <HitCounter label={block.label} views={ctx.views} />
    case 'webring': return <WebringBlock ctx={ctx} />
    case 'divider': return <DividerBlock block={block} />
    case 'construction': return <ConstructionBlock block={block} />
    case 'stamps': return <StampsBlock block={block} />
    case 'columns': return <ColumnsBlock block={block} />
    case 'nowplaying': return <NowPlayingBlock block={block} />
    case 'quote': return <QuoteBlock block={block} ctx={ctx} />
    case 'mood': return <MoodBlock block={block} />
    case 'countdown': return <CountdownBlock block={block} ctx={ctx} />
    case 'recipe': return <RecipeBlock block={block} />
    case 'bookmarks': return <BookmarksBlock block={block} />
    case 'top8': return <Top8Block block={block} ctx={ctx} />
    case 'nowpage': return <NowPageBlock block={block} />
    case 'poll': return <PollBlock block={block} ctx={ctx} />
    case 'guestmap': return <GuestMapBlock block={block} />
    case 'linkcard': return <LinkCardBlock block={block} />
    case 'avatar': return <AvatarBlock block={block} />
    case 'buttons': return <ButtonsBlock block={block} />
    case 'sound': return <SoundBlock block={block} ctx={ctx} />
  }
}
