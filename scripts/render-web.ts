import { execFileSync } from "node:child_process";
import { createServer } from "node:http";
import { readFileSync, existsSync } from "node:fs";
import { resolve, basename } from "node:path";
import { parseJsonl } from "../src/parser";

type Options = { file?: string; port: number; host: string };

function parseArgs(args: string[]): Options {
  const options: Options = { port: 4173, host: "127.0.0.1" };
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    if (arg === "--port") options.port = Number.parseInt(args[++index] || "4173", 10);
    else if (arg === "--host") options.host = args[++index] || options.host;
    else if (!arg.startsWith("-")) options.file = arg;
    else if (arg === "--help" || arg === "-h") {
      console.log("用法: npm run render-web -- <session.jsonl> [--port 4173] [--host 127.0.0.1]");
      process.exit(0);
    } else throw new Error(`未知参数: ${arg}`);
  }
  return options;
}

function html(document: unknown, css: string, script: string): string {
  const serialized = JSON.stringify(document).replace(/</g, "\\u003c");
  const nonce = Math.random().toString(36).slice(2);
  return `<!doctype html><html lang="zh-CN"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'nonce-${nonce}'"><style>${css}</style></head><body><div id="app"></div><script nonce="${nonce}">window.acquireVsCodeApi=()=>({postMessage(){}});window.__CODEX_DOCUMENT__=${serialized};</script><script nonce="${nonce}">${script}</script></body></html>`;
}

const options = parseArgs(process.argv.slice(2));
if (!options.file) throw new Error("请传入 JSONL 文件路径，例如: npm run render-web -- /path/to/session.jsonl");
const file = resolve(options.file);
if (!existsSync(file)) throw new Error(`文件不存在: ${file}`);

if (!existsSync("dist/webview.js")) execFileSync("npm", ["run", "compile"], { stdio: "inherit" });
const document = parseJsonl(readFileSync(file, "utf8"), basename(file));
const page = html(document, readFileSync("media/preview.css", "utf8"), readFileSync("dist/webview.js", "utf8"));

const server = createServer((request, response) => {
  const requestUrl = new URL(request.url || "/", `http://${request.headers.host || `${options.host}:${options.port}`}`);
  if (requestUrl.pathname !== "/") {
    response.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
    response.end("Not found");
    return;
  }
  response.writeHead(200, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" });
  response.end(page);
});

server.on("error", (error) => { console.error(`无法启动预览服务: ${error.message}`); process.exitCode = 1; });
server.listen(options.port, options.host, () => {
  console.log(`Codex Chat Preview Web 已启动: http://${options.host}:${options.port}`);
  console.log(`文件: ${file}`);
  console.log(`事件: ${document.blocks.length} blocks${document.errors ? `，${document.errors} errors` : ""}`);
  console.log("按 Ctrl+C 停止服务。");
});
