import type { Contact, Data, Deal, Lang } from '../types'
import { dateKey } from './ledger'

// The phone is the source of truth. Deals live in localStorage, audio clips in
// IndexedDB, and both work with no internet. The server only keeps a backup of
// the deal text; recordings stay on the phone until the worker shares them.

const KEY = 'pz.v1'

const uid = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`)
export const newId = uid

function sampleDeal(lang: Lang | null): Deal {
  const now = Date.now()
  const day = 86_400_000
  const at = (back: number) => now - back * day
  return {
    id: 'sample',
    sample: true,
    contractor: lang === 'te' ? 'వర్మ' : 'Verma',
    site: 'Sector 62',
    rate: 600,
    startedAt: at(4),
    transcript: 'Verma thekedar, Sector 62 site, 600 rupaye roz',
    contractorConfirmed: true,
    clips: [],
    days: [4, 3, 2, 1].map((b) => ({ date: dateKey(at(b)), fraction: 1 as const, at: at(b) })),
    advances: [{ amount: 200, at: at(2) }],
    seal: 'sample00',
  }
}

export function load(): Data {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) return { contacts: [], ...(JSON.parse(raw) as Partial<Data>) } as Data
  } catch {
    /* fall through to a fresh start */
  }
  return { lang: null, deviceId: uid(), deals: [sampleDeal(null)], activeDealId: 'sample', contacts: [] }
}

/** Match a spoken contractor name against saved contacts: full name or first name. */
export function findContact(contacts: Contact[], name: string): Contact | undefined {
  const n = name.trim().toLowerCase()
  if (!n) return undefined
  return contacts.find((c) => {
    const saved = c.name.trim().toLowerCase()
    return saved === n || saved.split(/\s+/)[0] === n
  })
}

export function save(data: Data) {
  try {
    localStorage.setItem(KEY, JSON.stringify(data))
  } catch {
    /* storage full or blocked: the app keeps working for this session */
  }
}

export const activeDeal = (data: Data): Deal | undefined => data.deals.find((d) => d.id === data.activeDealId)

// --- audio clips (IndexedDB) ---

function db(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('pz-audio', 1)
    open.onupgradeneeded = () => open.result.createObjectStore('clips')
    open.onsuccess = () => resolve(open.result)
    open.onerror = () => reject(open.error)
  })
}

export async function putClip(id: string, blob: Blob): Promise<void> {
  const d = await db()
  await new Promise<void>((resolve, reject) => {
    const tx = d.transaction('clips', 'readwrite')
    tx.objectStore('clips').put(blob, id)
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
}

export async function getClip(id: string): Promise<Blob | undefined> {
  const d = await db()
  return new Promise((resolve) => {
    const req = d.transaction('clips').objectStore('clips').get(id)
    req.onsuccess = () => resolve(req.result as Blob | undefined)
    req.onerror = () => resolve(undefined)
  })
}

export async function sha256(input: Blob | string): Promise<string> {
  const bytes = typeof input === 'string' ? new TextEncoder().encode(input) : new Uint8Array(await input.arrayBuffer())
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

// --- backup to the server ---

export async function backup(data: Data): Promise<boolean> {
  // Other people's phone numbers stay on this phone: strip them before the backup.
  const deals = data.deals.filter((d) => !d.sample).map(({ contractorPhone: _phone, ...rest }) => rest)
  if (!deals.length || !navigator.onLine) return false
  try {
    const res = await fetch(`${import.meta.env.BASE_URL}api/sync`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ deviceId: data.deviceId, deals }),
    })
    return res.ok
  } catch {
    return false
  }
}

export async function helplineNumber(): Promise<string> {
  try {
    const res = await fetch(`${import.meta.env.BASE_URL}api/config`)
    return res.ok ? ((await res.json()).helpline as string) || '' : ''
  } catch {
    return ''
  }
}
