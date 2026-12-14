import type { Homestead, Neighbourhood } from '../../types'

/** Everything a block needs to know about the page it lives on. */
export interface BlockCtx {
  homestead: Homestead
  hood: Neighbourhood
  /** Current hit count, null while loading. */
  views: number | null
  /** Id of the first header block (rendered as the page h1). */
  firstHeaderId?: string
  /** Clock for date-based blocks. Tests and the export pass a fixed time. */
  now?: Date
  /** Site origin, used for links to other homesteads. Empty in the app (relative links). */
  origin?: string
  /** True in the saved HTML copy: interactive blocks show a plain note instead of controls. */
  staticCopy?: boolean
}
