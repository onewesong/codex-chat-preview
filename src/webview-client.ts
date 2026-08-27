import MarkdownIt from "markdown-it";
import DOMPurify from "dompurify";

declare global { interface Window { __CODEX_DOCUMENT__: any; } }
declare function acquireVsCodeApi(): { postMessage(message: unknown): void };

const vscode = acquireVsCodeApi();
const doc = window.__CODEX_DOCUMENT__;
const app = document.getElementById("app");
const md = new MarkdownIt({ html: false, linkify: true, breaks: true, typographer: true });

function escape(value: unknown): string {
  return String(value ?? "").replace(/[&<>\"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c] ?? c));
}

function safeMarkdown(value: string): string {
  return DOMPurify.sanitize(md.render(value), {
    USE_PROFILES: { html: true },
    FORBID_TAGS: ["style", "script", "iframe", "object", "embed"],
    FORBID_ATTR: ["style", "onerror", "onclick", "onload"]
  });
}

function json(value: unknown): string {
  if (typeof value === "string") return escape(value);
  try { return escape(JSON.stringify(value ?? null, null, 2)); } catch { return escape(value); }
}

function timestamp(value?: string): string { return value ? new Date(value).toLocaleString() : ""; }

function blockHtml(block: any, index: number): string {
  const id = `block-${index}`;
  if (block.kind === "message") return `<article id="${id}" class="card message-card role-${escape(block.role)}" data-message-toggle="true" tabindex="0" aria-expanded="false"><div class="card-header"><span class="role">${escape(block.role)}</span><time>${escape(timestamp(block.timestamp))}</time></div><div class="content">${safeMarkdown(block.markdown)}</div><span class="message-hint">点击展开</span></article>`;
  if (block.kind === "reasoning") return `<article id="${id}" class="card reasoning"><div class="card-header"><span class="role">Reasoning</span><time>${escape(timestamp(block.timestamp))}</time></div><details><summary>展开推理内容</summary><div class="content">${safeMarkdown(block.markdown || "") || `<pre>${json(block.summary)}</pre>`}</div></details></article>`;
  if (block.kind === "tool") return `<article id="${id}" class="card tool"><div class="card-header"><span class="role">Tool${block.name ? ` · ${escape(block.name)}` : ""}</span><time>${escape(timestamp(block.timestamp))}</time></div><details><summary>展开工具调用${block.status ? `（${escape(block.status)}）` : ""}</summary><div class="content"><h4>Arguments</h4><pre>${json(block.arguments)}</pre>${block.output !== undefined ? `<h4>Output</h4><pre>${json(block.output)}</pre>` : ""}</div></details></article>`;
  if (block.kind === "event") return `<article id="${id}" class="card event"><div class="card-header"><span class="role">Event · ${escape(block.eventType)}</span><time>${escape(timestamp(block.timestamp))}</time></div><details><summary>展开事件数据</summary><div class="content"><pre>${json(block.data)}</pre></div></details></article>`;
  return `<article id="${id}" class="card error"><div class="card-header"><span class="role">${block.kind === "parse-error" ? "Parse error" : "Unknown event"}</span><span>line ${escape(block.line)}</span></div>${block.error ? `<p>${escape(block.error)}</p>` : ""}<details><summary>展开原始内容</summary><pre>${escape(block.raw)}</pre></details></article>`;
}

function nodeKind(block: any): string { return block.kind === "message" ? block.role : block.kind; }

function numericTimestamp(value: unknown): number | undefined {
  if (typeof value !== "string") return undefined;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function timelinePositions(blocks: any[]): { positions: number[]; start?: number; end?: number } {
  const times = blocks.map((block) => numericTimestamp(block.timestamp));
  const known = times.filter((value): value is number => value !== undefined);
  const start = known.length ? Math.min(...known) : undefined;
  const end = known.length ? Math.max(...known) : undefined;
  const duration = start !== undefined && end !== undefined ? Math.max(end - start, 1) : undefined;
  const positions = times.map((time, index) => {
    if (time !== undefined && start !== undefined && duration !== undefined) return Math.max(0, Math.min(100, ((time - start) / duration) * 100));
    return blocks.length <= 1 ? 0 : (index / (blocks.length - 1)) * 100;
  });
  return { positions, start, end };
}

function shortTime(value?: number): string {
  return value === undefined ? "" : new Date(value).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

function durationText(start?: number, end?: number): string {
  if (start === undefined || end === undefined) return "按事件顺序";
  const seconds = Math.max(0, Math.round((end - start) / 1000));
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ${seconds % 60}s`;
  return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
}

function timelineNodeHtml(block: any, index: number, position: number): string {
  const label = block.kind === "message" ? block.role : block.kind === "event" ? `event: ${block.eventType}` : block.kind;
  return `<button type="button" class="timeline-node ${escape(nodeKind(block))}" style="left:${position.toFixed(3)}%" data-timeline-target="block-${index}" aria-label="跳转到 ${escape(label)}，第 ${index + 1} 个事件" title="${escape(label)} · ${escape(timestamp(block.timestamp))}"></button>`;
}

if (app) {
  const healthLabel = doc.errors ? `${doc.errors} errors` : "Ready";
  const timeline = timelinePositions(doc.blocks);
  const timelineMarkup = doc.blocks.map((block: any, index: number) => timelineNodeHtml(block, index, timeline.positions[index])).join("");
  const startLabel = shortTime(timeline.start) || "Origin";
  const endLabel = shortTime(timeline.end) || "End";
  app.innerHTML = `<header class="topbar"><div class="brand-block"><div class="brand-mark" aria-hidden="true">✦</div><div><p class="eyebrow">CODEX CHAT PREVIEW</p><h1>Session timeline</h1><p class="subtle">Readonly event stream for Codex JSONL sessions</p></div></div><div class="topbar-side"><nav class="nav-links" aria-label="Preview sections"><a class="nav-link active" href="#timeline-map">Timeline</a><a class="nav-link" href="#session">Session info</a></nav><span class="status-pill ${doc.errors ? "has-errors" : "ready"}"><span class="status-dot" aria-hidden="true"></span>${healthLabel} · ${doc.blocks.length} blocks</span></div></header><section id="session" class="toolbar session-bar"><div class="session-heading"><span class="eyebrow">SESSION FILE</span><strong>${escape(doc.metadata.fileName)}</strong></div><div class="meta">${doc.metadata.sessionId ? `<span>session: ${escape(doc.metadata.sessionId)}</span>` : ""}${doc.metadata.modelProvider ? `<span>model: ${escape(doc.metadata.modelProvider)}</span>` : ""}${doc.metadata.cwd ? `<span>cwd: ${escape(doc.metadata.cwd)}</span>` : ""}${doc.metadata.cliVersion ? `<span>CLI: ${escape(doc.metadata.cliVersion)}</span>` : ""}<span>${doc.lineCount} lines</span></div><div class="actions"><button id="expand">全部展开</button><button id="collapse">全部折叠</button></div></section><section id="timeline-map" class="timeline-map"><div class="timeline-map-head"><span class="eyebrow">EVENT TIMELINE</span><span class="subtle">${escape(startLabel)} → ${escape(endLabel)} · duration ${escape(durationText(timeline.start, timeline.end))}</span></div><div class="timeline-track"><div class="timeline-track-inner"><div class="timeline-axis" aria-hidden="true"><span class="timeline-axis-fill"></span></div>${timelineMarkup}</div></div><div class="timeline-scale"><span>${escape(startLabel)}</span><span>${doc.blocks.length} events</span><span>${escape(endLabel)}</span></div></section><main id="timeline" class="timeline">${doc.blocks.length ? doc.blocks.map(blockHtml).join("") : `<p class="empty">此 JSONL 文件没有可显示的事件。</p>`}</main>`;
  document.getElementById("expand")?.addEventListener("click", () => document.querySelectorAll("details").forEach((element) => { element.open = true; }));
  document.getElementById("collapse")?.addEventListener("click", () => document.querySelectorAll("details").forEach((element) => { element.open = false; }));
  const toggleMessage = (card: HTMLElement) => {
    const expanded = card.classList.toggle("expanded");
    card.setAttribute("aria-expanded", String(expanded));
    const hint = card.querySelector(".message-hint");
    if (hint) hint.textContent = expanded ? "点击收起" : "点击展开";
  };
  document.querySelectorAll<HTMLElement>("[data-message-toggle]").forEach((card) => {
    card.addEventListener("click", (event) => {
      if ((event.target as HTMLElement).closest("a,button,summary,details")) return;
      toggleMessage(card);
    });
    card.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") { event.preventDefault(); toggleMessage(card); }
    });
  });
  const timelineNodes = Array.from(document.querySelectorAll<HTMLButtonElement>("[data-timeline-target]"));
  const activateTimelineNode = (targetId: string) => timelineNodes.forEach((node) => node.classList.toggle("active", node.dataset.timelineTarget === targetId));
  timelineNodes.forEach((node) => node.addEventListener("click", () => {
    const target = document.getElementById(node.dataset.timelineTarget || "");
    if (!target) return;
    if (target.classList.contains("message-card")) {
      target.classList.add("expanded");
      target.setAttribute("aria-expanded", "true");
      const hint = target.querySelector(".message-hint");
      if (hint) hint.textContent = "点击收起";
    }
    activateTimelineNode(target.id);
    target.scrollIntoView({ behavior: "smooth", block: "start" });
  }));
  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver((entries) => entries.forEach((entry) => { if (entry.isIntersecting) activateTimelineNode(entry.target.id); }), { rootMargin: "-18% 0px -70% 0px", threshold: 0 });
    document.querySelectorAll<HTMLElement>(".timeline > .card").forEach((card) => observer.observe(card));
  }
  app.addEventListener("click", (event) => {
    const target = event.target as HTMLElement;
    const link = target.closest("a[href]") as HTMLAnchorElement | null;
    if (link && /^https?:$/i.test(new URL(link.href).protocol)) {
      event.preventDefault();
      vscode.postMessage({ type: "openExternal", href: link.href });
    }
  });
}
