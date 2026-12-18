#!/usr/bin/env node
// 打包时生成 npm 包内的 CHANGELOG.md：取最近 10 个版本（含当前版本），
// 从 Conventional Commits 按 Keep a Changelog 风格汇总。
// 用法：node scripts/changelog.ts [输出路径]
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'

const MAX_RELEASES = 10
const outPath = process.argv[2] ?? 'dist/quickwin/CHANGELOG.md'

type Release = {
  version: string
  date: string
  range: string
}

const pkg = JSON.parse(readFileSync('package.json', 'utf8')) as {
  version: string
  repository?: { url?: string }
}

const repoUrl = (pkg.repository?.url ?? '')
  .replace(/^git\+/, '')
  .replace(/^git@github\.com:/, 'https://github.com/')
  .replace(/\.git$/, '')

function git(...args: string[]): string {
  return execFileSync('git', args, { encoding: 'utf8' }).trim()
}

const repoTags = git('tag', '--merged', 'HEAD', '--list', 'v*', '--sort=-v:refname')
  .split('\n')
  .map(t => t.trim())
  .filter(t => /^v\d+\.\d+\.\d+$/.test(t))

const releases: Release[] = []
const latestTag = repoTags[0]
// 本地 make npm-pkg 时 package.json 可能已 bump 但还没打 tag
if (pkg.version !== latestTag?.replace(/^v/, '')) {
  releases.push({
    version: pkg.version,
    date: git('log', '-1', '--format=%cs', 'HEAD'),
    range: latestTag ? `${latestTag}..HEAD` : 'HEAD',
  })
}
for (let i = 0; releases.length < MAX_RELEASES && i < repoTags.length; i++) {
  const tag = repoTags[i]
  const prev = repoTags[i + 1]
  releases.push({
    version: tag.replace(/^v/, ''),
    date: git('log', '-1', '--format=%cs', tag),
    range: prev ? `${prev}..${tag}` : tag,
  })
}

const SECTIONS = [
  ['breaking', 'Breaking Changes'],
  ['feat', 'Added'],
  ['perf', 'Changed'],
  ['fix', 'Fixed'],
  ['other', 'Other'],
] as const

const CONVENTIONAL = /^([a-zA-Z][a-zA-Z0-9-]*)(?:\(([^)]+)\))?(!)?:\s+(.+)$/
const KEEP_TYPES = new Set(['feat', 'fix', 'perf'])
const SKIP_TYPES = new Set(['chore', 'docs', 'test', 'ci', 'build', 'refactor', 'style'])

function readCommits(range: string): string[] {
  const raw = git('log', '--no-merges', '--reverse', '--format=%s%x1f%b%x1e', range)
  if (!raw) return []
  return raw.split('\x1e').map(rec => rec.trim()).filter(Boolean)
}

function bullet(scope: string, summary: string): string {
  return scope ? `**${scope}**: ${summary}` : summary
}

function renderRelease(rel: Release): string {
  const buckets = new Map<string, string[]>()
  const add = (section: string, line: string) => {
    const items = buckets.get(section) ?? []
    items.push(line)
    buckets.set(section, items)
  }

  for (const rec of readCommits(rel.range)) {
    const sep = rec.indexOf('\x1f')
    const subject = (sep >= 0 ? rec.slice(0, sep) : rec).trim()
    const body = sep >= 0 ? rec.slice(sep + 1) : ''
    const m = CONVENTIONAL.exec(subject)
    if (!m) {
      add('other', subject)
      continue
    }
    const type = m[1]
    const scope = m[2] ?? ''
    const breaking = m[3] === '!' || /BREAKING[ -]CHANGE:/.test(body)
    const line = bullet(scope, m[4].trim())
    if (breaking) add('breaking', line)
    else if (KEEP_TYPES.has(type)) add(type, line)
    else if (!SKIP_TYPES.has(type)) add('other', line)
  }

  let out = `## ${rel.version} - ${rel.date}\n`
  let hasEntries = false
  for (const [key, title] of SECTIONS) {
    const items = buckets.get(key)
    if (!items?.length) continue
    hasEntries = true
    out += `\n### ${title}\n\n${items.map(item => `- ${item}`).join('\n')}\n`
  }
  if (!hasEntries) out += '\n_No notable changes._\n'
  return out
}

const header = [
  '# Changelog',
  '',
  `Recent ${MAX_RELEASES} releases. Full history: ${repoUrl}/releases`,
  '',
].join('\n')

const content = header + '\n' + releases.map(renderRelease).join('\n')
mkdirSync(dirname(outPath), { recursive: true })
writeFileSync(outPath, content.endsWith('\n') ? content : content + '\n')
console.log(`Generated ${outPath} (${releases.length} releases)`)
