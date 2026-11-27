import { describe, expect, it } from 'vitest'
import { cleanPhone, detectIntent, findNumbers, normalize, parseAdvance, parseAmount, parseDay, parseDeal, parseField, parsePhone, parseYesNo } from './parse'
import { tally, undoLast, upsertDay } from './ledger'

const nums = (s: string) => findNumbers(normalize(s).split(' ')).map((n) => n.value)

describe('numbers', () => {
  it('reads digits in any script', () => {
    expect(nums('600 rupaye')).toEqual([600])
    expect(nums('६०० रुपये')).toEqual([600])
    expect(nums('౭౦౦ రూపాయలు')).toEqual([700])
    expect(nums('3,600')).toEqual([3600])
  })
  it('reads Hindi number words', () => {
    expect(nums('chhe sau')).toEqual([600])
    expect(nums('saat sau pachas')).toEqual([750])
    expect(nums('dedh sau')).toEqual([150])
    expect(nums('sade paanch sau')).toEqual([550])
    expect(nums('do hazaar paanch sau')).toEqual([2500])
    expect(nums('छह सौ')).toEqual([600])
    expect(nums('6 sau')).toEqual([600])
  })
  it('reads Telugu and English number words', () => {
    expect(nums('aaru vandalu')).toEqual([600])
    expect(nums('ఆరొందలు')).toEqual([600])
    expect(nums('ఏడు వందలు')).toEqual([700])
    expect(nums('six hundred')).toEqual([600])
  })
})

describe('parseDeal', () => {
  it('reads a Hinglish deal and ignores the sector number', () => {
    expect(parseDeal('Verma thekedar, Sector 62 site, 600 rupaye roz')).toEqual({ contractor: 'Verma', site: 'Sector 62', rate: 600 })
  })
  it('reads a Devanagari deal', () => {
    expect(parseDeal('वर्मा ठेकेदार सेक्टर 62 साइट 600 रुपये रोज')).toEqual({ contractor: 'वर्मा', site: 'सेक्टर 62', rate: 600 })
  })
  it('reads a Telugu deal', () => {
    expect(parseDeal('రమేష్ మేస్త్రీ, కూకట్‌పల్లి సైట్, రోజుకు 700 రూపాయలు')).toEqual({ contractor: 'రమేష్', site: 'కూకట్‌పల్లి', rate: 700 })
  })
  it('reads a Telugu deal in Roman letters', () => {
    expect(parseDeal('Ramesh mestri, Kukatpally site, rojuku 700 rupayalu')).toEqual({ contractor: 'Ramesh', site: 'Kukatpally', rate: 700 })
  })
  it('handles a rate given in words and a missing site', () => {
    expect(parseDeal('Sharma seth ke yahan dihadi saat sau')).toMatchObject({ contractor: 'Sharma', rate: 700 })
  })
  it('returns no rate when none was said', () => {
    expect(parseDeal('Verma thekedar ke saath kaam').rate).toBeNull()
  })
  it('does not take a sector number as the rate', () => {
    expect(parseDeal('Verma thekedar sector 62').rate).toBeNull()
  })
})

describe('answers', () => {
  it('yes and no across languages and slang', () => {
    for (const y of ['haan', 'हाँ पक्का', 'sahi hai', 'done', 'sorted', 'అవును', 'sare']) expect(parseYesNo(y)).toBe(true)
    for (const n of ['nahi', 'नहीं', 'galat hai', 'sahi nahi hai', 'కాదు', 'ledu']) expect(parseYesNo(n)).toBe(false)
    expect(parseYesNo('kya')).toBeNull()
  })
  it('day worked', () => {
    expect(parseDay('haan poora din')).toBe(1)
    expect(parseDay('full day')).toBe(1)
    expect(parseDay('aadha din')).toBe(0.5)
    expect(parseDay('సగం రోజు')).toBe(0.5)
    expect(parseDay('nahi')).toBe(0)
    expect(parseDay('aaj chhutti')).toBe(0)
    expect(parseDay('kuch aur')).toBeNull()
  })
  it('advance in several words for it', () => {
    expect(parseAdvance('200 advance liya')).toBe(200)
    expect(parseAdvance('paanch sau udhaar liya')).toBe(500)
    expect(parseAdvance('300 అప్పు తీసుకున్నా')).toBe(300)
    expect(parseAdvance('appu 300')).toBe(300)
    expect(parseAdvance('aaj kaam hua')).toBeNull()
  })
  it('amounts ignore tiny numbers', () => {
    expect(parseAmount('ek din 600')).toBe(600)
  })
  it('which field is wrong', () => {
    expect(parseField('rate galat hai')).toBe('rate')
    expect(parseField('naam galat')).toBe('contractor')
    expect(parseField('site')).toBe('site')
  })
})

describe('English', () => {
  it('reads an English deal', () => {
    expect(parseDeal('Verma contractor, Sector 62 site, 600 rupees a day')).toEqual({ contractor: 'Verma', site: 'Sector 62', rate: 600 })
    expect(parseDeal('Working for Sharma contractor at Green Park site for 700 rupees per day')).toEqual({ contractor: 'Sharma', site: 'Green Park', rate: 700 })
  })
  it('understands English answers', () => {
    expect(parseYesNo("yes that's right")).toBe(true)
    expect(parseYesNo('agreed')).toBe(true)
    expect(parseYesNo('not right')).toBe(false)
    expect(parseDay('I worked a full day')).toBe(1)
    expect(parseDay('half day')).toBe(0.5)
    expect(parseDay('no work today')).toBe(0)
    expect(parseAdvance('I took 200 advance')).toBe(200)
    expect(parseAdvance('I borrowed three hundred')).toBe(300)
  })
  it('routes English sentences', () => {
    expect(detectIntent('how much am I owed')).toBe('payday')
    expect(detectIntent('I worked a full day today')).toBe('checkin')
    expect(detectIntent('send a complaint')).toBe('complaint')
    expect(detectIntent('new deal')).toBe('newdeal')
    expect(detectIntent("that's wrong, undo it")).toBe('fix')
    expect(detectIntent('I took 200 advance')).toBe('advance')
  })
})

describe('phone numbers', () => {
  it('reads a number spoken as digits, with or without the country code', () => {
    expect(parsePhone('98765 43210')).toBe('9876543210')
    expect(parsePhone('+91 98765 43210')).toBe('9876543210')
    expect(parsePhone('098765 43210')).toBe('9876543210')
    expect(parsePhone('९८७६५ ४३२१०')).toBe('9876543210')
  })
  it('reads a number spoken in words', () => {
    expect(parsePhone('nau aath saat chhe paanch chaar teen do ek zero')).toBe('9876543210')
    expect(parsePhone('nine eight seven six five four three two one shunya')).toBe('9876543210')
  })
  it('rejects numbers that are not Indian mobiles', () => {
    expect(parsePhone('12345')).toBeNull()
    expect(parsePhone('12345 67890')).toBeNull()
    expect(cleanPhone('+91-98765-43210')).toBe('9876543210')
  })
})

describe('intent', () => {
  it('routes home-screen sentences', () => {
    expect(detectIntent('mera kitna banta hai')).toBe('payday')
    expect(detectIntent('నాకు ఎంత రావాలి')).toBe('payday')
    expect(detectIntent('shikayat bhejo')).toBe('complaint')
    expect(detectIntent('200 advance liya')).toBe('advance')
    expect(detectIntent('naya sauda')).toBe('newdeal')
    expect(detectIntent('aaj poora din kaam hua')).toBe('checkin')
    expect(detectIntent('galat hai theek karo')).toBe('fix')
    expect(detectIntent('namaste')).toBe('unknown')
  })
})

describe('ledger', () => {
  const at = (day: number) => new Date(2026, 10, day, 18).getTime()
  it('amount due = days x rate - advances', () => {
    const days = [1, 1, 0.5, 1].map((fraction, i) => ({ date: `2026-11-2${i}`, fraction: fraction as 0.5 | 1, at: at(20 + i) }))
    expect(tally({ rate: 600, days, advances: [{ amount: 200, at: at(21) }] })).toEqual({ days: 3.5, gross: 2100, advances: 200, due: 1900 })
  })
  it('logging the same day twice replaces the entry', () => {
    let days = upsertDay([], 1, at(20))
    days = upsertDay(days, 0.5, at(20))
    expect(days).toHaveLength(1)
    expect(days[0].fraction).toBe(0.5)
  })
  it('undo removes the latest entry of either kind', () => {
    const deal = { days: upsertDay([], 1, at(20)), advances: [{ amount: 200, at: at(21) }] }
    const once = undoLast(deal)!
    expect(once.advances).toHaveLength(0)
    const twice = undoLast(once)!
    expect(twice.days).toHaveLength(0)
    expect(undoLast(twice)).toBeNull()
  })
})
