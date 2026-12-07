# Git Commit Convention Skill

面向 AI 编程的通用 Git 提交规范 Skill，基于 [约定式提交 1.0.0](https://www.conventionalcommits.org/zh-hans/v1.0.0/)（Conventional Commits）与 Angular 推荐类型：先看仓库历史和真实暂存 diff、守住暂存区安全与原子化拆分、写说人话的提交信息，并附带零依赖 `commit-msg` 校验脚本。

## 解决什么问题

AI 直接做 Git 提交时最常犯五个毛病：
1. 不看 `git log` 盲猜项目提交风格；
2. 凭聊天记忆而不是 `git diff --cached` 写提交说明；
3. 一个 `git add -A` 把 `.env`、临时文件、顺手格式化和新功能糊进同一个提交；
4. 写出 `fix: 修复了一些问题。`、`chore: update files` 这类空话，或在正文里泄露对话过程；
5. 跨平台多行提交拼坏引号，或未经授权私自 `--amend` / `--no-verify`。

本 Skill 把提交前检查、格式规范、正反例对照、安全红线与可选机械校验封装在一起，装进任意项目即可生效。

## 安装

```sh
npx skills add senmoxiu/git-commit-convention-skill --skill git-commit-convention
```

- 默认安装到当前项目（`.agents/skills/` 或 `.claude/skills/`）；需要全局安装时加 `-g`。
- 仅查看列表：`npx skills add senmoxiu/git-commit-convention-skill --list`。

## 可选：`commit-msg` 校验脚本

脚本位于 `skills/git-commit-convention/scripts/verify-commit-msg.ts`，**零外部依赖**（Node 24+ 可直接用 `node` 执行，Node 20/22 用 `npx tsx`）：

```sh
# 校验单条消息
npx tsx .agents/skills/git-commit-convention/scripts/verify-commit-msg.ts --message "feat(auth): 支持刷新令牌轮换"

# 校验提交文件（兼容 Git commit-msg hook 的 $1 参数）
npx tsx .agents/skills/git-commit-convention/scripts/verify-commit-msg.ts .git/COMMIT_EDITMSG
```

校验器会自动跳过 `Merge`、`Revert "..."`、`fixup!`、`squash!`、`amend!` 提交，并剥离 Git `#` 注释行；会拦截非法 type、末尾句号、英文首字母大写（专有名词与全大写缩写除外）、空洞废话 subject、正文缺空行及空的 `BREAKING CHANGE:`。

## 本地验证

```sh
npm test
```

## 许可

[MIT License](LICENSE)
