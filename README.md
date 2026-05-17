# TabSaver - Chrome 标签页管理插件

> 一键收录所有标签页，释放内存，随时恢复。

## 痛点

长期打开大量 Chrome 标签页导致内存占用飙升（Chrome 单进程可达 1GB+），但这些标签页短期内还需要用到，不能直接关闭。

## 解决方案

TabSaver 让你一键保存当前所有标签页，关闭它们释放内存，需要时随时从收录列表中恢复。

## 功能特性

- **一键收录并关闭** — 保存当前窗口所有标签页（标题、URL、favicon），然后关闭释放内存
- **Tab 分组管理** — 每次收录作为一个会话，通过 Tab 标签栏快速切换不同收录记录
- **快速恢复** — 点击单个标签页直接打开，或"恢复全部"一键恢复整个会话
- **数据持久化** — 自动备份 + 手动导出/导入，卸载重装后数据可恢复
- **不干扰浏览** — 不覆盖 Chrome 默认新标签页，仅通过插件入口查看收录内容
- **深色模式** — 自动跟随系统主题

## 截图

### Popup 弹窗
![Popup 弹窗](screenshots/popup.png)

### 收录列表页
![收录列表页](screenshots/newtab-page.png)

## 安装方法

### 开发者模式安装

1. 下载或 clone 本仓库
2. 打开 Chrome，访问 `chrome://extensions`
3. 右上角开启「开发者模式」
4. 点击「加载已解压的扩展程序」
5. 选择本项目目录

## 使用方法

1. **收录标签页** — 点击工具栏中的 TabSaver 图标，点击"一键收录并关闭"
2. **查看收录** — 点击图标后选择"查看已收录"，浏览所有历史收录
3. **恢复标签页** — 在收录列表中点击单个链接打开，或点击"恢复全部"打开整个会话
4. **备份数据** — 点击"导出备份"下载 JSON 文件；重装后点击"导入备份"恢复

## 技术栈

- Chrome Extension Manifest V3
- 原生 HTML/CSS/JavaScript（零依赖）
- Chrome APIs: `chrome.tabs`、`chrome.storage`、`chrome.downloads`

## 项目结构

```
├── manifest.json        # 插件配置（Manifest V3）
├── background.js        # Service Worker（核心逻辑）
├── popup.html/js/css    # 弹窗界面
├── newtab.html/js/css   # 收录列表页
├── icons/               # 插件图标
├── screenshots/         # 截图
└── scripts/             # 工具脚本
```

## 权限说明

| 权限 | 用途 |
|------|------|
| `tabs` | 获取和管理标签页信息 |
| `storage` | 本地持久化存储收录数据 |
| `downloads` | 自动备份数据文件到下载目录 |

## License

MIT
