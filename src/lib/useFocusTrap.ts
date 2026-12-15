import { useEffect, type RefObject } from 'react'

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]):not([type=hidden]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

/**
 * While `active`: moves focus into `box`, keeps Tab and Shift+Tab inside it, closes on Escape, and puts focus back
 * on whatever had it before. Used by the phone bottom sheet; desktop dialogs use the native <dialog>.
 */
export function useFocusTrap(box: RefObject<HTMLElement | null>, active: boolean, onClose: () => void) {
  useEffect(() => {
    const el = box.current
    if (!active || !el) return
    const before = document.activeElement as HTMLElement | null
    const items = () => [...el.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((n) => n.offsetParent !== null || n === document.activeElement)
    items()[0]?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (document.querySelector('dialog[open]')) return // a native modal dialog on top (shortcuts, tour) handles its own keys
      if (e.key === 'Escape') { e.preventDefault(); onClose(); return }
      if (e.key !== 'Tab') return
      const list = items()
      if (list.length === 0) { e.preventDefault(); return }
      const first = list[0], last = list[list.length - 1]
      const at = document.activeElement
      if (!el.contains(at)) { e.preventDefault(); first.focus() }
      else if (e.shiftKey && at === first) { e.preventDefault(); last.focus() }
      else if (!e.shiftKey && at === last) { e.preventDefault(); first.focus() }
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      if (before && document.contains(before)) before.focus()
    }
    // onClose is read through the latest closure on each key press by re-subscribing only when `active` flips.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, box])
}
