import { describe, expect, it } from 'vitest'
import { castVote, countdownText, daysUntil, emptyPoll, friendHref, isYmd, linkCardInfo, parsePoll, percent, quoteOfDay } from './blockLogic'

const d = (s: string) => new Date(`${s}T12:00:00`)

describe('quoteOfDay', () => {
  const q = ['a', 'b', 'c']
  it('is stable within a day and cycles day by day', () => {
    const one = quoteOfDay(q, d('2025-03-04'))
    expect(quoteOfDay(q, new Date('2025-03-04T01:00:00'))).toBe(one)
    const next = quoteOfDay(q, d('2025-03-05'))
    expect(next).not.toBe(one)
    expect(quoteOfDay(q, d('2025-03-07'))).toBe(one)
  })
  it('ignores blank lines and handles an empty list', () => {
    expect(quoteOfDay(['', '  ', 'only'], d('2025-01-01'))).toBe('only')
    expect(quoteOfDay(['', ' '], d('2025-01-01'))).toBeNull()
  })
})

describe('countdown', () => {
  it('counts whole days', () => {
    expect(daysUntil('2025-03-14', d('2025-03-04'))).toBe(10)
    expect(daysUntil('2025-03-04', d('2025-03-04'))).toBe(0)
    expect(daysUntil('2025-03-01', d('2025-03-04'))).toBe(-3)
  })
  it('survives a clock change', () => {
    expect(daysUntil('2025-11-03', d('2025-10-30'))).toBe(4)
  })
  it('words', () => {
    expect(countdownText('2025-03-05', d('2025-03-04'))).toBe('1 day to go')
    expect(countdownText('2025-03-04', d('2025-03-04'))).toBe('Today!')
    expect(countdownText('2025-03-02', d('2025-03-04'))).toBe('2 days ago')
    expect(countdownText('nope', d('2025-03-04'))).toBe('Pick a date')
  })
  it('validates dates', () => {
    expect(isYmd('2025-02-30')).toBe(false)
    expect(isYmd('2025-02-28')).toBe(true)
  })
})

describe('linkCardInfo', () => {
  it('accepts youtube and spotify over https only', () => {
    expect(linkCardInfo('https://www.youtube.com/watch?v=abc')?.service).toBe('youtube')
    expect(linkCardInfo('https://youtu.be/abc')?.service).toBe('youtube')
    expect(linkCardInfo('https://open.spotify.com/track/1')?.service).toBe('spotify')
  })
  it('rejects other hosts, http, lookalikes and script urls', () => {
    expect(linkCardInfo('http://youtube.com/x')).toBeNull()
    expect(linkCardInfo('https://youtube.com.evil.test/x')).toBeNull()
    expect(linkCardInfo('https://evil.test/youtube.com')).toBeNull()
    expect(linkCardInfo('javascript:alert(1)')).toBeNull()
  })
})

describe('friendHref', () => {
  it('maps homestead addresses to the site', () => {
    expect(friendHref('soho/sam', 'https://h.test')).toBe('https://h.test/soho/sam')
    expect(friendHref('/Soho/Sam/', 'https://h.test')).toBe('https://h.test/soho/sam')
  })
  it('passes safe urls and drops unsafe ones', () => {
    expect(friendHref('https://example.com/me', 'https://h.test')).toBe('https://example.com/me')
    expect(friendHref('javascript:alert(1)', 'https://h.test')).toBeNull()
    expect(friendHref('nowhere/sam', 'https://h.test')).toBeNull()
  })
})

describe('poll', () => {
  it('lets a browser vote once', () => {
    const a = castVote(emptyPoll(3), 1)
    expect(a).toEqual({ voted: 1, counts: [0, 1, 0] })
    expect(castVote(a, 2)).toBe(a)
  })
  it('ignores out of range options', () => {
    const e = emptyPoll(2)
    expect(castVote(e, 5)).toBe(e)
  })
  it('parses stored state defensively', () => {
    expect(parsePoll('not json', 2)).toEqual(emptyPoll(2))
    expect(parsePoll(JSON.stringify({ voted: 9, counts: [1, -4, 'x'] }), 3)).toEqual({ voted: null, counts: [1, 0, 0] })
    expect(parsePoll(null, 2)).toEqual(emptyPoll(2))
  })
  it('percent', () => {
    expect(percent([1, 3], 1)).toBe(75)
    expect(percent([0, 0], 0)).toBe(0)
  })
})
