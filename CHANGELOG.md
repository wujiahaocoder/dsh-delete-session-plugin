# Changelog

本项目采用 [Keep a Changelog](https://keepachangelog.com/zh-CN/1.1.0/) 格式，并使用 [Semantic Versioning](https://semver.org/lang/zh-CN/) 版本号。

## [0.1.0] - 2026-08-15

### 新增

- 在侧边栏每个会话的「三个点」菜单中新增 **删除会话** 菜单项（红色危险项，带垃圾桶图标）。
- 删除前弹出确认对话框，确认后永久删除会话：
  - 从工作区记账中摘除该会话；
  - 删除磁盘上的会话日志文件（`session.jsonl.zstd`）；
  - 归档隐藏，使列表立即不再显示它。
- 完整打通数据链路（针对 DeepSeek Harness `0.1.0-rc.6`）：
  - `dsh-workspace`：`WorkspaceRegistry.deleteSession()` 与 `deletePersistedArtifact()`
  - `dsh-host-apiproxy`：`workspace.deleteSession` API 路由（请求/响应 schema + 处理器）
  - `dsh-client-connection`：`workspace.deleteSession` RPC
  - `dsh-client-runtime`：`WorkspaceManager` / `WorkspaceRuntime` 新增 `deleteSession`
  - `dsh-client-ui-workspace`：菜单项、确认弹窗、`onDelete` 接线、中英文案
- 提供 `install.js` 安装器：自动定位 `@deepseek-ai` 安装、备份、打补丁、`--check` 校验、`--revert` 回退。

[0.1.0]: https://github.com/wujiahaocoder/dsh-delete-session-plugin/releases/tag/v0.1.0
