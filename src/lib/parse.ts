import { W, UNIT, MULT, SPECIAL, HALF, DIRECT } from './words'

const DEV = '०१२३४५६७८९'
const TEL = '౦౧౨౩౪౫౬౭౮౯'

/** Lowercase, turn Indic digits into ASCII digits, and strip punctuation. */
export function normalize(s: string): string {
  return s
    .toLowerCase()
    .replace(/[०-९]/g, (d) => String(DEV.indexOf(d)))
    .replace(/[౦-౯]/g, (d) => String(TEL.indexOf(d)))
    .replace(/(\d),(\d)/g, '$1$2')
    .replace(/[₹.,!?;:"'()+\-–—|।/]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

const tokensOf = (text: string) => (text ? normalize(text).split(' ').filter(Boolean) : [])
const isAscii = (w: string) => /^[\x00-\x7f]+$/.test(w)

/** Does one token match one vocabulary word? */
const tokenIs = (token: string, word: string) => (isAscii(word) ? token === word : token.startsWith(word))
const tokenIn = (token: string | undefined, words: string[]) => !!token && words.some((w) => tokenIs(token, w))

/** Does the text contain any of the words? */
export function has(text: string, words: string[]): boolean {
  return tokensOf(text).some((t) => tokenIn(t, words))
}

export interface Num {
  value: number
  start: number
  end: number
}

/** Find every number in the tokens, whether spoken as digits or as words. */
export function findNumbers(tokens: string[]): Num[] {
  const out: Num[] = []
  let cur = 0
  let total = 0
  let start = -1
  let half = false
  const open = (i: number) => {
    if (start < 0) start = i
  }
  const flush = (end: number) => {
    if (start >= 0) out.push({ value: total + cur, start, end })
    cur = 0
    total = 0
    start = -1
    half = false
  }
  for (let i = 0; i < tokens.length; i++) {
    const tk = tokens[i]
    if (/^\d+$/.test(tk)) {
      const n = Number(tk)
      if (n < 100 && tokens[i + 1] !== undefined && tokens[i + 1] in MULT) {
        open(i)
        cur += n // "6 sau"
        continue
      }
      flush(i - 1)
      out.push({ value: n, start: i, end: i })
      continue
    }
    if (tk in SPECIAL) {
      open(i)
      cur += SPECIAL[tk]
    } else if (HALF.includes(tk)) {
      open(i)
      half = true
    } else if (tk in UNIT) {
      open(i)
      cur += UNIT[tk] + (half ? 0.5 : 0)
      half = false
    } else if (tk in MULT) {
      open(i)
      cur = (cur || 1) * MULT[tk]
      if (MULT[tk] >= 1000) {
        total += cur
        cur = 0
      }
    } else if (tk in DIRECT) {
      open(i)
      cur += DIRECT[tk]
    } else {
      flush(i - 1)
    }
  }
  flush(tokens.length - 1)
  return out
}

/** The first amount of at least `min` in the text, or null. */
export function parseAmount(text: string, min = 10): number | null {
  const n = findNumbers(tokensOf(text)).find((x) => x.value >= min)
  return n ? Math.round(n.value) : null
}

const titleCase = (s: string) => (isAscii(s) ? s.replace(/\b[a-z]/g, (c) => c.toUpperCase()) : s)

export interface ParsedDeal {
  contractor: string
  site: string
  rate: number | null
}

/** Pull the contractor, the site and the daily rate out of a spoken deal. */
export function parseDeal(text: string): ParsedDeal {
  const tk = tokensOf(text)
  const nums = findNumbers(tk)
  const inNumber = (i: number) => nums.some((n) => i >= n.start && i <= n.end)

  // Rate: the number that sits next to money words, not the one after "sector".
  let best: Num | null = null
  let bestScore = -Infinity
  for (const n of nums) {
    if (n.value < 50) continue
    let score = 0
    if (tokenIn(tk[n.end + 1], W.rupee) || tokenIn(tk[n.end + 2], W.rupee)) score += 3
    if (tokenIn(tk[n.end + 1], W.perDay) || tokenIn(tk[n.end + 2], W.perDay)) score += 2
    if (tokenIn(tk[n.start - 1], [...W.rateWord, ...W.perDay])) score += 2
    if (tokenIn(tk[n.start - 1], W.place)) score -= 5
    if (tokenIn(tk[n.end + 1], W.site)) score -= 3
    if (n.value >= 100 && n.value <= 5000) score += 1
    if (score > bestScore) {
      best = n
      bestScore = score
    }
  }
  const rate = best && bestScore > -2 ? Math.round(best.value) : null
  const isRate = (i: number) => !!best && rate !== null && i >= best.start && i <= best.end

  // Contractor: the name next to "thekedar" / "mestri" / "seth".
  let contractor = ''
  let nameIdx = -1
  const cIdx = tk.findIndex((t) => tokenIn(t, W.contractor))
  if (cIdx >= 0) {
    const usable = (i: number) =>
      i >= 0 && i < tk.length && !inNumber(i) && !tokenIn(tk[i], [...W.filler, ...W.contractor, ...W.place, ...W.site, ...W.rupee, ...W.perDay, ...W.nameWord])
    for (const i of [cIdx - 1, cIdx - 2, cIdx + 1]) {
      if (usable(i)) {
        contractor = titleCase(tk[i])
        nameIdx = i
        break
      }
    }
  }

  // Site: the words before "site", or a place word and what follows it.
  let site = ''
  const sIdx = tk.findIndex((t) => tokenIn(t, W.site))
  if (sIdx > 0) {
    const parts: string[] = []
    for (let i = sIdx - 1; i >= 0 && parts.length < 2; i--) {
      if (i === nameIdx || isRate(i) || tokenIn(tk[i], [...W.contractor, ...W.rupee, ...W.perDay, ...W.filler])) break
      parts.unshift(tk[i])
    }
    site = parts.join(' ')
  }
  if (!site) {
    const pIdx = tk.findIndex((t) => tokenIn(t, W.place))
    if (pIdx >= 0) {
      const next = tk[pIdx + 1]
      const takeNext = next !== undefined && !isRate(pIdx + 1) && !tokenIn(next, [...W.rupee, ...W.perDay, ...W.contractor])
      site = takeNext ? `${tk[pIdx]} ${next}` : tk[pIdx]
    }
  }
  return { contractor, site: titleCase(site), rate }
}

/** true for yes, false for no, null when it is neither. "sahi nahi" is a no. */
export function parseYesNo(text: string): boolean | null {
  if (has(text, W.no)) return false
  if (has(text, W.yes)) return true
  return null
}

export const isSkip = (text: string) => has(text, W.skip)

/** How much of the day was worked: 1, 0.5, 0, or null when unclear. */
export function parseDay(text: string): 0 | 0.5 | 1 | null {
  if (has(text, W.half)) return 0.5
  if (has(text, W.off) || has(text, W.no)) return 0
  if (has(text, W.full) || has(text, W.yes)) return 1
  return null
}

/** An advance amount, when the text mentions an advance and a number. */
export function parseAdvance(text: string): number | null {
  return has(text, W.advance) ? parseAmount(text) : null
}

export type Intent = 'complaint' | 'payday' | 'advance' | 'fix' | 'newdeal' | 'history' | 'checkin' | 'unknown'

/** What the worker wants, from one free sentence on the home screen. */
export function detectIntent(text: string): Intent {
  if (has(text, W.complaint)) return 'complaint'
  if (has(text, W.advance)) return 'advance'
  if (has(text, W.payday)) return 'payday'
  if (has(text, W.fix) || (has(text, ['galat', 'wrong', 'गलत', 'ग़लत', 'tappu', 'తప్పు']) && !has(text, W.work))) return 'fix'
  if (has(text, W.newDeal)) return 'newdeal'
  if (has(text, W.history)) return 'history'
  if (has(text, W.work) || has(text, W.full) || has(text, W.half) || has(text, W.off)) return 'checkin'
  return 'unknown'
}

/** Which part of the deal the worker says is wrong. */
export function parseField(text: string): 'contractor' | 'site' | 'rate' | null {
  if (has(text, [...W.rateWord, ...W.rupee, 'paisa', 'paise', 'money', 'amount', 'पैसा', 'पैसे', 'dabbulu', 'dabbu', 'డబ్బు'])) return 'rate'
  if (has(text, [...W.site, ...W.place, 'jagah', 'place', 'location', 'जगह', 'chotu', 'చోటు'])) return 'site'
  if (has(text, [...W.nameWord, ...W.contractor])) return 'contractor'
  return null
}

const ZERO = ['zero', 'shunya', 'sifar', 'शून्य', 'ज़ीरो', 'जीरो', 'sunna', 'సున్నా', 'జీరో']

/** An Indian mobile number as 10 digits, or null. Accepts +91 and a leading 0. */
export function cleanPhone(raw: string): string | null {
  let d = raw.replace(/\D/g, '').replace(/^0+/, '')
  if (d.length === 12 && d.startsWith('91')) d = d.slice(2)
  return d.length === 10 && /^[6-9]/.test(d) ? d : null
}

/** A phone number spoken digit by digit, in digits or number words. */
export function parsePhone(text: string): string | null {
  let digits = ''
  for (const tk of tokensOf(text)) {
    if (/^\d+$/.test(tk)) digits += tk
    else if (tokenIn(tk, ZERO)) digits += '0'
    else if (tk in UNIT && UNIT[tk] < 10) digits += UNIT[tk]
  }
  return cleanPhone(digits)
}

/** A short spoken name: the first few words, without filler. */
export function cleanName(text: string, maxWords = 2): string {
  const drop = [...W.filler, ...W.nameWord, 'i', 'am', 'my', 'me', 'this', 'witness', 'main', 'mera', 'hoon', 'hun', 'gawah', 'मैं', 'मेरा', 'हूँ', 'हूं', 'गवाह', 'nenu', 'naa', 'saakshi', 'నేను', 'నా', 'సాక్షి']
  const words = tokensOf(text).filter((t) => !tokenIn(t, drop))
  return titleCase(words.slice(0, maxWords).join(' '))
}
