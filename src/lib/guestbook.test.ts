import { describe, expect, it } from 'vitest'
import { checkEntry, friendlyTime, spamReason, toPlainText } from './guestbook'

describe('guestbook', () => {
  it('strips html', () => {
    expect(toPlainText('I <3 you all')).toBe('I <3 you all')
    expect(toPlainText('2 < 3 and fun')).toBe('2 < 3 and fun')
    expect(toPlainText('Tom &amp; Jerry')).toBe('Tom &amp; Jerry')
    expect(toPlainText('hi <script>alert(1)</script><b>there</b>')).toBe('hi alert(1)there')
  })
  it('validates lengths', () => {
    expect(checkEntry('a'.repeat(51), 'x').ok).toBe(false)
    expect(checkEntry('a', 'x'.repeat(501)).ok).toBe(false)
    expect(checkEntry('', 'x').ok).toBe(false)
    expect(checkEntry('a', '  ').ok).toBe(false)
    const varied = Array.from({ length: 200 }, (_, i) => `w${i}`).join(' ').slice(0, 500)
    expect(checkEntry('a'.repeat(50), varied).ok).toBe(true)
  })
  it('formats time', () => {
    const now = Date.now()
    expect(friendlyTime(new Date(now - 1000).toISOString(), now)).toBe('just now')
    expect(friendlyTime(new Date(now - 3 * 3600_000).toISOString(), now)).toBe('3 hours ago')
  })
  describe('spam', () => {
    it('allows normal messages, including one or two links', () => {
      expect(spamReason('Loved the page, the colours are great!')).toBeNull()
      expect(spamReason('Great band. Their tape is here: https://example.org/tape and they play on Friday night downtown.')).toBeNull()
      expect(spamReason('See www.a.com and www.b.com for photos from the whole summer trip, both are fun.')).toBeNull()
      expect(spamReason('no no no, I really mean it')).toBeNull()
    })
    it('rejects more than two links', () => {
      expect(spamReason('hello https://a.com https://b.com https://c.com and a long enough sentence here')).toMatch(/Too many links/)
    })
    it('rejects messages that are mostly a link', () => {
      expect(spamReason('hi https://spam.example/buy-pills-now-cheap-cheap')).toMatch(/mostly a link/)
    })
    it('rejects long runs of one character', () => {
      expect(spamReason('wooooooooooooooow')).toMatch(/run of the same character/)
      expect(spamReason('woooow, nice')).toBeNull()
    })
    it('rejects the same word repeated', () => {
      expect(spamReason('buy buy buy buy now')).toMatch(/repeated/)
      expect(spamReason('Buy buy BUY buy now')).toMatch(/repeated/)
      expect(spamReason('buy it, buy it, buy it')).toBeNull()
    })
    it('is applied by checkEntry on the message field', () => {
      const r = checkEntry('Bot', 'x'.repeat(20))
      expect(r.ok).toBe(false)
      if (!r.ok) expect(r.field).toBe('message')
    })
  })
})
