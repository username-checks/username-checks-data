// Tests every site in wmn-data.json: a known account must be found, an invented one must not.
// Writes REPORT.md and results.json. It never edits the data: one run from one network
// cannot tell a dead rule from a site that blocks this network, so a person decides.
// Usage: node scripts/verify.mjs [limit]   (Node 22+, no dependencies)
import { readFileSync, writeFileSync } from 'fs'

const TIMEOUT_MS = 10_000
const WORKERS = 20
const UA = 'Mozilla/5.0 (compatible; username-checks-data/1.0)'
const REDIRECT_CODES = [301, 302, 303, 307, 308]

// Follow redirects by hand: Node's fetch leaks the connection of a redirect with a large body
async function fetchFollowing(url, init) {
  let { method, headers, body } = init
  for (let hops = 0; ; hops++) {
    const res = await fetch(url, { signal: init.signal, method, headers, body, redirect: 'manual' })
    const location = res.headers.get('location')
    if (!REDIRECT_CODES.includes(res.status) || !location) return { res, url, redirected: hops > 0 }
    await res.body?.cancel().catch(() => {})
    if (hops >= 20) throw new Error('Too many redirects')
    if ((res.status === 301 || res.status === 302) && method === 'POST' || res.status === 303 && method !== 'GET') {
      method = 'GET'
      body = undefined
    }
    url = new URL(location, url).href
  }
}

// Returns 'found', 'not_found' or 'error' (blocked, rate limited, timed out, unreachable)
export async function check(site, username) {
  const url = site.uri_check.replace('{account}', encodeURIComponent(username))
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS)
  try {
    const init = {
      signal: controller.signal,
      method: site.post_body ? 'POST' : 'GET',
      headers: { 'User-Agent': UA, ...(site.headers ?? {}) },
      body: site.post_body?.replace('{account}', username),
    }
    // A few sites (osu!, Strava) signal a hit WITH a redirect, so following it would destroy the check
    const successIsRedirect = site.e_code >= 300 && site.e_code < 400
    const { res, url: finalUrl, redirected } = successIsRedirect
      ? { res: await fetch(url, { ...init, redirect: 'manual' }), url, redirected: false }
      : await fetchFollowing(url, init)

    const statusMatches = res.status === site.e_code
    // A refusal is not an answer: the account may exist, so count it as an error, not a miss
    const refused = !statusMatches && res.status !== site.m_code &&
      ([401, 403, 429].includes(res.status) || res.status >= 500)
    if (refused) {
      await res.body?.cancel().catch(() => {})
      return 'error'
    }
    const text = await res.text()
    // Sites that answer "no such account" by bouncing to a generic page (the username drops out of the URL)
    const bounced = site.m_code >= 300 && site.m_code < 400 && redirected &&
      !finalUrl.toLowerCase().includes(username.toLowerCase())
    const found = statusMatches && text.includes(site.e_string) &&
      !(site.m_string && text.includes(site.m_string)) && !bounced
    return found ? 'found' : 'not_found'
  } catch {
    return 'error'
  } finally {
    clearTimeout(timer)
  }
}

function verdict(known, fake) {
  if (fake === 'found') return 'false_positive'
  if (known.includes('found')) return 'working'
  if (known.every((k) => k === 'error')) return 'blocked'
  return 'broken'
}

const limit = Number(process.argv[2]) || Infinity
const sites = JSON.parse(readFileSync('wmn-data.json', 'utf8')).sites.slice(0, limit)
const fakeName = 'qzxv' + Math.random().toString(36).slice(2, 12)
const results = []
const queue = [...sites]
await Promise.all(Array.from({ length: WORKERS }, async () => {
  while (queue.length) {
    const site = queue.shift()
    const known = await Promise.all(site.known.slice(0, 2).map((k) => check(site, k)))
    const fake = await check(site, fakeName)
    results.push({ name: site.name, verdict: verdict(known, fake), known, fake })
  }
}))
results.sort((a, b) => a.name.toLowerCase().localeCompare(b.name.toLowerCase()))

const date = new Date().toISOString().slice(0, 10)
const by = (v) => results.filter((r) => r.verdict === v)
const list = (v) => by(v).map((r) => `- ${r.name}`).join('\n') || '- none'
const report = `# Verification report, ${date}

Tested ${results.length} sites from a GitHub Actions runner. Each site was checked with up to two
known accounts from its \`known\` list and one invented username.

| Result | Sites | Meaning |
|---|---|---|
| Working | ${by('working').length} | a known account was found and the invented name was not |
| Blocked | ${by('blocked').length} | the site refused every request from this network (403, 429, timeout). The rule may still work elsewhere |
| Broken | ${by('broken').length} | the site answered but no known account was found. The rule or the known accounts need fixing |
| False positive | ${by('false_positive').length} | the invented username was reported as found. Do not trust this rule |

One run from one network is not a verdict. Sites block data-centre addresses, rate limit and time out,
and results change from run to run. Nothing is removed from the data on the strength of a single report.

## False positives

${list('false_positive')}

## Broken

${list('broken')}

## Blocked from this runner

${list('blocked')}
`
const summary = { sites: results.length, ...Object.fromEntries(['working', 'blocked', 'broken', 'false_positive'].map((v) => [v, by(v).length])) }
writeFileSync('REPORT.md', report)
writeFileSync('results.json', JSON.stringify({ date, summary, results }, null, 1) + '\n')
writeFileSync('assets/status.svg', statusSvg(date, summary))
console.log(summary)

// The chart at the top of the README: one stacked bar, redrawn every run
function statusSvg(date, s) {
  const parts = [
    ['Working', s.working, '#2ea043'],
    ['Blocked from runner', s.blocked, '#d29922'],
    ['Broken', s.broken, '#da3633'],
    ['False positive', s.false_positive, '#8957e5'],
  ]
  const W = 760, x0 = 30, barW = W - 60
  let x = x0
  const bars = parts.map(([, n, c]) => {
    const w = (n / s.sites) * barW
    const r = `<rect x="${x.toFixed(1)}" y="62" width="${w.toFixed(1)}" height="22" fill="${c}"/>`
    x += w
    return r
  }).join('')
  let lx = x0 // legend items placed by an estimated text width (about 7.5px per character at 13px)
  const legend = parts.map(([label, n, c]) => {
    const g = `<g transform="translate(${lx.toFixed(0)},112)"><rect width="12" height="12" rx="3" fill="${c}"/>` +
      `<text x="20" y="11" class="t">${label} <tspan class="b">${n}</tspan></text></g>`
    lx += 20 + `${label} ${n}`.length * 7.5 + 32
    return g
  }).join('')
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="146" viewBox="0 0 ${W} 146">
<style>text{font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;fill:#e6edf3}.t{font-size:13px;fill:#9198a1}.b{font-weight:600;fill:#e6edf3}</style>
<rect width="${W}" height="146" rx="12" fill="#161b22" stroke="#30363d"/>
<text x="${x0}" y="40" font-size="17" font-weight="600">Last verification: ${s.working} of ${s.sites} sites working</text>
<text x="${W - 30}" y="40" font-size="13" text-anchor="end" class="t">${date}</text>
<clipPath id="c"><rect x="${x0}" y="62" width="${barW}" height="22" rx="6"/></clipPath>
<g clip-path="url(#c)"><rect x="${x0}" y="62" width="${barW}" height="22" fill="#30363d"/>${bars}</g>
${legend}
</svg>
`
}
