import { useCallback, useEffect, useRef, useState } from 'react'
import { AnimatePresence, MotionConfig, motion } from 'framer-motion'
import type { Data, Deal, Draft, Lang } from './types'
import { activeDeal, backup, helplineNumber, load, save } from './lib/store'
import { LANGS, strings } from './lib/strings'
import { canRecognize, canRecord, listenOnce, recordOnly, speak, stopListening, stopSpeaking, watchVoice, type Heard } from './lib/speech'
import { slipText, shareWithClips, whatsappLink } from './lib/share'
import { addContactByVoice, checkin, complaint, contractorYes, fromHome, newDeal, payday, saveContact, type Ctx, type Option } from './flows'
import { cleanPhone } from './lib/parse'
import { Scene } from './components/Scene'
import { Icon, type IconName } from './components/Icon'
import { DealCard, DraftCard } from './components/DealCard'
import { History } from './components/History'

// ?debug=1 swaps the microphone for a text box, for testing without a mic.
const DEBUG = new URLSearchParams(location.search).has('debug')
const SIM = DEBUG || !canRecognize

type Phase = 'idle' | 'speaking' | 'listening'
type Screen = 'splash' | 'lang' | 'home'

export default function App() {
  const [data, setData] = useState<Data>(load)
  const dataRef = useRef(data)
  const [screen, setScreen] = useState<Screen>('splash')
  const [phase, setPhase] = useState<Phase>('idle')
  const [prompt, setPrompt] = useState('')
  const [heard, setHeard] = useState('')
  const [chips, setChips] = useState<{ options: Option<unknown>[]; resolve: (v: unknown) => void } | null>(null)
  const [sim, setSim] = useState<{ resolve: (text: string) => void } | null>(null)
  const [draft, setDraft] = useState<Draft | null>(null)
  const [share, setShare] = useState<{ deal: Deal; complaint: boolean } | null>(null)
  const [flash, setFlash] = useState(0)
  const [showHistory, setShowHistory] = useState(false)
  const [backedUp, setBackedUp] = useState(false)
  const busy = useRef(false)
  const helpline = useRef('')

  const lang: Lang = data.lang ?? 'hi'
  const s = strings(lang)
  const deal = activeDeal(data)

  const [voiceMissing, setVoiceMissing] = useState(false)
  useEffect(() => watchVoice(s.speechLang, setVoiceMissing), [s.speechLang])

  const update =useCallback((fn: (d: Data) => Data) => {
    const next = fn(dataRef.current)
    dataRef.current = next
    save(next)
    setData(next)
    void backup(next).then(setBackedUp)
  }, [])

  useEffect(() => {
    void helplineNumber().then((n) => (helpline.current = n))
    void backup(dataRef.current).then(setBackedUp)
    const online = () => void backup(dataRef.current).then(setBackedUp)
    window.addEventListener('online', online)
    return () => window.removeEventListener('online', online)
  }, [])

  const say = useCallback(async (text: string, speechLang: string) => {
    setPrompt(text)
    setPhase('speaking')
    if (DEBUG) await new Promise((r) => setTimeout(r, 120))
    else await speak(text, speechLang)
    setPhase('idle')
  }, [])

  const run = useCallback(
    async (flow: (ctx: Ctx) => Promise<unknown> | unknown) => {
      if (busy.current) return
      busy.current = true
      setShare(null)
      const l: Lang = dataRef.current.lang ?? 'hi'
      const st = strings(l)
      const ctx: Ctx = {
        s: st,
        lang: l,
        get: () => dataRef.current,
        update,
        recordSeparately: () => !SIM && canRecord && localStorage.getItem('pz.noParallel') === '1',
        io: {
          say: (text) => say(text, st.speechLang),
          hear: async (opts) => {
            setHeard('')
            setPhase('listening')
            let h: Heard
            if (SIM) {
              const text = await new Promise<string>((resolve) => setSim({ resolve }))
              setSim(null)
              h = { text, confidence: 1 }
            } else {
              h = await listenOnce({ speechLang: st.speechLang, record: opts?.record, onInterim: setHeard })
            }
            setHeard(h.text)
            setPhase('idle')
            if (h.text) navigator.vibrate?.(30)
            return h
          },
          record: async () => {
            if (SIM) return undefined
            setPhase('listening')
            const blob = await recordOnly()
            setPhase('idle')
            return blob
          },
          pick: <T,>(options: Option<T>[]) =>
            new Promise<T>((resolve) =>
              setChips({
                options,
                resolve: (v) => {
                  setChips(null)
                  resolve(v as T)
                },
              }),
            ),
          draft: setDraft,
          share: (d, isComplaint) => setShare({ deal: d, complaint: isComplaint }),
          highlightDue: () => setFlash((n) => n + 1),
          openHistory: () => setShowHistory(true),
        },
      }
      try {
        await flow(ctx)
      } finally {
        busy.current = false
        setPhase('idle')
        setChips(null)
        setSim(null)
        setDraft(null)
      }
    },
    [say, update],
  )

  const enterHome = (spoken: boolean, l: Lang) => {
    const st = strings(l)
    const line = dataRef.current.deals.some((d) => !d.sample) ? st.hint : st.noDeal
    setScreen('home')
    setPrompt(line)
    if (spoken && !DEBUG) void speak(`${st.hello} ${line}`, st.speechLang)
  }

  const leaveSplash = (tapped: boolean) => {
    if (screen !== 'splash') return
    if (!dataRef.current.lang) setScreen('lang')
    else enterHome(tapped, dataRef.current.lang)
  }

  useEffect(() => {
    const timer = setTimeout(() => leaveSplash(false), 2200)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const chooseLang = (l: Lang) => {
    update((d) => ({ ...d, lang: l }))
    enterHome(true, l)
  }

  // Switching language from the dropdown also re-writes the line on screen.
  const changeLang = (l: Lang) => {
    if (busy.current) return
    update((d) => ({ ...d, lang: l }))
    const st = strings(l)
    setPrompt(dataRef.current.deals.some((d) => !d.sample) ? st.hint : st.noDeal)
    setHeard('')
    setShare(null)
  }

  useEffect(() => {
    document.documentElement.lang = lang
  }, [lang])

  const onMic = () => {
    if (phase === 'listening') return stopListening()
    if (phase === 'speaking') return stopSpeaking()
    void run(fromHome)
  }

  const sendShare = async () => {
    if (!share) return
    const text = slipText(share.deal, lang, share.complaint)
    const contractor = share.deal.contractorPhone ? `91${share.deal.contractorPhone}` : ''
    // A slip for a saved contractor goes straight to his WhatsApp chat.
    if (!share.complaint && contractor) return void window.open(whatsappLink(text, contractor), '_blank', 'noopener')
    if (await shareWithClips(share.deal, text)) return
    window.open(whatsappLink(text, share.complaint ? helpline.current : ''), '_blank', 'noopener')
  }

  // Pick a contractor from the phone's contact list (Android Chrome). Where the
  // browser has no contact picker, the name and number are taken by voice.
  const onAddContact = async () => {
    const picker = (navigator as unknown as { contacts?: { select?: (props: string[], opts: { multiple: boolean }) => Promise<{ name?: string[]; tel?: string[] }[]> } }).contacts
    if (DEBUG || !picker?.select) return void run(addContactByVoice)
    try {
      const [picked] = await picker.select(['name', 'tel'], { multiple: false })
      if (!picked) return
      const name = String(picked.name?.[0] ?? '').trim().slice(0, 40)
      const phone = (picked.tel ?? []).map((t) => cleanPhone(String(t))).find(Boolean)
      void run((ctx) => (name && phone ? saveContact(ctx, name, phone) : ctx.io.say(ctx.s.phoneUnclear)))
    } catch {
      /* the worker closed the picker */
    }
  }

  // Four things a worker does. Advance and the old records still work by voice
  // ("advance liya", "purane"), and the record opens from the deal card.
  const actions: { icon: IconName; label: string; flow: (ctx: Ctx) => unknown }[] = [
    { icon: 'sun', label: s.ui.today, flow: (c) => checkin(c) },
    { icon: 'rupee', label: s.ui.payday, flow: payday },
    { icon: 'deal', label: s.ui.newDeal, flow: newDeal },
    { icon: 'alert', label: s.ui.complaint, flow: complaint },
  ]

  return (
    <MotionConfig reducedMotion="user">
      <div lang={lang} className={`mx-auto flex min-h-dvh max-w-md flex-col ${lang === 'te' ? 'font-te' : ''}`}>
        <AnimatePresence mode="wait">
          {screen === 'splash' && (
            <motion.button key="splash" exit={{ opacity: 0 }} onClick={() => leaveSplash(true)} className="flex min-h-dvh w-full flex-col text-center" aria-label={s.title}>
              <div className="h-[62dvh] w-full overflow-hidden">
                <Scene />
              </div>
              <div className="blockprint" />
              <motion.div initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.5 }} className="flex flex-1 flex-col items-center justify-center px-6">
                <h1 className="text-5xl font-extrabold text-terracotta">{s.title}</h1>
                <p className="mt-2 text-2xl text-indigo/80">{s.tagline}</p>
              </motion.div>
            </motion.button>
          )}

          {screen === 'lang' && (
            <motion.main key="lang" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex min-h-dvh flex-col items-center justify-center gap-5 px-6">
              <h1 className="text-4xl font-extrabold text-terracotta">पक्की ज़ुबान</h1>
              <p className="text-center text-xl text-indigo/70">Choose language · भाषा चुनिए · భాష ఎంచుకోండి</p>
              {LANGS.map(([l, label]) => (
                <button key={l} onClick={() => chooseLang(l)} className="min-h-20 w-full rounded-3xl bg-marigold text-3xl font-bold text-indigo shadow-sm active:scale-[0.98]">
                  {label}
                </button>
              ))}
            </motion.main>
          )}

          {screen === 'home' && (
            <motion.main key="home" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex min-h-dvh flex-col">
              <div className="blockprint" />
              <header className="flex items-center justify-between px-4 pt-3">
                <h1 className="text-2xl font-extrabold text-terracotta">{s.title}</h1>
                <div className="flex items-center gap-2">
                  <span className="flex items-center gap-1 text-sm text-indigo/60">
                    <span className={`h-2.5 w-2.5 rounded-full ${backedUp ? 'bg-leaf' : 'bg-marigold'}`} />
                    {backedUp ? s.ui.backedUp : s.ui.onPhone}
                  </span>
                  <select
                    value={lang}
                    onChange={(e) => changeLang(e.target.value as Lang)}
                    className="min-h-11 rounded-full border border-sand bg-white/70 px-3 text-lg font-semibold"
                    aria-label="Language"
                  >
                    {LANGS.map(([code, label]) => (
                      <option key={code} value={code}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>
              </header>

              <div className="flex flex-1 flex-col gap-4 px-4 pb-4 pt-3">
                {draft ? <DraftCard draft={draft} s={s} /> : deal && <DealCard deal={deal} lang={lang} s={s} flash={flash} onShare={() => setShare({ deal, complaint: false })} onOpen={() => setShowHistory(true)} onContractorYes={() => void run(contractorYes)} />}

                {!draft && (
                  <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
                    {data.contacts.map((c) => (
                      <button key={c.id} onClick={() => void run((ctx) => newDeal(ctx, c))} className="flex min-h-14 shrink-0 items-center gap-2 rounded-full border border-sand bg-white/70 pl-2 pr-4 text-lg font-semibold active:scale-95">
                        <span className="grid h-10 w-10 place-items-center rounded-full bg-terracotta text-white">{c.name.charAt(0).toUpperCase()}</span>
                        {c.name}
                      </button>
                    ))}
                    <button onClick={onAddContact} className="flex min-h-14 shrink-0 items-center gap-1 rounded-full border-2 border-dashed border-marigold bg-white/70 px-4 text-lg font-semibold active:scale-95">
                      <Icon name="plus" className="text-terracotta" /> {s.ui.addContact}
                    </button>
                  </div>
                )}

                {/* what the app says, and what it heard */}
                <div aria-live="polite" className="min-h-24">
                  <AnimatePresence mode="wait">
                    <motion.p key={prompt} initial={{ y: 8, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ opacity: 0 }} className="rounded-3xl rounded-tl-md bg-sand/70 px-4 py-3 text-xl leading-snug">
                      {prompt}
                    </motion.p>
                  </AnimatePresence>
                  {heard && <p className="mt-2 rounded-3xl rounded-tr-md bg-leaf/10 px-4 py-3 text-right text-2xl font-semibold">{heard}</p>}
                </div>

                {share && (
                  <motion.button initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} onClick={sendShare} className="flex min-h-16 items-center justify-center gap-3 rounded-3xl bg-leaf text-xl font-bold text-white shadow active:scale-[0.98]">
                    <Icon name="whatsapp" size={30} /> {!share.complaint && share.deal.contractorPhone ? s.ui.slipTo(share.deal.contractor) : s.ui.sendWhatsApp}
                  </motion.button>
                )}

                {chips && (
                  <div className="grid grid-cols-3 gap-2">
                    {chips.options.map((o) => (
                      <button key={o.label} onClick={() => chips.resolve(o.value)} className="min-h-16 rounded-2xl border-2 border-marigold bg-white text-xl font-bold active:scale-95">
                        {o.label}
                      </button>
                    ))}
                  </div>
                )}

                {sim && (
                  <form
                    className="flex gap-2"
                    onSubmit={(e) => {
                      e.preventDefault()
                      const input = e.currentTarget.elements.namedItem('sim') as HTMLInputElement
                      sim.resolve(input.value.trim())
                    }}
                  >
                    <input name="sim" autoFocus autoComplete="off" placeholder={s.ui.testInput} className="min-h-14 flex-1 rounded-2xl border border-sand bg-white px-4 text-lg" />
                    <button className="min-h-14 rounded-2xl bg-indigo px-5 text-lg font-semibold text-cream">→</button>
                  </form>
                )}
                {!canRecognize && !DEBUG && <p className="rounded-2xl bg-terracotta/10 px-4 py-2 text-base text-terracotta">{s.ui.noVoice}</p>}
                {voiceMissing && !DEBUG && <p className="rounded-2xl bg-terracotta/10 px-4 py-2 text-base text-terracotta">{s.ui.noSpeaker}</p>}

                <div className="mt-auto flex flex-col items-center pt-2">
                  <div className="relative grid h-32 w-32 place-items-center">
                    {phase === 'listening' &&
                      [0, 1].map((i) => (
                        <motion.span key={i} className="absolute inset-0 rounded-full bg-marigold" initial={{ scale: 0.8, opacity: 0.5 }} animate={{ scale: 1.5, opacity: 0 }} transition={{ repeat: Infinity, duration: 1.4, delay: i * 0.7 }} />
                      ))}
                    <motion.button
                      onClick={onMic}
                      whileTap={{ scale: 0.94 }}
                      animate={phase === 'speaking' ? { scale: [1, 1.05, 1] } : { scale: 1 }}
                      transition={phase === 'speaking' ? { repeat: Infinity, duration: 0.9 } : {}}
                      className={`relative grid h-24 w-24 place-items-center rounded-full text-white shadow-lg ${phase === 'listening' ? 'bg-terracotta' : 'bg-marigold'}`}
                      aria-label={s.ui.tapToTalk}
                    >
                      <Icon name="mic" size={44} />
                    </motion.button>
                  </div>
                  <p className="text-lg text-indigo/70">{phase === 'listening' ? s.ui.listening : phase === 'speaking' ? s.ui.speaking : s.ui.tapToTalk}</p>
                </div>

                <nav className="grid grid-cols-2 gap-2">
                  {actions.map((a) => (
                    <button key={a.label} onClick={() => void run(a.flow)} className="flex min-h-16 items-center justify-center gap-2 rounded-2xl border border-sand bg-white/70 px-2 text-xl font-semibold active:scale-95">
                      <Icon name={a.icon} size={28} className="shrink-0 text-terracotta" />
                      {a.label}
                    </button>
                  ))}
                </nav>
              </div>
            </motion.main>
          )}
        </AnimatePresence>

        <AnimatePresence>{showHistory && <History deals={data.deals} lang={lang} s={s} onClose={() => setShowHistory(false)} />}</AnimatePresence>
      </div>
    </MotionConfig>
  )
}
