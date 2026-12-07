import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const scriptPath = join(repoRoot, 'skills/git-commit-convention/scripts/verify-commit-msg.ts');
const skillPath = join(repoRoot, 'skills/git-commit-convention/SKILL.md');
const nodeBin = process.execPath;

function runMsg(message, extraArgs = []) {
  return execFileSync(nodeBin, [scriptPath, '--message', message, ...extraArgs], {
    cwd: repoRoot,
    encoding: 'utf8',
    stdio: ['pipe', 'pipe', 'pipe'],
  });
}

function runFile(content) {
  const dir = mkdtempSync(join(tmpdir(), 'commit-msg-test-'));
  const file = join(dir, 'COMMIT_EDITMSG');
  writeFileSync(file, content, 'utf8');
  try {
    return execFileSync(nodeBin, [scriptPath, file], {
      cwd: repoRoot,
      encoding: 'utf8',
      stdio: ['pipe', 'pipe', 'pipe'],
    });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test('SKILL.md has valid frontmatter and no UTF-8 BOM', () => {
  assert.ok(existsSync(skillPath));
  const rawBytes = readFileSync(skillPath);
  assert.equal(rawBytes[0] === 0xef && rawBytes[1] === 0xbb && rawBytes[2] === 0xbf, false);
  const text = rawBytes.toString('utf8');
  const fm = /^---\r?\n([\s\S]*?)\r?\n---/u.exec(text);
  assert.ok(fm, 'missing YAML frontmatter');
  assert.match(fm[1], /^name:\s*git-commit-convention$/m);
  assert.match(fm[1], /^description:\s*.+$/m);
});

test('accepts valid Chinese and English Conventional Commits with body and breaking footer', () => {
  assert.match(runMsg('feat(auth): 支持刷新令牌轮换'), /ok: commit message verified/);
  assert.match(runMsg('fix(http): handle HTTP 429 retry-after header'), /ok: commit message verified/);
  assert.match(runMsg('docs: API 鉴权步骤补充校验说明'), /ok: commit message verified/);
  assert.match(runMsg('refactor!: 移除 Node 18 兼容分支'), /ok: commit message verified/);
  assert.match(runMsg('feat: 切换新配置格式\n\nBREAKING-CHANGE: 移除旧版 flat config'), /ok: commit message verified/);

  const multiLine = [
    'feat(api)!: 迁移认证接口到 v2',
    '',
    '旧接口无法区分刷新失败与权限拒绝，新接口统一返回结构化错误码。',
    '',
    'BREAKING CHANGE: 移除 /api/auth，调用方改为 /api/v2/auth',
    '# Please enter the commit message for your changes.',
    '# Lines starting with # will be ignored.',
  ].join('\n');
  assert.match(runFile(multiLine), /ok: commit message verified/);
});

test('bypasses Git-generated merge, revert, and fixup commits', () => {
  assert.match(runMsg("Merge branch 'main' into feat/login"), /bypassed/);
  assert.match(runMsg('Revert "feat(auth): add login"'), /bypassed/);
  assert.match(runMsg('fixup! feat(auth): add login'), /bypassed/);
});

test('rejects invalid headers, trailing periods, vague subjects, and missing blank line', () => {
  assert.throws(
    () => runMsg('added login page'),
    (err) => err.status === 1 && /invalid header/.test(String(err.stderr)),
  );
  assert.throws(
    () => runMsg('fix(auth): 修复登录超时。'),
    (err) => err.status === 1 && /must not end with a period/.test(String(err.stderr)),
  );
  assert.throws(
    () => runMsg('fix: 修复了一些问题'),
    (err) => err.status === 1 && /too vague/.test(String(err.stderr)),
  );
  assert.throws(
    () => runMsg('chore(all): update files'),
    (err) => {
      const stderr = String(err.stderr);
      return err.status === 1 && /generic scope/.test(stderr) && /too vague/.test(stderr);
    },
  );
  assert.throws(
    () => runMsg('feat: Add oauth support'),
    (err) => err.status === 1 && /lowercase letter/.test(String(err.stderr)),
  );
  assert.throws(
    () => runMsg('feat(ui): 新增导出按钮\n这里漏了空行'),
    (err) => err.status === 1 && /line 2 must be blank/.test(String(err.stderr)),
  );
  assert.throws(
    () => runMsg('feat(api)!: 变更响应结构\n\nBREAKING CHANGE:   '),
    (err) => err.status === 1 && /single space and non-empty description/.test(String(err.stderr)),
  );
  assert.throws(
    () => runMsg('feat(api): 变更响应结构\n\nbreaking change: 改为小写'),
    (err) => err.status === 1 && /must be uppercase/.test(String(err.stderr)),
  );
  assert.throws(
    () => runMsg('feat(api): 变更响应结构\n\nBREAKING CHANGE:缺少冒号后空格'),
    (err) => err.status === 1 && /single space and non-empty description/.test(String(err.stderr)),
  );
});
