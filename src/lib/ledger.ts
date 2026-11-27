import type { Deal, DayEntry } from '../types'

export interface Tally {
  days: number
  gross: number
  advances: number
  due: number
}

/** Amount due = days worked x daily rate - advances taken. */
export function tally(deal: Pick<Deal, 'rate' | 'days' | 'advances'>): Tally {
  const days = deal.days.reduce((sum, d) => sum + d.fraction, 0)
  const advances = deal.advances.reduce((sum, a) => sum + a.amount, 0)
  const gross = days * deal.rate
  return { days, gross, advances, due: gross - advances }
}

export const dateKey = (at: number) => {
  const d = new Date(at)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/** One entry per calendar day: logging the same day again replaces it. */
export function upsertDay(days: DayEntry[], fraction: DayEntry['fraction'], at: number): DayEntry[] {
  const date = dateKey(at)
  return [...days.filter((d) => d.date !== date), { date, fraction, at }].sort((a, b) => a.date.localeCompare(b.date))
}

/** Remove the most recent day or advance. Returns null when there is nothing to remove. */
export function undoLast<T extends Pick<Deal, 'days' | 'advances'>>(deal: T): T | null {
  const lastDay = [...deal.days].sort((a, b) => b.at - a.at)[0]
  const lastAdv = [...deal.advances].sort((a, b) => b.at - a.at)[0]
  if (!lastDay && !lastAdv) return null
  if (lastAdv && (!lastDay || lastAdv.at > lastDay.at)) {
    return { ...deal, advances: deal.advances.filter((a) => a !== lastAdv) }
  }
  return { ...deal, days: deal.days.filter((d) => d !== lastDay) }
}
