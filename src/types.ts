export type Lang = 'en' | 'hi' | 'te'

export type ClipRole = 'deal' | 'contractor' | 'witness'

export interface Clip {
  id: string
  role: ClipRole
  at: number
  /** SHA-256 of the audio, so anyone can check the clip was not edited later. */
  hash: string
}

export interface DayEntry {
  date: string // YYYY-MM-DD
  fraction: 0 | 0.5 | 1
  at: number
}

export interface Advance {
  amount: number
  at: number
}

/** A contractor saved from the phone's contact list. Phone: 10 digits, kept on this phone only. */
export interface Contact {
  id: string
  name: string
  phone: string
}

export interface Deal {
  id: string
  contractor: string
  /** The contractor's mobile number, when he is a saved contact. Never sent to the server. */
  contractorPhone?: string
  site: string
  rate: number
  startedAt: number
  geo?: { lat: number; lng: number }
  transcript: string
  contractorConfirmed: boolean
  witness?: string
  clips: Clip[]
  days: DayEntry[]
  advances: Advance[]
  /** Fingerprint of the deal terms and its clips. */
  seal: string
  sample?: boolean
}

export interface Data {
  lang: Lang | null
  deviceId: string
  deals: Deal[]
  activeDealId: string | null
  contacts: Contact[]
}

export interface Draft {
  contractor: string
  site: string
  rate: number
}
