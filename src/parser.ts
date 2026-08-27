import type { ChatBlock, ChatDocument, ChatMetadata, ChatRole } from "./model";

type JsonRecord = Record<string, unknown>;

function asRecord(value: unknown): JsonRecord | undefined {
  return value && typeof value === "object" && !Array.isArray(value) ? value as JsonRecord : undefined;
}

function stringValue(value: unknown): string | undefined {
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

function jsonText(value: unknown): string {
  if (typeof value === "string") return value;
  try { return JSON.stringify(value, null, 2); } catch { return String(value); }
}

function contentText(content: unknown): string {
  if (!Array.isArray(content)) return "";
  return content.map((item) => {
    const record = asRecord(item);
    return stringValue(record?.text) ?? stringValue(record?.content) ?? "";
  }).filter(Boolean).join("\n\n");
}

function roleOf(value: unknown): ChatRole | undefined {
  return value === "user" || value === "assistant" || value === "developer" ? value : undefined;
}

function metadataFrom(payload: JsonRecord, fileName: string): ChatMetadata {
  const nested = asRecord(payload.payload) ?? payload;
  return {
    fileName,
    sessionId: stringValue(nested.session_id) ?? stringValue(nested.id),
    cwd: stringValue(nested.cwd),
    modelProvider: stringValue(nested.model_provider),
    cliVersion: stringValue(nested.cli_version),
    startedAt: stringValue(nested.timestamp) ?? stringValue(payload.timestamp)
  };
}

export function parseJsonl(text: string, fileName = "session.jsonl"): ChatDocument {
  const lines = text.split(/\r?\n/);
  if (lines.length > 1 && lines.at(-1) === "") lines.pop();
  const metadata: ChatMetadata = { fileName };
  const blocks: ChatBlock[] = [];
  const pendingTools = new Map<string, Extract<ChatBlock, { kind: "tool" }>>();
  let errors = 0;

  lines.forEach((line, index) => {
    const lineNumber = index + 1;
    if (!line.trim()) return;
    let parsed: unknown;
    try { parsed = JSON.parse(line); } catch (error) {
      errors += 1;
      blocks.push({ id: `line-${lineNumber}`, kind: "parse-error", line: lineNumber, raw: line, error: error instanceof Error ? error.message : String(error) });
      return;
    }
    const record = asRecord(parsed);
    if (!record) {
      blocks.push({ id: `line-${lineNumber}`, kind: "unknown", line: lineNumber, raw: line });
      return;
    }
    const type = stringValue(record.type) ?? "unknown";
    const timestamp = stringValue(record.timestamp);
    const payload = asRecord(record.payload) ?? {};
    if (type === "session_meta") {
      Object.assign(metadata, metadataFrom(record, fileName));
      return;
    }
    if (type === "response_item") {
      const responseType = stringValue(payload.type) ?? "";
      const role = roleOf(payload.role);
      if (responseType === "message" && role) {
        const markdown = contentText(payload.content);
        if (markdown) blocks.push({ id: `line-${lineNumber}`, kind: "message", role, timestamp, markdown });
        return;
      }
      if (responseType === "reasoning") {
        const summary = payload.summary;
        const markdown = contentText(payload.content) || (Array.isArray(summary) ? summary.map(jsonText).join("\n\n") : stringValue(summary));
        blocks.push({ id: `line-${lineNumber}`, kind: "reasoning", timestamp, summary, markdown, collapsed: true });
        return;
      }
      if (responseType === "custom_tool_call" || responseType === "function_call") {
        const block: Extract<ChatBlock, { kind: "tool" }> = {
          id: `line-${lineNumber}`, kind: "tool", timestamp,
          name: stringValue(payload.name), callId: stringValue(payload.call_id),
          arguments: payload.arguments ?? payload.input, collapsed: true
        };
        blocks.push(block);
        if (block.callId) pendingTools.set(block.callId, block);
        return;
      }
      if (responseType === "custom_tool_call_output" || responseType === "function_call_output") {
        const callId = stringValue(payload.call_id);
        const existing = callId ? pendingTools.get(callId) : undefined;
        if (existing) { existing.output = payload.output; existing.status = stringValue(payload.status); }
        else blocks.push({ id: `line-${lineNumber}`, kind: "tool", timestamp, callId, output: payload.output, status: stringValue(payload.status), collapsed: true });
        return;
      }
      blocks.push({ id: `line-${lineNumber}`, kind: "unknown", line: lineNumber, raw: line });
      return;
    }
    if (type === "event_msg") {
      blocks.push({ id: `line-${lineNumber}`, kind: "event", timestamp, eventType: stringValue(payload.type) ?? "event_msg", data: payload });
      return;
    }
    if (type === "turn_context" || type === "world_state") {
      blocks.push({ id: `line-${lineNumber}`, kind: "event", timestamp, eventType: type, data: payload });
      return;
    }
    blocks.push({ id: `line-${lineNumber}`, kind: "unknown", line: lineNumber, raw: line });
  });

  return { metadata, blocks, errors, lineCount: lines.length };
}
