(() => {
  const vscode = acquireVsCodeApi();
  const doc = window.__CODEX_DOCUMENT__;
  const app = document.getElementById("app");
  const escape = (value) => String(value ?? "").replace(/[&<>\"]/g, (c) => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
  const markdown = (text) => {
    const escaped = escape(text).replace(/^### (.*)$/gm, "<h3>$1</h3>").replace(/^## (.*)$/gm, "<h2>$1</h2>").replace(/^# (.*)$/gm, "<h1>$1</h1>").replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>").replace(/`([^`]+)`/g, "<code>$1</code>");
    return escaped.split(/\n{2,}/).map((part) => part.startsWith("<h") ? part : `<p>${part.replace(/\n/g, "<br>")}</p>`).join("");
  };
  const json = (value) => escape(typeof value === "string" ? value : JSON.stringify(value ?? null, null, 2));
  const timestamp = (value) => value ? new Date(value).toLocaleString() : "";
  const blockHtml = (block) => {
    if (block.kind === "message") return `<article class="card role-${block.role}"><div class="card-header"><span class="role">${escape(block.role)}</span><time>${escape(timestamp(block.timestamp))}</time></div><div class="content">${markdown(block.markdown)}</div></article>`;
    if (block.kind === "reasoning") return `<article class="card reasoning"><div class="card-header"><span class="role">Reasoning</span><time>${escape(timestamp(block.timestamp))}</time></div><details><summary>展开推理内容</summary><div class="content">${markdown(block.markdown || json(block.summary))}</div></details></article>`;
    if (block.kind === "tool") return `<article class="card tool"><div class="card-header"><span class="role">Tool${block.name ? ` · ${escape(block.name)}` : ""}</span><time>${escape(timestamp(block.timestamp))}</time></div><details><summary>展开工具调用${block.status ? `（${escape(block.status)}）` : ""}</summary><div class="content"><h4>Arguments</h4><pre>${json(block.arguments)}</pre>${block.output !== undefined ? `<h4>Output</h4><pre>${json(block.output)}</pre>` : ""}</div></details></article>`;
    if (block.kind === "event") return `<article class="card event"><div class="card-header"><span class="role">Event · ${escape(block.eventType)}</span><time>${escape(timestamp(block.timestamp))}</time></div><details><summary>展开事件数据</summary><div class="content"><pre>${json(block.data)}</pre></div></details></article>`;
    return `<article class="card error"><div class="card-header"><span class="role">${block.kind === "parse-error" ? "Parse error" : "Unknown event"}</span><span>line ${block.line}</span></div>${block.error ? `<p>${escape(block.error)}</p>` : ""}<details><summary>展开原始内容</summary><pre>${escape(block.raw)}</pre></details></article>`;
  };
  app.innerHTML = `<header class="toolbar"><h1>${escape(doc.metadata.fileName)}</h1><div class="meta">${doc.metadata.sessionId ? `<span>session: ${escape(doc.metadata.sessionId)}</span>` : ""}${doc.metadata.modelProvider ? `<span>model: ${escape(doc.metadata.modelProvider)}</span>` : ""}${doc.metadata.cwd ? `<span>cwd: ${escape(doc.metadata.cwd)}</span>` : ""}${doc.metadata.cliVersion ? `<span>CLI: ${escape(doc.metadata.cliVersion)}</span>` : ""}<span>${doc.lineCount} lines · ${doc.blocks.length} blocks${doc.errors ? ` · ${doc.errors} errors` : ""}</span></div><div class="actions"><button id="expand">全部展开</button><button id="collapse">全部折叠</button></div></header><main class="timeline">${doc.blocks.length ? doc.blocks.map(blockHtml).join("") : `<p class="empty">此 JSONL 文件没有可显示的事件。</p>`}</main>`;
  document.getElementById("expand")?.addEventListener("click", () => document.querySelectorAll("details").forEach((el) => { el.open = true; }));
  document.getElementById("collapse")?.addEventListener("click", () => document.querySelectorAll("details").forEach((el) => { el.open = false; }));
  app.addEventListener("click", (event) => { const link = event.target.closest("a[href]"); if (link && /^https?:/i.test(link.href)) { event.preventDefault(); vscode.postMessage({ type: "openExternal", href: link.href }); } });
})();
