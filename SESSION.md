# Session Context

**Last updated:** 2026-05-23 14:45

## 当前状态
无进行中的开发任务。会话持久化系统已完善，可随时切换话题。

## 已完成的设置
- 状态栏：模型名称 + 上下文百分比 + 具体数值
- .claudeignore：排除 node_modules, dist, .git, *.log, .env, coverage 等
- CLAUDE.md：精简引导 + 任务切换规则
- 用户记忆：language_preference.md

## 用户偏好（重要）
- **语言**：所有界面文字、选项、提问必须用中文
- **关键信息不遗漏**：宁可稍详细，不可丢关键内容
- **任务切换**：说"切换任务""新话题"→ 自动保存摘要 → 开新窗口

## 任务切换机制（最终版）
- CLAUDE.md 中已写入规则：用户说切换关键词时，自动保存 SESSION.md + CHATLOG.md
- 开新窗口 = 上下文清零，只加载少量摘要文件（约 250 token）
- 旧对话不占用新会话的 token
