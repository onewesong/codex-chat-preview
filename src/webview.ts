import { basename } from "node:path";
import * as vscode from "vscode";
import type { ChatDocument } from "./model";

function nonce(): string { return Math.random().toString(36).slice(2) + Date.now().toString(36); }

export function getWebviewHtml(webview: vscode.Webview, extensionUri: vscode.Uri, document: ChatDocument): string {
  const token = nonce();
  const cssPath = vscode.Uri.joinPath(extensionUri, "media", "preview.css");
  const jsPath = vscode.Uri.joinPath(extensionUri, "dist", "webview.js");
  const css = webview.asWebviewUri(cssPath).toString();
  const script = webview.asWebviewUri(jsPath).toString();
  const payload = JSON.stringify(document).replace(/</g, "\\u003c");
  return `<!doctype html><html lang="zh-CN"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src ${webview.cspSource}; script-src 'nonce-${token}';"><link rel="stylesheet" href="${css}"><title>Codex Chat Preview</title></head><body><div id="app"></div><script nonce="${token}">window.__CODEX_DOCUMENT__=${payload};</script><script nonce="${token}" src="${script}"></script></body></html>`;
}

export function panelTitle(filePath: string): string { return `Codex Preview: ${basename(filePath)}`; }
