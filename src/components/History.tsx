import { motion } from 'framer-motion'
import type { Clip, Deal, Lang } from '../types'
import { tally } from '../lib/ledger'
import { getClip } from '../lib/store'
import { fmtDays, type Strings } from '../lib/strings'
import { Icon } from './Icon'

async function play(clip: Clip) {
  const blob = await getClip(clip.id)
  if (!blob) return
  const url = URL.createObjectURL(blob)
  const audio = new Audio(url)
  audio.onended = () => URL.revokeObjectURL(url)
  void audio.play()
}

const day = (at: number) => new Date(at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })

export function History({ deals, lang, s, onClose }: { deals: Deal[]; lang: Lang; s: Strings; onClose: () => void }) {
  const u = s.ui
  const roleLabel = { deal: u.dealOn, contractor: u.contractor, witness: u.witness }
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-20 flex items-end bg-indigo/30" onClick={onClose}>
      <motion.div
        initial={{ y: '100%' }}
        animate={{ y: 0 }}
        exit={{ y: '100%' }}
        transition={{ type: 'spring', stiffness: 300, damping: 32 }}
        className="mx-auto max-h-[85dvh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-cream p-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="blockprint mb-4 rounded-full" />
        {deals.map((deal) => {
          const t = tally(deal)
          return (
            <article key={deal.id} className="mb-4 rounded-3xl border border-sand bg-white/70 p-4">
              <div className="flex items-baseline justify-between gap-3">
                <p className="text-xl font-bold">
                  {deal.contractor || u.contractor} <span className="font-normal text-indigo/60">· {deal.site || '—'}</span>
                </p>
                <p className="text-xl font-bold text-terracotta">₹{deal.rate}</p>
              </div>
              <p className="text-base text-indigo/60">
                {day(deal.startedAt)} · {fmtDays(t.days, lang)} {u.days} · {u.due} ₹{t.due}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {deal.clips.map((clip) => (
                  <button key={clip.id} onClick={() => play(clip)} className="flex min-h-14 items-center gap-2 rounded-2xl bg-marigold/20 px-4 text-lg font-semibold active:scale-95">
                    <Icon name="play" /> {roleLabel[clip.role]}
                  </button>
                ))}
              </div>
              <ul className="mt-3 flex flex-wrap gap-2 text-base">
                {deal.days.map((d) => (
                  <li key={d.date} className="rounded-full bg-sand px-3 py-1">
                    {day(d.at)} · {d.fraction === 1 ? u.fullDay : d.fraction === 0.5 ? u.halfDay : u.noWork}
                  </li>
                ))}
                {deal.advances.map((a) => (
                  <li key={a.at} className="rounded-full bg-terracotta/15 px-3 py-1 text-terracotta">
                    {day(a.at)} · {u.advance} ₹{a.amount}
                  </li>
                ))}
              </ul>
              <p className="mt-3 font-mono text-sm text-indigo/50">
                {u.seal}: {deal.seal.slice(0, 12)}
              </p>
            </article>
          )
        })}
        <button onClick={onClose} className="min-h-14 w-full rounded-2xl bg-indigo text-lg font-semibold text-cream">
          {u.close}
        </button>
      </motion.div>
    </motion.div>
  )
}
