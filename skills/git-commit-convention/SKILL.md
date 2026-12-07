---
name: git-commit-convention
description: Use when drafting a Git commit message or when the user explicitly asks to commit. Inspects recent history and staged diff first, enforces atomic staging and secret safety, writes clear Conventional Commits (or matches repository conventions), and includes a zero-dependency commit-msg validator script.
license: MIT
---

# Git 提交规范

写给半年后翻 `git log` 的人（和未来的 AI）看，而不是给当下的自己交差。基于 [约定式提交 1.0.0](https://www.conventionalcommits.org/zh-hans/v1.0.0/)（Conventional Commits）与 Angular 推荐类型，叠加 AI 提交防坑纪律。**仓库已有约定优先于本规范，未经明确授权不自动执行提交。**

## 一、动手前先做 3 步检查（别凭记忆编）

1. **看仓库既有习惯**：运行 `git log -n 10 --oneline`。确认这个仓库是用中文还是英文、用不用 Conventional Commits、有没有固定 scope 习惯——有就跟着来。
2. **只看真正要提交的 diff**：运行 `git status --short` 和 `git diff --cached`（尚未暂存则看 `git diff`）。
   - **安全检查**：确认暂存区没有 `.env`、密钥、Token、调试日志或误加的临时产物；发现立即移出暂存区。
   - **绝不凭聊天记忆写提交说明**：提交信息必须 100% 对应实际暂存的改动。
3. **判断要不要拆提交**：把互不相关的改动拆开——比如「顺手格式化」和「修 bug」、「重构目录」和「加新功能」分成两个原子提交，别用一个 `chore: 更新代码` 全部打包。

---

## 二、约定式提交格式（v1.0.0）

```text
<type>(<scope>)<!>: <subject>

<body>

<footer>
```

与语义化版本（SemVer）的对应关系：`fix` → `PATCH`，`feat` → `MINOR`，带 `!` 或 `BREAKING CHANGE`（任意类型均可）→ `MAJOR`；其余类型默认来自 `@commitlint/config-conventional`（Angular 约定），不影响版本号，团队也可按需增减。

### 1. Type（必填）

| Type | 什么时候用 |
| --- | --- |
| `feat` | 新增用户或调用方可见的功能（对应 SemVer `MINOR`） |
| `fix` | 修复缺陷（对应 SemVer `PATCH`） |
| `refactor` | 重构代码（不加新功能、也不修 bug） |
| `perf` | 性能优化 |
| `docs` | 只改文档、注释或说明 |
| `test` | 新增或修改测试 |
| `style` | 纯排版/缩进/分号等不影响运行的格式调整 |
| `build` | 构建配置、打包脚本或依赖变更 |
| `ci` | CI/CD 工作流配置变更 |
| `chore` | 其余杂项维护（脚手架、工具配置等） |
| `revert` | 回退之前的提交（建议用脚注 `Refs: <sha>` 标明被还原的提交） |

### 2. Scope（可选）与破坏性变更（`!` / `BREAKING CHANGE:`）

- `scope` 用简短名词标明受影响模块（如 `auth`、`cli`、`parser`），放在圆括号内；改动横跨多个模块时直接省略 scope，别硬凑 `(misc)` 或 `(all)`。
- 有**不兼容的破坏性变更**（任意 type 均可，对应 SemVer `MAJOR`）时，按规范有两种等价标法（二选一，也可并用）：
  1. **前缀加 `!`**：把 `!` 紧贴冒号前（如 `feat(api)!: 迁移认证接口到 v2`）。仅用 `!` 时可省略脚注，但 subject 本身要说清破坏性变化；
  2. **脚注写 `BREAKING CHANGE:`**（同义词 `BREAKING-CHANGE:`，**必须全大写**，冒号后紧跟一个空格再写影响与迁移说明）。

### 3. Subject（必填，一眼看懂改了什么）

- 紧跟英文半角冒号和一个空格（`: `），建议 ≤ 50 字符（硬上限 72 字符），**结尾不加句号**（`.` 或 `。`）。
- **英文首字母小写**（专有名词和全大写缩写如 `HTTP`、`API`、`README` 除外）；中英文与仓库历史保持一致。
- **严禁空洞废话**：看到「更新代码 / 修复问题 / 优化逻辑 / misc / wip」立刻重写，说清**改了哪个对象、解决了什么行为**。

### 4. Body 与 Footer（按需填写）

- 头部与正文、正文与脚注之间均**空一行**；正文可分多段。
- Body 只写 **「为什么这样改 + 关键行为变化」**，不要逐行复述 diff，也不要带入聊天/评审过程（不写「根据刚才讨论」「本轮修复了 reviewer 提的意见」）。
- Footer 遵循 `git trailer` 格式：`<token>: <value>` 或 `<token> #<value>`，多词 token 用连字符 `-` 连接（如 `Reviewed-by: Z`、`Refs: #123`、`Closes #123`）；**唯一允许含空格的 token 是全大写的 `BREAKING CHANGE`**。没有 Issue 时不强写。
- `revert` 推荐写法：
  ```text
  revert: 撤销实验性缓存层

  Refs: 676104e, a215868
  ```

---

## 三、反例 vs 正例

| ❌ 别这样写 | 问题在哪 | ✅ 这样写 |
| --- | --- | --- |
| `fix: 修复了一些问题。` | 废话 + 末尾句号 | `fix(archive): 归一 Windows CRLF 换行避免状态行匹配失败` |
| `chore(all): update files` | 伪 scope + 看不出改了什么 | `refactor: 拆分配置加载与校验为独立模块` |
| `feat: Add login feature` | 英文首字母大写 + 泛称 | `feat(auth): support OAuth device code login` |
| `feat(api): 改了返回结构` | 破坏性变更未标 `!` 与迁移说明 | `feat(api)!: 统一错误响应为 code/message 结构` + `BREAKING CHANGE:` |
| `fix: 按刚才聊的把空 catch 改了` | 泄露会话上下文 | `fix(storage): 显式记录临时文件清理失败并缩小 try 范围` |

---

## 四、安全红线与跨平台提交习惯

- **不擅自提交**：仅在用户明确要求提交时执行 `git commit`；**严禁未经当轮明确授权**执行 `git commit --amend`、`git push`、`git push --force` 或使用 `--no-verify` 跳过 hooks。
- **多行提交别在终端拼引号**：PowerShell（`pwsh`）与 bash 对多行字符串转义差异很大，优先用多个 `-m` 参数，或先写入 UTF-8（无 BOM）临时文件再用 `git commit -F <file>`，提交后清理临时文件。
- **尊重钩子结果**：如果 `pre-commit` 或 `commit-msg` hook 报错，先修问题再提交，绝不直接加 `--no-verify` 绕过。

---

## 五、可选机械校验（零依赖，可接 `commit-msg` hook）

本 Skill 附带零外部依赖校验脚本 `scripts/verify-commit-msg.ts`（Node 24+ 可直接用 `node` 运行，Node 20/22 用 `npx tsx`）：

```sh
# 校验单条提交信息
npx tsx .agents/skills/git-commit-convention/scripts/verify-commit-msg.ts --message "feat(auth): 支持刷新令牌轮换"

# 校验提交文件（可直接用作 Git commit-msg hook，接收 $1）
npx tsx .agents/skills/git-commit-convention/scripts/verify-commit-msg.ts .git/COMMIT_EDITMSG
```

接入 `.git/hooks/commit-msg` 或 `lefthook.yml`：

```yaml
commit-msg:
  jobs:
    - name: conventional commit message
      run: npx tsx .agents/skills/git-commit-convention/scripts/verify-commit-msg.ts {1}
```
