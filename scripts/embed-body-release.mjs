// Before publishing to npm (prepack): put this version's GitHub release
// manifest (body-latest.json) into the package as lib/body-release.json, so
// the plugin knows the body's checksums even where GitHub cannot be reached
// (src/dsh/body-install.ts bundledRelease). The GitHub release must exist
// first; publishing without it fails here.

import { readFileSync, writeFileSync } from 'node:fs'

const { version } = JSON.parse(readFileSync('package.json', 'utf8'))
// The desktop body's releases are versioned independently of the plugin and
// live upstream: embed the latest body manifest instead of requiring a body
// release that matches the plugin's own version.
const base = 'https://github.com/AIcivilization/dsh-her/releases/latest/download/'
const res = await fetch(`${base}body-latest.json`, { redirect: 'follow', signal: AbortSignal.timeout(60_000) })
if (!res.ok) throw new Error(`读不到最新身体发布（${res.status}）：${base}body-latest.json`)
const manifest = await res.json()
if (manifest.version === undefined || typeof manifest.assets !== 'object') throw new Error('body-latest.json 不对')
writeFileSync('lib/body-release.json', `${JSON.stringify({ base, manifest }, null, 2)}\n`)
console.log(`lib/body-release.json: body ${manifest.version} (${Object.keys(manifest.assets).join(', ')})`)
