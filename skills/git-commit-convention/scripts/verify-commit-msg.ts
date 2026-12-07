/**
 * Zero-dependency Conventional Commits message validator.
 * Compatible with Git `commit-msg` hook (`verify-commit-msg.ts <file>`),
 * `--file <path>`, `--message <text>`, or stdin.
 * Runnable via `node` (Node 24+) or `npx tsx`.
 */

import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ALLOWED_TYPES = [
  'feat',
  'fix',
  'docs',
  'style',
  'refactor',
  'perf',
  'test',
  'build',
  'ci',
  'chore',
  'revert',
] as const

const HEADER_RE = new RegExp(
  `^(${ALLOWED_TYPES.join('|')})(?:\\(([a-z0-9._/-]+)\\))?(!)?: (.+)$`,
)

const BYPASS_PREFIXES = [
  /^Merge\b/,
  /^Revert "/,
  /^fixup! /,
  /^squash! /,
  /^amend! /,
] as const

const VAGUE_SUBJECTS = new Set([
  'update',
  'updates',
  'update files',
  'update code',
  'fix',
  'fixes',
  'fix bug',
  'fix bugs',
  'bug fix',
  'misc',
  'wip',
  'temp',
  'test',
  'changes',
  'minor changes',
  '更新',
  '修改',
  '更新代码',
  '修改代码',
  '提交代码',
  '修复问题',
  '修复了一些问题',
  '优化代码',
  '优化逻辑',
  '调整',
])

const DEFAULT_MAX_SUBJECT_LENGTH = 72

export interface VerifyCommitOptions {
  maxSubjectLength?: number
}

export interface VerifyCommitResult {
  ok: boolean
  bypassed: boolean
  errors: string[]
  warnings: string[]
}

function stripGitComments(raw: string): string {
  const normalized = raw.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n')
  const cutMarker = '# ------------------------ >8 ------------------------'
  const cutIdx = normalized.indexOf(cutMarker)
  const beforeCut = cutIdx === -1 ? normalized : normalized.slice(0, cutIdx)
  return beforeCut
    .split('\n')
    .filter((line) => !line.startsWith('#'))
    .join('\n')
    .trimEnd()
}

function startsWithForbiddenCapital(subject: string): boolean {
  // Allow acronyms/proper tokens like HTTP, API, README, OAuth, macOS, iOS, GitHub
  const firstWord = subject.split(/\s+/u)[0] ?? ''
  if (!/^[A-Z]/.test(firstWord)) return false
  if (/^[A-Z0-9_-]{2,}$/.test(firstWord)) return false
  if (/^[A-Z][a-z]+[A-Z]/.test(firstWord)) return false
  return /^[A-Z][a-z]+$/.test(firstWord)
}

export function verifyCommitMessage(raw: string, options: VerifyCommitOptions = {}): VerifyCommitResult {
  const maxSubjectLength = options.maxSubjectLength ?? DEFAULT_MAX_SUBJECT_LENGTH
  const cleaned = stripGitComments(raw)
  const errors: string[] = []
  const warnings: string[] = []

  if (cleaned.trim().length === 0) {
    return { ok: false, bypassed: false, errors: ['commit message must not be empty'], warnings }
  }

  const lines = cleaned.split('\n')
  const header = lines[0] ?? ''

  if (BYPASS_PREFIXES.some((re) => re.test(header))) {
    return { ok: true, bypassed: true, errors, warnings }
  }

  const match = HEADER_RE.exec(header)
  if (!match) {
    errors.push(
      `invalid header ${JSON.stringify(header)} — expected \`<type>(<scope>)<!>: <subject>\` `
      + `(types: ${ALLOWED_TYPES.join(', ')})`,
    )
    return { ok: false, bypassed: false, errors, warnings }
  }

  const [, , scope, , subject] = match
  const trimmedSubject = subject.trim()

  if (trimmedSubject.length === 0) {
    errors.push('subject must not be empty')
  }
  if (subject !== trimmedSubject) {
    errors.push('subject must not have leading or trailing whitespace')
  }
  if (scope === 'all' || scope === 'misc') {
    errors.push(`avoid generic scope \`(${scope})\`; omit scope for cross-cutting changes`)
  }
  if (trimmedSubject.length > maxSubjectLength) {
    errors.push(`subject length (${trimmedSubject.length}) exceeds limit (${maxSubjectLength})`)
  } else if (trimmedSubject.length > 50) {
    warnings.push(`subject length (${trimmedSubject.length}) is over the recommended 50 characters`)
  }
  if (/[.。]$/u.test(trimmedSubject)) {
    errors.push('subject must not end with a period (`.` or `。`)')
  }
  if (startsWithForbiddenCapital(trimmedSubject)) {
    errors.push(`English subject should start with a lowercase letter (got ${JSON.stringify(trimmedSubject.split(/\s+/u)[0])})`)
  }
  if (VAGUE_SUBJECTS.has(trimmedSubject.toLowerCase())) {
    errors.push(`subject ${JSON.stringify(trimmedSubject)} is too vague; describe the concrete change`)
  }

  // Body/footer formatting checks
  if (lines.length > 1 && lines[1] !== '') {
    errors.push('line 2 must be blank between header and body/footer')
  }

  for (let i = 1; i < lines.length; i += 1) {
    const line = lines[i]
    // Conventional Commits v1.0.0 rules 12, 15, 16: BREAKING CHANGE / BREAKING-CHANGE
    // MUST be uppercase and followed by `: ` plus a non-empty description.
    if (/^breaking[ -]change\s*:/iu.test(line)) {
      if (!/^BREAKING[ -]CHANGE:/u.test(line)) {
        errors.push(`line ${i + 1}: breaking change footer token must be uppercase (\`BREAKING CHANGE:\` or \`BREAKING-CHANGE:\`)`)
      } else if (!/^BREAKING[ -]CHANGE: \S/u.test(line)) {
        errors.push(`line ${i + 1}: \`BREAKING CHANGE:\` must be followed by a single space and non-empty description`)
      }
    }
  }

  return { ok: errors.length === 0, bypassed: false, errors, warnings }
}

function parseCli(args: string[]): { content: string; maxSubjectLength: number } {
  let filePath: string | undefined
  let message: string | undefined
  let maxSubjectLength = DEFAULT_MAX_SUBJECT_LENGTH

  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i]
    if (arg === '--file' || arg === '-f') {
      const next = args[i + 1]
      if (!next) throw new Error(`${arg} requires a file path`)
      filePath = next
      i += 1
    } else if (arg === '--message' || arg === '-m') {
      const next = args[i + 1]
      if (next === undefined) throw new Error(`${arg} requires a commit message`)
      message = next
      i += 1
    } else if (arg === '--max-subject-length') {
      const next = Number(args[i + 1])
      if (!Number.isSafeInteger(next) || next < 10) {
        throw new Error('--max-subject-length requires an integer >= 10')
      }
      maxSubjectLength = next
      i += 1
    } else if (!arg.startsWith('-') && filePath === undefined && message === undefined) {
      // Positional path supports direct Git `commit-msg` hook invocation (`$1`).
      filePath = arg
    } else {
      throw new Error(`unknown argument: ${arg}`)
    }
  }

  if (message !== undefined && filePath !== undefined) {
    throw new Error('cannot combine --message with a file path')
  }

  let content: string
  if (message !== undefined) {
    content = message
  } else if (filePath !== undefined) {
    content = readFileSync(resolve(process.cwd(), filePath), 'utf8')
  } else {
    content = readFileSync(0, 'utf8')
  }

  return { content, maxSubjectLength }
}

const entryPath = process.argv[1]
if (entryPath !== undefined && resolve(entryPath) === resolve(fileURLToPath(import.meta.url))) {
  try {
    const { content, maxSubjectLength } = parseCli(process.argv.slice(2))
    const result = verifyCommitMessage(content, { maxSubjectLength })
    for (const w of result.warnings) console.warn(`warning: ${w}`)
    if (!result.ok) {
      console.error('verify-commit-msg: invalid commit message:')
      for (const e of result.errors) console.error(`  - ${e}`)
      process.exitCode = 1
    } else if (result.bypassed) {
      console.log('ok: commit message bypassed (Merge/Revert/fixup)')
    } else {
      console.log('ok: commit message verified')
    }
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error)
    console.error(`verify-commit-msg: ${msg}`)
    process.exitCode = 1
  }
}
