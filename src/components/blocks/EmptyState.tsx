import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'

/** A friendly empty state: round icon badge in the page accent plus one sentence. Reads the page accent variables when inside a themed page. */
export default function EmptyState({ icon: Icon, children }: { icon: LucideIcon; children: ReactNode }) {
  return (
    <div className="empty">
      <span className="empty-icon" aria-hidden><Icon size={22} /></span>
      <p>{children}</p>
    </div>
  )
}
