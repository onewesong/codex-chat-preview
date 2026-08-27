import { build, context } from "esbuild";

const options = {
  entryPoints: ["src/extension.ts"],
  bundle: true,
  platform: "node",
  target: "node18",
  outfile: "dist/extension.js",
  external: ["vscode"],
  sourcemap: true,
  format: "cjs",
  define: { "process.env.NODE_ENV": '"production"' }
};

const webviewOptions = {
  entryPoints: ["src/webview-client.ts"],
  bundle: true,
  platform: "browser",
  target: "es2020",
  outfile: "dist/webview.js",
  sourcemap: true,
  format: "iife",
  define: { "process.env.NODE_ENV": '"production"' }
};

if (process.argv.includes("--watch")) {
  const ctx = await context(options);
  const webviewCtx = await context(webviewOptions);
  await ctx.watch();
  await webviewCtx.watch();
  console.log("Watching codex-chat-preview");
} else {
  await build(options);
  await build(webviewOptions);
  console.log("Built dist/extension.js");
}
