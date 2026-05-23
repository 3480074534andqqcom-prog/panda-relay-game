# 技术规范

## 技术选型
- **纯前端**：HTML + CSS + JavaScript（无需框架）
- **渲染方式**：Canvas 2D（主游戏） + DOM（菜单/UI 覆盖层）
- **目标平台**：微信内置浏览器（WebView），iOS Safari / Android Chrome
- **屏幕适配**：移动端竖屏，宽度 375-414px 为主

## 项目结构
```
/
├── index.html           # 入口页（主菜单）
├── game.html            # 游戏页
├── easter-egg.html      # 彩蛋页（视频）
├── css/
│   └── style.css        # 全局样式
├── js/
│   ├── game.js          # 游戏核心逻辑
│   ├── menu.js          # 菜单逻辑
│   └── utils.js         # 工具函数
├── assets/
│   ├── images/          # 图片资源
│   └── audio/           # 音频资源
├── docs/                # 项目文档
└── devlog/              # 开发日志
```

## 兼容要求
- 微信 JSSDK 不强制依赖（纯 Web 即可运行）
- 不使用 ES Module（用 `<script>` 直接加载，兼容性更好）
- 不使用构建工具，文件直接可在浏览器打开

## 性能要求
- 游戏帧率 ≥ 30fps
- 首屏加载 < 3s
- 图片资源需压缩，单张 < 100KB

## 文件命名
- 小写 + 连字符：`panda-run.png`、`fail-sound.mp3`
