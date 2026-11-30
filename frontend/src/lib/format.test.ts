import { describe, expect, it } from 'vitest'
import {
  ago,
  date,
  dateShort,
  dateTime,
  daysAway,
  dueLabel,
  initials,
  money,
  moneyShort,
  monthLabel,
  nowInput,
  percent,
  plural,
  todayIso,
  websiteHref,
} from './format'

const NOW = new Date(2026, 10, 29, 14, 0) // Nov 29, 2026, 2:00 PM, local time

describe('money', () => {
  it('shows whole dollars with separators', () => {
    expect(money(12500)).toBe('$12,500')
    expect(money(0)).toBe('$0')
    expect(money(1_000_000_000)).toBe('$1,000,000,000')
  })
  it('shortens for chart axes', () => {
    expect(moneyShort(0)).toBe('$0')
    expect(moneyShort(85_000)).toBe('$85K')
    expect(moneyShort(1_200_000)).toBe('$1.2M')
    expect(moneyShort(2_000_000)).toBe('$2M')
    expect(moneyShort(450)).toBe('$450')
  })
})

describe('numbers and words', () => {
  it('shows percentages, plurals and initials', () => {
    expect(percent(75)).toBe('75%')
    expect(plural(1, 'deal')).toBe('1 deal')
    expect(plural(2, 'deal')).toBe('2 deals')
    expect(plural(3, 'activity', 'activities')).toBe('3 activities')
    expect(initials('Maya Chen')).toBe('MC')
    expect(initials('Daniel Okafor Jr')).toBe('DO')
  })
})

describe('dates', () => {
  it('formats dates and times', () => {
    expect(date('2026-03-12')).toBe('Mar 12, 2026')
    expect(dateTime('2026-03-12T14:30:00')).toBe('Mar 12, 2026, 2:30 PM')
    expect(dateShort('2026-12-02', NOW)).toBe('Dec 2')
    expect(dateShort('2025-03-03', NOW)).toBe('Mar 3, 2025')
  })

  it('never moves a date-only string a day', () => {
    expect(date('2026-01-01')).toBe('Jan 1, 2026')
    expect(todayIso(new Date(2026, 0, 1, 0, 5))).toBe('2026-01-01')
  })

  it('writes now as a date-and-time field does', () => {
    expect(nowInput(NOW)).toBe('2026-11-29T14:00')
  })

  it('names the month a chart bar stands for', () => {
    expect(monthLabel('2026-11')).toBe('Nov')
    expect(monthLabel('2026-01', 'long')).toBe('Jan 2026')
  })

  it('says when a follow-up is due', () => {
    expect(dueLabel('2026-11-26', NOW)).toBe('3 days overdue')
    expect(dueLabel('2026-11-28', NOW)).toBe('1 day overdue')
    expect(dueLabel('2026-11-29', NOW)).toBe('Today')
    expect(dueLabel('2026-11-30', NOW)).toBe('Tomorrow')
    expect(dueLabel('2026-12-02', NOW)).toBe('Dec 2')
    expect(daysAway('2026-12-02', NOW)).toBe('in 3 days')
  })

  it('says how long ago', () => {
    expect(ago('2026-11-29T13:59:40', NOW)).toBe('Just now')
    expect(ago('2026-11-29T13:55:00', NOW)).toBe('5 minutes ago')
    expect(ago('2026-11-29T13:59:00', NOW)).toBe('1 minute ago')
    expect(ago('2026-11-29T12:00:00', NOW)).toBe('2 hours ago')
    expect(ago('2026-11-28T23:30:00', NOW)).toBe('Yesterday')
    expect(ago('2026-03-03T10:00:00', NOW)).toBe('Mar 3')
    expect(ago('2025-03-03T10:00:00', NOW)).toBe('Mar 3, 2025')
  })
})

describe('websites', () => {
  it('adds https:// only when there is no scheme', () => {
    expect(websiteHref('acme.example')).toBe('https://acme.example')
    expect(websiteHref('http://acme.example')).toBe('http://acme.example')
    expect(websiteHref('HTTPS://acme.example/about')).toBe('HTTPS://acme.example/about')
  })

  it('never makes a link that runs script or leaves http and https', () => {
    expect(websiteHref('javascript://%0aalert(1)')).toBeNull()
    expect(websiteHref('JavaScript://x')).toBeNull()
    expect(websiteHref('ftp://files.acme.example')).toBeNull()
    // With no "//", the value is read as a host name, so it stays an https link.
    expect(websiteHref('javascript:alert(1)')).toBe('https://javascript:alert(1)')
  })
})
