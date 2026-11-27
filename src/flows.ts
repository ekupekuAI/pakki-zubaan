import type { Clip, ClipRole, Contact, Data, Deal, Draft, Lang } from './types'
import type { Heard } from './lib/speech'
import type { Strings } from './lib/strings'
import { cleanName, detectIntent, isSkip, parseAdvance, parseAmount, parseDay, parseDeal, parseField, parsePhone, parseYesNo } from './lib/parse'
import { tally, undoLast, upsertDay } from './lib/ledger'
import { activeDeal, findContact, newId, putClip, sha256 } from './lib/store'

export interface Option<T> {
  label: string
  value: T
}

/** How a flow talks to the screen. The flows know nothing about React. */
export interface IO {
  say(text: string): Promise<void>
  hear(opts?: { record?: boolean }): Promise<Heard>
  /** Record a clip without recognising it. */
  record(): Promise<Blob | undefined>
  /** Large tap chips, shown only after voice has failed twice. */
  pick<T>(options: Option<T>[]): Promise<T>
  draft(d: Draft | null): void
  share(deal: Deal, complaint: boolean): void
  highlightDue(): void
  openHistory(): void
}

export interface Ctx {
  io: IO
  s: Strings
  lang: Lang
  get(): Data
  update(fn: (d: Data) => Data): void
  /** True when clips must be recorded in a separate pass. */
  recordSeparately(): boolean
}

/** Ask by voice twice, then fall back to tap chips. Never asks the worker to type. */
async function ask<T>(ctx: Ctx, prompt: string, parse: (text: string) => T | null, chips: Option<T>[], record = false): Promise<{ value: T; heard?: Heard }> {
  for (let i = 0; i < 2; i++) {
    await ctx.io.say(i ? `${ctx.s.notHeard} ${prompt}` : prompt)
    const h = await ctx.io.hear({ record })
    if (h.error === 'blocked') {
      await ctx.io.say(ctx.s.micBlocked)
      break
    }
    const value = h.text ? parse(h.text) : null
    if (value !== null) return { value, heard: h }
  }
  return { value: await ctx.io.pick(chips) }
}

const yesNoChips = (s: Strings): Option<boolean>[] => [
  { label: `✔ ${s.ui.yes}`, value: true },
  { label: `✖ ${s.ui.no}`, value: false },
]
const askYesNo = (ctx: Ctx, prompt: string) => ask(ctx, prompt, parseYesNo, yesNoChips(ctx.s))
const askRate = async (ctx: Ctx) =>
  (await ask(ctx, ctx.s.askRate, (t) => parseAmount(t, 50), [400, 500, 600, 700, 800, 900].map((r) => ({ label: `₹${r}`, value: r })))).value

async function keepClip(blob: Blob | undefined, role: ClipRole): Promise<Clip | null> {
  if (!blob) return null
  try {
    const id = newId()
    await putClip(id, blob)
    return { id, role, at: Date.now(), hash: await sha256(blob) }
  } catch {
    return null
  }
}

function locate(): Promise<Deal['geo']> {
  return new Promise((resolve) => {
    if (!navigator.geolocation) return resolve(undefined)
    const timer = setTimeout(() => resolve(undefined), 3000)
    const done = (geo: Deal['geo']) => {
      clearTimeout(timer)
      resolve(geo)
    }
    navigator.geolocation.getCurrentPosition(
      (p) => done({ lat: p.coords.latitude, lng: p.coords.longitude }),
      () => done(undefined),
      { timeout: 2500, maximumAge: 600_000 },
    )
  })
}

/** Save a contractor's number, replacing an older entry with the same number or name. */
export async function saveContact(ctx: Ctx, name: string, phone: string) {
  ctx.update((data) => ({
    ...data,
    contacts: [{ id: newId(), name, phone }, ...data.contacts.filter((c) => c.phone !== phone && c.name.toLowerCase() !== name.toLowerCase())],
  }))
  await ctx.io.say(ctx.s.contactSaved(name))
}

/** For phones without a contact picker: say the name, then the number, digit by digit. */
export async function addContactByVoice(ctx: Ctx) {
  const { io, s } = ctx
  await io.say(s.askContactName)
  const nh = await io.hear()
  const name = nh.text ? cleanName(nh.text) : ''
  if (!name) return io.say(s.notHeard)
  let phone: string | null = null
  for (let i = 0; i < 2 && !phone; i++) {
    await io.say(i ? `${s.phoneUnclear} ${s.askPhone}` : s.askPhone)
    const h = await io.hear()
    phone = h.text ? parsePhone(h.text) : null
  }
  if (!phone) return io.say(s.phoneUnclear)
  if (!(await askYesNo(ctx, s.confirmPhone(name, phone))).value) return io.say(s.contactCancelled)
  return saveContact(ctx, name, phone)
}

/** A new deal. With a saved contact, the worker only has to say the site and the rate. */
export async function newDeal(ctx: Ctx, preset?: Contact) {
  const { io, s } = ctx
  const geo = locate()
  let d: Draft = { contractor: preset?.name ?? '', site: '', rate: 0 }
  let transcript = ''
  let dealBlob: Blob | undefined
  const askLine = preset ? s.askSiteRate(preset.name) : s.askDeal

  // 1. Hear the deal in one sentence.
  for (let i = 0; i < 2 && !transcript; i++) {
    await io.say(i ? `${s.notHeard} ${askLine}` : askLine)
    const h = await io.hear({ record: true })
    if (h.error === 'blocked') {
      await io.say(s.micBlocked)
      break
    }
    if (!h.text) continue
    transcript = h.text
    dealBlob = h.blob
    const p = parseDeal(h.text)
    d = { contractor: preset?.name ?? p.contractor, site: p.site, rate: p.rate ?? 0 }
  }
  if (!d.rate) d.rate = await askRate(ctx)
  io.draft(d)

  // 2. Read it back. Nothing is saved until the worker says yes.
  let confirmed = false
  for (let round = 0; round < 4 && !confirmed; round++) {
    if (d.rate < 200 || d.rate > 2000) {
      if (!(await askYesNo(ctx, s.confirmOdd(d.rate))).value) {
        d = { ...d, rate: await askRate(ctx) }
        io.draft(d)
        continue
      }
    }
    if ((await askYesNo(ctx, s.confirmDeal(d))).value) {
      confirmed = true
      break
    }
    // Re-ask only the part that is wrong.
    const field = (
      await ask(ctx, s.askField, parseField, [
        { label: s.ui.name, value: 'contractor' as const },
        { label: s.ui.site, value: 'site' as const },
        { label: s.ui.rate, value: 'rate' as const },
      ])
    ).value
    if (field === 'rate') d = { ...d, rate: await askRate(ctx) }
    else {
      await io.say(field === 'contractor' ? s.askName : s.askSite)
      const h = await io.hear()
      if (h.text) d = { ...d, [field]: cleanName(h.text) }
    }
    io.draft(d)
  }
  if (!confirmed) {
    io.draft(null)
    await io.say(s.cancelled)
    return
  }

  // On phones that cannot record while recognising, take the clip separately.
  if (!dealBlob && ctx.recordSeparately()) {
    await io.say(s.recordAgain)
    dealBlob = await io.record()
  }

  // The contractor's own "yes" is not asked here. It is an optional button on
  // the deal card, so saving a deal takes two turns: say it, confirm it.
  const dealClip = await keepClip(dealBlob, 'deal')
  const clips: Clip[] = dealClip ? [dealClip] : []
  const startedAt = Date.now()
  // A saved contact gives the deal a WhatsApp number for the slip.
  const contact = preset?.name === d.contractor ? preset : findContact(ctx.get().contacts, d.contractor)
  const deal: Deal = {
    id: newId(),
    ...d,
    contractorPhone: contact?.phone,
    startedAt,
    geo: await geo,
    transcript,
    contractorConfirmed: false,
    clips,
    days: [],
    advances: [],
    seal: await sealOf(d, startedAt, clips),
  }
  ctx.update((data) => ({ ...data, deals: [deal, ...data.deals.filter((x) => !x.sample)], activeDealId: deal.id }))
  io.draft(null)
  await io.say(s.saved)
}

/** The seal covers the terms and every clip, so an edited record can be detected. */
const sealOf = (d: Draft, startedAt: number, clips: Clip[]) =>
  sha256(JSON.stringify({ contractor: d.contractor, site: d.site, rate: d.rate, startedAt, clips: clips.map((c) => c.hash) }))

const changeActive = (ctx: Ctx, fn: (deal: Deal) => Deal) =>
  ctx.update((data) => ({ ...data, deals: data.deals.map((x) => (x.id === data.activeDealId ? fn(x) : x)) }))

/** Optional: the contractor says "yes" in his own voice, added to a deal already saved. */
export async function contractorYes(ctx: Ctx) {
  const { io, s } = ctx
  const deal = activeDeal(ctx.get())
  if (!deal || deal.sample) return io.say(s.noDeal)
  await io.say(s.askContractor)
  const h = await io.hear({ record: true })
  if (h.error === 'blocked') return io.say(s.micBlocked)
  if (!h.text || isSkip(h.text) || parseYesNo(h.text) !== true) return io.say(s.contractorSkipped)
  const clip = await keepClip(h.blob, 'contractor')
  const clips = clip ? [...deal.clips, clip] : deal.clips
  const seal = await sealOf(deal, deal.startedAt, clips)
  changeActive(ctx, (x) => ({ ...x, contractorConfirmed: true, clips, seal }))
  await io.say(s.contractorDone)
}

export async function checkin(ctx: Ctx, first?: Heard) {
  const { io, s } = ctx
  if (!activeDeal(ctx.get())) return io.say(s.noDeal)
  const said = first?.text ? parseDay(first.text) : null
  const fraction =
    said ??
    (
      await ask(ctx, s.askDay, parseDay, [
        { label: s.ui.fullDay, value: 1 as const },
        { label: s.ui.halfDay, value: 0.5 as const },
        { label: s.ui.noWork, value: 0 as const },
      ])
    ).value
  changeActive(ctx, (deal) => ({ ...deal, days: upsertDay(deal.days, fraction, Date.now()) }))
  await io.say(s.dayLogged(fraction))
}

export async function advance(ctx: Ctx, first?: Heard) {
  const { io, s } = ctx
  if (!activeDeal(ctx.get())) return io.say(s.noDeal)
  const amount =
    (first?.text ? parseAdvance(first.text) : null) ??
    (await ask(ctx, s.askAdvance, (t) => parseAmount(t, 10), [100, 200, 500, 1000].map((a) => ({ label: `₹${a}`, value: a })))).value
  changeActive(ctx, (deal) => ({ ...deal, advances: [...deal.advances, { amount, at: Date.now() }] }))
  await io.say(s.advanceLogged(amount))
}

export async function payday(ctx: Ctx) {
  const deal = activeDeal(ctx.get())
  if (!deal) return ctx.io.say(ctx.s.noDeal)
  ctx.io.highlightDue()
  await ctx.io.say(ctx.s.payday(tally(deal)))
}

export async function complaint(ctx: Ctx) {
  const deal = activeDeal(ctx.get())
  if (!deal) return ctx.io.say(ctx.s.noDeal)
  ctx.io.share(deal, true)
  await ctx.io.say(ctx.s.complaint)
}

export async function fix(ctx: Ctx) {
  const deal = activeDeal(ctx.get())
  const undone = deal ? undoLast(deal) : null
  if (!deal || !undone) return ctx.io.say(ctx.s.nothingToFix)
  changeActive(ctx, () => undone)
  await ctx.io.say(ctx.s.fixed)
}

/** The home screen: one free sentence, routed to the right flow. */
export async function fromHome(ctx: Ctx) {
  const h = await ctx.io.hear()
  if (h.error === 'blocked') return ctx.io.say(ctx.s.micBlocked)
  if (!h.text) return ctx.io.say(ctx.s.notHeard)
  switch (detectIntent(h.text)) {
    case 'newdeal':
      // "Verma ke saath naya sauda" starts the deal with the saved contact.
      return newDeal(ctx, ctx.get().contacts.find((c) => h.text.toLowerCase().includes(c.name.toLowerCase().split(/\s+/)[0])))
    case 'checkin':
      return checkin(ctx, h)
    case 'advance':
      return advance(ctx, h)
    case 'payday':
      return payday(ctx)
    case 'complaint':
      return complaint(ctx)
    case 'fix':
      return fix(ctx)
    case 'history':
      return ctx.io.openHistory()
    default:
      return ctx.io.say(ctx.s.hint)
  }
}
