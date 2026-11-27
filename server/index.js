// Small server: serves the built app and keeps a backup of each phone's deals.
// The phone stays the source of truth, so the app works with no internet.
// Audio recordings are never uploaded; they stay on the phone.

import express from 'express'
import { DatabaseSync } from 'node:sqlite'
import { existsSync, mkdirSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const PORT = Number(process.env.PORT || 8080)
const DB_PATH = process.env.DB_PATH || path.join(root, 'data', 'pakki-zubaan.db')
// Optional. Digits only, with country code. When unset, sharing opens WhatsApp's contact picker.
const HELPLINE = (process.env.HELPLINE_WHATSAPP || '').replace(/\D/g, '')

mkdirSync(path.dirname(DB_PATH), { recursive: true })
const db = new DatabaseSync(DB_PATH)
db.exec(`CREATE TABLE IF NOT EXISTS deals (
  id TEXT PRIMARY KEY,
  device_id TEXT NOT NULL,
  body TEXT NOT NULL,
  updated_at INTEGER NOT NULL
)`)
db.exec('CREATE INDEX IF NOT EXISTS deals_device ON deals (device_id)')

// A deal can only be overwritten by the device that created it.
const upsert = db.prepare(`INSERT INTO deals (id, device_id, body, updated_at) VALUES (?, ?, ?, ?)
  ON CONFLICT(id) DO UPDATE SET body = excluded.body, updated_at = excluded.updated_at
  WHERE deals.device_id = excluded.device_id`)
const byDevice = db.prepare('SELECT body FROM deals WHERE device_id = ? ORDER BY updated_at DESC')

const ID = /^[A-Za-z0-9-]{8,64}$/
const app = express()
app.disable('x-powered-by')
app.use(express.json({ limit: '300kb' }))

app.get('/api/health', (_req, res) => res.json({ ok: true }))
app.get('/api/config', (_req, res) => res.json({ helpline: HELPLINE, helplineSet: HELPLINE !== '' }))

app.post('/api/sync', (req, res) => {
  const { deviceId, deals } = req.body ?? {}
  if (typeof deviceId !== 'string' || !ID.test(deviceId) || !Array.isArray(deals) || deals.length > 200) {
    return res.status(400).json({ error: 'bad request' })
  }
  const now = Date.now()
  let saved = 0
  for (const deal of deals) {
    if (!deal || typeof deal.id !== 'string' || !ID.test(deal.id) || typeof deal.rate !== 'number') continue
    upsert.run(deal.id, deviceId, JSON.stringify(deal), now)
    saved++
  }
  res.json({ saved })
})

// The device id is a random UUID that only that phone knows; it acts as the key to its own backup.
app.get('/api/deals/:deviceId', (req, res) => {
  if (!ID.test(req.params.deviceId)) return res.status(400).json({ error: 'bad request' })
  res.json({ deals: byDevice.all(req.params.deviceId).map((row) => JSON.parse(row.body)) })
})

const dist = path.join(root, 'dist')
if (existsSync(dist)) {
  // Files under /assets have a content hash in their name, so they can be cached for good.
  // Everything else (index.html, sw.js, the manifest) must be re-checked on every load,
  // or a browser keeps an old page that points at files a new build has removed.
  const hashed = `${path.sep}assets${path.sep}`
  app.use(express.static(dist, { setHeaders: (res, file) => res.setHeader('Cache-Control', file.includes(hashed) ? 'public, max-age=31536000, immutable' : 'no-cache') }))
  // Page routes fall back to the app. A missing file is a 404, never the app's HTML.
  app.use((req, res, next) =>
    req.method === 'GET' && !req.path.startsWith('/api/') && !path.extname(req.path)
      ? res.sendFile(path.join(dist, 'index.html'), { headers: { 'Cache-Control': 'no-cache' } })
      : next(),
  )
  app.use((_req, res) => res.status(404).json({ error: 'not found' }))
} else {
  app.get('/', (_req, res) => res.type('text').send('Pakki Zubaan API is running. Build the app with "npm run build" to serve the screens.'))
}

app.use((err, _req, res, _next) => res.status(err?.status || 500).json({ error: 'server error' }))

app.listen(PORT, () => console.log(`Pakki Zubaan on http://localhost:${PORT} (helpline ${HELPLINE ? 'set' : 'not set'})`))
