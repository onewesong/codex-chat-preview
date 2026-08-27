import * as vscode from "vscode";
import { parseJsonl } from "./parser";
import { getWebviewHtml, panelTitle } from "./webview";

let panel: vscode.WebviewPanel | undefined;

async function openPreview(context: vscode.ExtensionContext, resource?: vscode.Uri): Promise<void> {
  const uri = resource ?? vscode.window.activeTextEditor?.document.uri;
  if (!uri || uri.fsPath.toLowerCase().endsWith(".jsonl") === false) {
    void vscode.window.showInformationMessage("请选择一个 .jsonl 聊天记录文件。");
    return;
  }
  let text: string;
  try { text = Buffer.from(await vscode.workspace.fs.readFile(uri)).toString("utf8"); }
  catch (error) {
    void vscode.window.showErrorMessage(`无法读取聊天记录：${error instanceof Error ? error.message : String(error)}`);
    return;
  }
  const document = parseJsonl(text, uri.path.split("/").pop() ?? "session.jsonl");
  if (!panel) {
    panel = vscode.window.createWebviewPanel("codexChatPreview", panelTitle(uri.fsPath), vscode.ViewColumn.Beside, { enableScripts: true, localResourceRoots: [vscode.Uri.joinPath(context.extensionUri, "media"), vscode.Uri.joinPath(context.extensionUri, "dist")] });
    panel.onDidDispose(() => { panel = undefined; });
    panel.webview.onDidReceiveMessage(async (message: { type?: string; href?: string }) => {
      if (message.type === "openExternal" && message.href) {
        try { await vscode.env.openExternal(vscode.Uri.parse(message.href)); } catch { /* ignore malformed links */ }
      }
    });
  } else panel.reveal(vscode.ViewColumn.Beside);
  panel.title = panelTitle(uri.fsPath);
  panel.webview.html = getWebviewHtml(panel.webview, context.extensionUri, document);
}

export function activate(context: vscode.ExtensionContext): void {
  context.subscriptions.push(vscode.commands.registerCommand("codexChatPreview.open", (resource?: vscode.Uri) => openPreview(context, resource)));
}

export function deactivate(): void { panel?.dispose(); panel = undefined; }
