# GitHub 仓库速览（Repo Peek）

在 GitHub 页面上，把鼠标悬停在任意仓库链接上约 0.4 秒，就会弹出速览卡片，不用点进去就能看清这个仓库值不值得打开。

![效果截图占位](docs/screenshot.png)
<!-- 截图说明：发布前把悬停卡片的实际截图保存为 docs/screenshot.png 后，上面的图片即可显示。 -->

## 功能

- 悬停 `github.com/owner/repo` 链接弹出卡片：仓库全名、简介、主要语言、Star 数、Fork 数、开放 Issue 数、最近更新时间、许可证
- 数据来自 GitHub 公开 API，无需登录、无需 token
- 内存 + 本地缓存 1 小时，重复悬停秒开，也不浪费 API 额度
- API 限流（未登录每小时 60 次）时友好提示恢复时间
- 自动适配 GitHub 深色 / 浅色主题，卡片不超出视口，移开鼠标自动消失，按 `Esc` 也可关闭
- 自动排除非仓库链接（设置、通知、话题、用户主页等）

## 安装

### 从 Release 安装（推荐）

1. 到 [Releases](https://github.com/kill2024kkiio-hub/github-repo-peek/releases) 下载最新 zip 并解压
2. 打开 Chrome / Edge / Brave 的扩展管理页（`chrome://extensions`）
3. 开启「开发者模式」，点「加载已解压的扩展程序」，选择解压后的文件夹
4. 打开任意 GitHub 页面，悬停仓库链接试试

### 从源码加载

克隆本仓库后，按上面第 2–4 步加载仓库根目录即可。纯 JavaScript，无构建步骤。

## 本地演示

仓库里的 `demo.html` 是一个模拟页面：用浏览器直接打开它，把鼠标悬停在示例仓库链接上即可预览卡片（会真实请求 GitHub API）。

## 隐私

- 只在你悬停仓库链接时，向 `api.github.com` 请求该仓库的公开信息
- 不收集、不上传任何个人数据；缓存只存在你浏览器本地（`chrome.storage`），1 小时后自动过期
- 不需要 GitHub 账号和 token

## 配套推荐

- [github-zh-cn](https://github.com/kill2024kkiio-hub/github-zh-cn)：GitHub 界面中文化扩展，和本扩展一起用，逛 GitHub 更顺手
- [清璃校园](https://github.com/kill2024kkiio-hub/qingli-campus)：液态玻璃大学课程表

## 许可证

[MIT](LICENSE) © kill2024kkiio-hub
