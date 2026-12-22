import { readFileSync } from 'node:fs'

// Assert the published title against the version that was actually built.
export const releaseVersion='v'+JSON.parse(readFileSync(new URL('../package.json',import.meta.url),'utf8')).version
