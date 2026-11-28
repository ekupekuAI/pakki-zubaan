import { writeFileSync } from 'node:fs'
import path from 'node:path'
import { defineConfig } from 'vitest/config'
import type { Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// VITE_BASE is the folder the app is served from ("/" in Docker, "/pakki-zubaan/"
// on GitHub Pages). SITE_URL is the public address, when there is one.
const base = process.env.VITE_BASE || '/'
const siteUrl = (process.env.SITE_URL || '').replace(/\/$/, '')

const description = 'Pakki Zubaan is a free voice app for daily-wage workers. Say the wage you were promised in Hindi, Telugu or English, and keep the record until payday.'

/** Search-engine tags that need the public address, plus a sitemap. Skipped when there is none. */
function seo(): Plugin {
  return {
    name: 'pz-seo',
    transformIndexHtml(html) {
      if (!siteUrl) return html
      const schema = {
        '@context': 'https://schema.org',
        '@type': 'WebApplication',
        name: 'Pakki Zubaan',
        url: `${siteUrl}/`,
        description,
        applicationCategory: 'FinanceApplication',
        operatingSystem: 'Android, any modern browser',
        inLanguage: ['hi', 'te', 'en'],
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'INR' },
      }
      const tags = [
        `<link rel="canonical" href="${siteUrl}/" />`,
        `<meta property="og:url" content="${siteUrl}/" />`,
        `<script type="application/ld+json">${JSON.stringify(schema)}</script>`,
      ].join('\n    ')
      return html.replace('</head>', `  ${tags}\n  </head>`)
    },
    writeBundle(options) {
      if (!siteUrl || !options.dir) return
      const today = new Date().toISOString().slice(0, 10)
      writeFileSync(
        path.join(options.dir, 'sitemap.xml'),
        `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>${siteUrl}/</loc><lastmod>${today}</lastmod></url>\n</urlset>\n`,
      )
      writeFileSync(path.join(options.dir, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${siteUrl}/sitemap.xml\n`)
    },
  }
}

export default defineConfig({
  base,
  plugins: [react(), tailwindcss(), seo()],
  server: { proxy: { '/api': 'http://localhost:8080' } },
  test: { environment: 'node', include: ['src/**/*.test.ts'] },
})
