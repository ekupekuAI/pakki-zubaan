import type { Deal, Lang } from '../types'
import { tally } from './ledger'
import { fmtDays, strings } from './strings'
import { getClip } from './store'

const when = (at: number) => new Date(at).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' })

/** The deal slip as plain text, for WhatsApp. */
export function slipText(deal: Deal, lang: Lang, complaint = false): string {
  const s = strings(lang)
  const u = s.ui
  const t = tally(deal)
  const lines = [
    `*${complaint ? u.complaintTitle : u.slipTitle}*`,
    `${u.contractor}: ${deal.contractor || '—'}`,
    `${u.site}: ${deal.site || '—'}`,
    `${u.rate}: ₹${deal.rate} ${u.perDay}`,
    `${u.dealOn}: ${when(deal.startedAt)}`,
    deal.geo ? `${u.place}: https://maps.google.com/?q=${deal.geo.lat.toFixed(5)},${deal.geo.lng.toFixed(5)}` : '',
    `${u.contractorYes}: ${deal.contractorConfirmed ? u.recorded : u.notRecorded}`,
    deal.witness ? `${u.witness}: ${deal.witness}` : '',
    `${u.work}: ${fmtDays(t.days, lang)} ${u.days} · ${u.total} ₹${t.gross} · ${u.advance} ₹${t.advances} · ${u.due} ₹${t.due}`,
    `${u.seal}: ${deal.seal.slice(0, 12)}`,
  ]
  return lines.filter(Boolean).join('\n')
}

export const whatsappLink = (text: string, phone = '') => `https://wa.me/${phone.replace(/\D/g, '')}?text=${encodeURIComponent(text)}`

/** Share the slip together with its recordings when the phone supports it. */
export async function shareWithClips(deal: Deal, text: string): Promise<boolean> {
  const files: File[] = []
  for (const clip of deal.clips) {
    const blob = await getClip(clip.id)
    if (blob) files.push(new File([blob], `${clip.role}-${clip.hash.slice(0, 8)}.webm`, { type: blob.type || 'audio/webm' }))
  }
  if (!files.length || !navigator.canShare?.({ files })) return false
  try {
    await navigator.share({ text, files })
    return true
  } catch {
    return false
  }
}
