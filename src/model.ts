export type ChatRole = "user" | "assistant" | "developer";

export type ChatBlock =
  | { id: string; kind: "message"; role: ChatRole; timestamp?: string; markdown: string }
  | { id: string; kind: "reasoning"; timestamp?: string; summary?: unknown; markdown?: string; collapsed: true }
  | {
      id: string;
      kind: "tool";
      timestamp?: string;
      name?: string;
      callId?: string;
      arguments?: unknown;
      output?: unknown;
      status?: string;
      collapsed: true;
    }
  | { id: string; kind: "event"; timestamp?: string; eventType: string; data: unknown }
  | { id: string; kind: "unknown" | "parse-error"; line: number; raw: string; error?: string };

export interface ChatMetadata {
  sessionId?: string;
  cwd?: string;
  modelProvider?: string;
  cliVersion?: string;
  startedAt?: string;
  fileName: string;
}

export interface ChatDocument {
  metadata: ChatMetadata;
  blocks: ChatBlock[];
  errors: number;
  lineCount: number;
}
