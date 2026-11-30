// How numbers, money and dates read everywhere (docs/spec.md, "Words").
// Dates from the API are local, with no time zone, so they're read with parseISO:
// `new Date("2026-11-29")` would read the date as UTC and show the day before in the Americas.
import { differenceInCalendarDays, differenceInMinutes, format, isSameYear, parseISO } from 'date-fns'

export function money(dollars: number): string {
  return '$' + Math.round(dollars).toLocaleString('en-US')
}

/** For chart axes: $0, $85K, $1.2M. */
export function moneyShort(dollars: number): string {
  if (dollars === 0) return '$0'
  if (Math.abs(dollars) >= 1_000_000) {
    const millions = dollars / 1_000_000
    return '$' + (Number.isInteger(millions) ? millions : millions.toFixed(1)) + 'M'
  }
  if (Math.abs(dollars) >= 1000) return '$' + Math.round(dollars / 1000) + 'K'
  return '$' + Math.round(dollars)
}

export function percent(value: number): string {
  return `${value}%`
}

export function plural(count: number, one: string, many = `${one}s`): string {
  return `${count} ${count === 1 ? one : many}`
}

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()
}

const toDate = (value: string | Date) => (typeof value === 'string' ? parseISO(value) : value)

/** Mar 12, 2026 */
export function date(value: string | Date): string {
  return format(toDate(value), 'MMM d, yyyy')
}

/** Mar 12, or Mar 12, 2025 when it isn't this year. */
export function dateShort(value: string | Date, now: Date = new Date()): string {
  const day = toDate(value)
  return isSameYear(day, now) ? format(day, 'MMM d') : format(day, 'MMM d, yyyy')
}

/** Mar 12, 2026, 2:30 PM */
export function dateTime(value: string | Date): string {
  return format(toDate(value), 'MMM d, yyyy, h:mm a')
}

/** When a follow-up is due: "3 days overdue", "Today", "Tomorrow", or the date. */
export function dueLabel(value: string, now: Date = new Date()): string {
  return nearDayLabel(differenceInCalendarDays(toDate(value), now)) ?? dateShort(value, now)
}

/** How far ahead a date is, where nearness matters: "Today", "Tomorrow", "in 3 days". */
export function daysAway(value: string, now: Date = new Date()): string {
  const days = differenceInCalendarDays(toDate(value), now)
  return nearDayLabel(days) ?? `in ${days} days`
}

/** "3 days overdue", "Today" or "Tomorrow"; undefined for a day further ahead. */
function nearDayLabel(daysFromToday: number): string | undefined {
  if (daysFromToday < 0) return `${plural(-daysFromToday, 'day')} overdue`
  if (daysFromToday === 0) return 'Today'
  if (daysFromToday === 1) return 'Tomorrow'
  return undefined
}

/** How long ago: "Just now", "5 minutes ago", "2 hours ago", "Yesterday", "Mar 3". */
export function ago(value: string, now: Date = new Date()): string {
  const then = toDate(value)
  const days = differenceInCalendarDays(now, then)
  if (days === 0) {
    const minutes = Math.max(differenceInMinutes(now, then), 0)
    if (minutes < 1) return 'Just now'
    if (minutes < 60) return `${plural(minutes, 'minute')} ago`
    return `${plural(Math.floor(minutes / 60), 'hour')} ago`
  }
  if (days === 1) return 'Yesterday'
  return dateShort(then, now)
}

/** Today as the API and date fields write it: 2026-11-29. */
export function todayIso(now: Date = new Date()): string {
  return format(now, 'yyyy-MM-dd')
}

/** Now, as a date-and-time field writes it: 2026-11-29T14:30. */
export function nowInput(now: Date = new Date()): string {
  return format(now, "yyyy-MM-dd'T'HH:mm")
}

/** The month a chart bar or point stands for: "Nov 2026" from "2026-11". */
export function monthLabel(month: string, style: 'short' | 'long' = 'short'): string {
  const day = parseISO(`${month}-01`)
  return format(day, style === 'short' ? 'MMM' : 'MMM yyyy')
}

/**
 * A website as a link: adds https:// when there's no scheme. Only http and https become links,
 * so a value such as `javascript://...` can never run script: it gives null, and shows as text.
 */
export function websiteHref(website: string): string | null {
  if (/^https?:\/\//i.test(website)) return website
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(website)) return null
  return `https://${website}`
}
