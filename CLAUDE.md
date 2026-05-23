# CLAUDE.md — 精简版

- 项目目录：`c:\Users\91411\Desktop\Claude code尝试`
- 使用 DeepSeek API 代理
- 用户偏好中文交互
- .claudeignore 已配置，排除不必要的文件扫描
- **任务切换规则**：当用户说"切换任务""新话题""换一个""开新话题"等意图时，必须先将当前会话摘要写入 SESSION.md 和 CHATLOG.md，再提示用户开新窗口

## 项目文档指引

### 标准文档（docs/）
- `docs/requirements.md` — 项目需求文档（功能、玩法、胜负条件）
- `docs/tech-spec.md` — 技术规范（技术选型、项目结构、兼容性）
- `docs/design-spec.md` — 设计规范（色彩、字体、UI、动画）
- `docs/development-plan.md` — 开发执行步骤（阶段划分、待办清单）

### 开发日志（devlog/）
- 每天自动创建 `devlog/YYYY-MM-DD.md`
- 记录当日完成事项和待办事项
- 每个阶段完成后更新 development-plan.md 中的勾选状态

### 工作原则
- 严格按阶段推进，一个阶段完成并确认后再进入下一阶段
- 不一口气写大段代码，分步实现、分步验证
- 每次改动前先说明要改什么、为什么
- 用户是编程小白，解释用通俗语言，避免术语堆砌
