# Codex Chat Preview

用于在 VS Code 中预览 Codex JSONL 会话记录的只读扩展。

## 使用

1. 在此目录执行 `npm install`。
2. 执行 `npm run compile`。
3. 在 VS Code 中打开此目录并按 `F5` 启动 Extension Development Host。
4. 对任意 `.jsonl` 文件点击右键 → `Codex: Open Chat Preview`，或从命令面板执行同名命令。

扩展会识别 `session_meta`、消息、推理、工具调用/输出、运行事件和未知/错误行。源文件不会被修改。

## 独立 Web 预览

无需启动 VS Code，也可以将 JSONL 渲染为本地网页：

```bash
npm run render-web -- /absolute/path/to/session.jsonl
# 或
make render FILE=/absolute/path/to/session.jsonl
```

默认访问 `http://127.0.0.1:4173`，可用 `--port` 或 `PORT` 调整端口。该页面复用插件中的解析器和 Webview 渲染代码，按 `Ctrl+C` 停止服务。
