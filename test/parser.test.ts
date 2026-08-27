import test from "node:test";
import assert from "node:assert/strict";
import { parseJsonl } from "../src/parser";

test("parses metadata and role messages", () => {
  const result = parseJsonl([
    JSON.stringify({ type: "session_meta", payload: { id: "s1", cwd: "/tmp", model_provider: "openai", cli_version: "1" } }),
    JSON.stringify({ timestamp: "2026-01-01T00:00:00Z", type: "response_item", payload: { role: "user", type: "message", content: [{ type: "input_text", text: "# Hello" }, { type: "input_text", text: "world" }] } }),
    JSON.stringify({ type: "response_item", payload: { role: "assistant", type: "message", content: [{ type: "output_text", text: "Hi" }] } })
  ].join("\n"), "sample.jsonl");
  assert.equal(result.metadata.sessionId, "s1");
  assert.equal(result.blocks.filter((b) => b.kind === "message").length, 2);
  assert.equal((result.blocks[0] as { markdown: string }).markdown, "# Hello\n\nworld");
});

test("pairs tool output and preserves reasoning collapsed", () => {
  const result = parseJsonl([
    JSON.stringify({ type: "response_item", payload: { type: "reasoning", summary: ["thinking"] } }),
    JSON.stringify({ type: "response_item", payload: { type: "custom_tool_call", name: "exec", call_id: "c1", arguments: { cmd: "pwd" } } }),
    JSON.stringify({ type: "response_item", payload: { type: "custom_tool_call_output", call_id: "c1", output: "ok" } })
  ].join("\n"));
  const reasoning = result.blocks.find((b) => b.kind === "reasoning");
  const tool = result.blocks.find((b) => b.kind === "tool") as { output: string; callId: string };
  assert.equal(reasoning?.kind, "reasoning");
  assert.equal(tool.callId, "c1");
  assert.equal(tool.output, "ok");
});

test("supports legacy function call records", () => {
  const result = parseJsonl([
    JSON.stringify({ type: "response_item", payload: { type: "function_call", name: "request_user_input", call_id: "legacy-1", arguments: "{}" } }),
    JSON.stringify({ type: "response_item", payload: { type: "function_call_output", call_id: "legacy-1", output: "done" } })
  ].join("\n"));
  const tool = result.blocks[0];
  assert.equal(tool.kind, "tool");
  assert.equal((tool as { output: string }).output, "done");
});

test("reports malformed and unknown lines without aborting", () => {
  const result = parseJsonl("not json\n" + JSON.stringify({ type: "other", payload: {} }));
  assert.equal(result.errors, 1);
  assert.equal(result.blocks[0].kind, "parse-error");
  assert.equal(result.blocks[1].kind, "unknown");
});
