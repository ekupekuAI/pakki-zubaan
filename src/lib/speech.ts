// Voice in (speech recognition + an audio clip kept as the record) and voice out.

const SR: any = typeof window !== 'undefined' ? (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition : null

export const canRecognize = !!SR
export const canRecord = typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== 'undefined'

export interface Heard {
  text: string
  blob?: Blob
  confidence: number
  /** 'blocked' when the microphone permission was refused. */
  error?: 'blocked' | 'unsupported'
}

// On some Android phones the recogniser and the recorder cannot share the mic.
// When that happens we stop recording alongside and record in a separate pass.
const NO_PARALLEL = 'pz.noParallel'
const noParallel = () => localStorage.getItem(NO_PARALLEL) === '1'

const norm = (l: string) => l.replace('_', '-').toLowerCase()
const base = (l: string) => norm(l).split('-')[0]
// Neural voices (Edge's "Natural", Chrome's "Google") sound far better than the old ones.
const quality = (v: SpeechSynthesisVoice) => (/natural/i.test(v.name) ? 2 : /google/i.test(v.name) ? 1 : 0)

/** The best voice this device has for a language: same region first, then same language. */
export function voiceFor(speechLang: string): SpeechSynthesisVoice | undefined {
  const all = window.speechSynthesis?.getVoices() ?? []
  const best = (list: SpeechSynthesisVoice[]) => [...list].sort((a, b) => quality(b) - quality(a))[0]
  return best(all.filter((v) => norm(v.lang) === norm(speechLang))) ?? best(all.filter((v) => base(v.lang) === base(speechLang)))
}

/**
 * Tells the caller whether this device can speak a language, now and again whenever
 * the browser's voice list changes (it loads late). An empty list means "not known yet".
 */
export function watchVoice(speechLang: string, onChange: (missing: boolean) => void): () => void {
  const synth = window.speechSynthesis
  if (!synth) return () => {}
  const check = () => onChange(synth.getVoices().length > 0 && !voiceFor(speechLang))
  check()
  synth.addEventListener?.('voiceschanged', check)
  return () => synth.removeEventListener?.('voiceschanged', check)
}

export function speak(text: string, speechLang: string): Promise<void> {
  return new Promise((resolve) => {
    const synth = window.speechSynthesis
    if (!synth || !text) return resolve()
    synth.cancel()
    const u = new SpeechSynthesisUtterance(text)
    u.lang = speechLang
    const voice = voiceFor(speechLang)
    if (voice) u.voice = voice
    u.rate = 0.95
    let done = false
    const finish = () => {
      if (done) return
      done = true
      clearTimeout(guard)
      resolve()
    }
    // Some browsers never fire "end"; never leave the flow waiting on it.
    const guard = setTimeout(finish, 1500 + text.length * 110)
    u.onend = finish
    u.onerror = finish
    synth.speak(u)
  })
}

export const stopSpeaking = () => window.speechSynthesis?.cancel()

interface Recording {
  stop: () => Promise<Blob | undefined>
}

async function startRecording(): Promise<Recording | null> {
  if (!canRecord) return null
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    const rec = new MediaRecorder(stream)
    const chunks: Blob[] = []
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data)
    rec.start()
    return {
      stop: () =>
        new Promise((resolve) => {
          rec.onstop = () => {
            stream.getTracks().forEach((t) => t.stop())
            resolve(chunks.length ? new Blob(chunks, { type: rec.mimeType || 'audio/webm' }) : undefined)
          }
          if (rec.state !== 'inactive') rec.stop()
          else rec.onstop?.(new Event('stop'))
        }),
    }
  } catch {
    return null
  }
}

let stopCurrent: (() => void) | null = null
/** Stop listening or recording now (the worker tapped the mic again). */
export const stopListening = () => stopCurrent?.()

export interface ListenOptions {
  speechLang: string
  record?: boolean
  maxMs?: number
  onInterim?: (text: string) => void
}

/** Listen for one utterance. Resolves with what was heard, never rejects. */
export async function listenOnce({ speechLang, record, maxMs = 9000, onInterim }: ListenOptions): Promise<Heard> {
  if (!SR) return { text: '', confidence: 0, error: 'unsupported' }
  const recording = record && !noParallel() ? await startRecording() : null
  return new Promise((resolve) => {
    const r = new SR()
    r.lang = speechLang
    r.interimResults = true
    r.continuous = false
    r.maxAlternatives = 1
    let finalText = ''
    let confidence = 0
    let errorCode = ''
    r.onresult = (e: any) => {
      let interim = ''
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i]
        if (res.isFinal) {
          finalText += res[0].transcript
          confidence = res[0].confidence ?? 0
        } else interim += res[0].transcript
      }
      onInterim?.((finalText + ' ' + interim).trim())
    }
    r.onerror = (e: any) => {
      errorCode = e.error || 'error'
    }
    const timer = setTimeout(() => r.stop(), maxMs)
    stopCurrent = () => r.stop()
    r.onend = async () => {
      clearTimeout(timer)
      stopCurrent = null
      const blob = await recording?.stop()
      const text = finalText.trim()
      if (!text && recording && errorCode && errorCode !== 'not-allowed') localStorage.setItem(NO_PARALLEL, '1')
      const blocked = errorCode === 'not-allowed' || errorCode === 'service-not-allowed'
      resolve({ text, blob: text ? blob : undefined, confidence, error: blocked ? 'blocked' : undefined })
    }
    try {
      r.start()
    } catch {
      r.onend()
    }
  })
}

/** Record a clip without recognising it (the separate pass for phones that need it). */
export async function recordOnly(maxMs = 7000): Promise<Blob | undefined> {
  const recording = await startRecording()
  if (!recording) return undefined
  return new Promise((resolve) => {
    const finish = async () => {
      clearTimeout(timer)
      stopCurrent = null
      resolve(await recording.stop())
    }
    const timer = setTimeout(finish, maxMs)
    stopCurrent = finish
  })
}
