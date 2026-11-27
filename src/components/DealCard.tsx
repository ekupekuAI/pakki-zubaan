import { motion } from 'framer-motion'
import type { Deal, Draft, Lang } from '../types'
import { tally } from '../lib/ledger'
import { fmtDays, type Strings } from '../lib/strings'
import { Icon } from './Icon'

/** Days worked as tally marks: a tall bar for a full day, a short one for half. */
function TallyMarks({ deal }: { deal: Deal }) {
  const worked = deal.days.filter((d) => d.fraction > 0)
  if (!worked.length) return <span className="text-indigo/40">—</span>
  return (
    <div className="flex flex-wrap items-end gap-x-3 gap-y-1" aria-hidden="true">
      {Array.from({ length: Math.ceil(worked.length / 5) }, (_, g) => (
        <div key={g} className="flex items-end gap-1">
          {worked.slice(g * 5, g * 5 + 5).map((d) => (
            <motion.span
              key={d.date}
              initial={{ scaleY: 0 }}
              animate={{ scaleY: 1 }}
              className={`w-1.5 origin-bottom rounded-full bg-terracotta ${d.fraction === 1 ? 'h-7' : 'h-3.5'}`}
            />
          ))}
        </div>
      ))}
    </div>
  )
}

interface DealCardProps {
  deal: Deal
  lang: Lang
  s: Strings
  flash: number
  onShare: () => void
  /** Open the record: the clips and the seal. */
  onOpen: () => void
  /** Record the contractor's own "yes" for this deal. */
  onContractorYes: () => void
}

export function DealCard({ deal, lang, s, flash, onShare, onOpen, onContractorYes }: DealCardProps) {
  const t = tally(deal)
  const u = s.ui
  return (
    <section className="rounded-3xl border border-sand bg-white/70 p-4 shadow-sm">
      <button onClick={onOpen} aria-label={u.history} className="flex w-full items-start justify-between gap-3 text-left">
        <div className="min-w-0">
          <p className="truncate text-2xl font-bold leading-tight">{deal.contractor || u.contractor}</p>
          <p className="truncate text-lg text-indigo/70">{deal.site || '—'}</p>
        </div>
        <div className="shrink-0 text-right">
          <p className="text-2xl font-bold text-terracotta">₹{deal.rate}</p>
          <p className="text-base text-indigo/60">{u.perDay}</p>
        </div>
      </button>

      <div className="mt-3 flex flex-wrap gap-2 text-base">
        {deal.sample && <span className="rounded-full bg-sand px-3 py-1 font-semibold">{u.sample}</span>}
        {deal.contractorConfirmed || deal.sample ? (
          <span className={`flex items-center gap-1 rounded-full px-3 py-1 ${deal.contractorConfirmed ? 'bg-leaf/15 text-leaf' : 'bg-sand text-indigo/60'}`}>
            {deal.contractorConfirmed && <Icon name="check" size={18} />}
            {deal.contractorConfirmed ? u.contractorYes : u.contractorNo}
          </span>
        ) : (
          <button onClick={onContractorYes} className="flex min-h-11 items-center gap-1 rounded-full border border-dashed border-marigold bg-white px-3 py-1 font-semibold active:scale-95">
            <Icon name="mic" size={18} className="text-terracotta" /> {u.getYes}
          </button>
        )}
        {deal.witness && (
          <span className="rounded-full bg-marigold/20 px-3 py-1">
            {u.witness}: {deal.witness}
          </span>
        )}
      </div>

      <div className="mt-4 grid grid-cols-[1fr_auto] items-end gap-3">
        <div>
          <p className="mb-1 text-base text-indigo/60">
            {fmtDays(t.days, lang)} {u.days}
            {t.advances > 0 && ` · ${u.advance} ₹${t.advances}`}
          </p>
          <TallyMarks deal={deal} />
        </div>
        <motion.div key={flash} initial={flash ? { scale: 1.25 } : false} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 14 }} className="text-right">
          <p className="text-base text-indigo/60">{u.due}</p>
          <p className="text-4xl font-extrabold text-leaf">₹{t.due}</p>
        </motion.div>
      </div>

      {!deal.sample && (
        <button onClick={onShare} className="mt-4 flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-leaf/10 text-lg font-semibold text-leaf active:scale-[0.98]">
          <Icon name="whatsapp" /> {u.shareSlip}
        </button>
      )}
    </section>
  )
}

export function DraftCard({ draft, s }: { draft: Draft; s: Strings }) {
  const row = (label: string, value: string) => (
    <div className="flex items-baseline justify-between gap-3 border-b border-dashed border-sand py-2 last:border-0">
      <span className="text-lg text-indigo/60">{label}</span>
      <span className="text-2xl font-bold">{value || '—'}</span>
    </div>
  )
  return (
    <motion.section initial={{ y: 12, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="rounded-3xl border-2 border-marigold bg-white p-4">
      {row(s.ui.name, draft.contractor)}
      {row(s.ui.site, draft.site)}
      {row(s.ui.rate, draft.rate ? `₹${draft.rate}` : '')}
    </motion.section>
  )
}
