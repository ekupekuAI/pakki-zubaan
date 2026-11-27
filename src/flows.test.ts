import { describe, expect, it } from 'vitest'
import type { Data } from './types'
import { contractorYes, newDeal, type Ctx } from './flows'
import { strings } from './lib/strings'

/** A worker who answers each question with the next scripted line. */
function session(answers: string[], lang: 'en' | 'hi' | 'te' = 'en') {
  let data: Data = { lang, deviceId: 'test-device', deals: [], activeDealId: null, contacts: [] }
  const said: string[] = []
  const s = strings(lang)
  const ctx: Ctx = {
    s,
    lang,
    get: () => data,
    update: (fn) => (data = fn(data)),
    recordSeparately: () => false,
    io: {
      say: async (text) => void said.push(text),
      hear: async () => ({ text: answers.shift() ?? '', confidence: 1 }),
      record: async () => undefined,
      pick: async (options) => options[0].value,
      draft: () => {},
      share: () => {},
      highlightDue: () => {},
      openHistory: () => {},
    },
  }
  return { ctx, said, s, data: () => data }
}

describe('new work', () => {
  it('is saved after two turns: say it, confirm it', async () => {
    const t = session(['Verma contractor, Sector 62 site, 600 rupees a day', 'yes'])
    await newDeal(t.ctx)
    const [deal] = t.data().deals
    expect(deal).toMatchObject({ contractor: 'Verma', rate: 600, contractorConfirmed: false })
    expect(deal.witness).toBeUndefined()
    expect(t.said).toEqual([t.s.askDeal, t.s.confirmDeal({ contractor: deal.contractor, site: deal.site, rate: 600 }), t.s.saved])
  })

  it('works the same in Hindi', async () => {
    const t = session(['शर्मा ठेकेदार सेक्टर 15 साइट 700 रुपये रोज़', 'हाँ'], 'hi')
    await newDeal(t.ctx)
    expect(t.data().deals[0]).toMatchObject({ rate: 700, contractorConfirmed: false })
    expect(t.said.at(-1)).toBe(t.s.saved)
  })
})

describe("the contractor's yes", () => {
  it('is added to a deal that is already saved', async () => {
    const t = session(['Verma contractor, Sector 62 site, 600 rupees a day', 'yes', 'yes okay'])
    await newDeal(t.ctx)
    const before = t.data().deals[0].seal
    await contractorYes(t.ctx)
    const deal = t.data().deals[0]
    expect(deal.contractorConfirmed).toBe(true)
    expect(deal.seal).toBe(before) // no clip in this test, so the sealed content is unchanged
    expect(t.said.at(-1)).toBe(t.s.contractorDone)
  })

  it('stays off when he says nothing or refuses', async () => {
    const t = session(['Verma contractor, Sector 62 site, 600 rupees a day', 'yes', 'no'])
    await newDeal(t.ctx)
    await contractorYes(t.ctx)
    expect(t.data().deals[0].contractorConfirmed).toBe(false)
    expect(t.said.at(-1)).toBe(t.s.contractorSkipped)
  })
})
