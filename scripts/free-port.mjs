#!/usr/bin/env node
/**
 * Frees a TCP port before starting the API (avoids EADDRINUSE when an old Node process still holds 3333).
 * macOS/Linux: uses `lsof`. Windows: prints a hint and exits 0.
 */
import { execSync } from "node:child_process";
import process from "node:process";
import { setTimeout } from "node:timers/promises";

const port = process.argv[2] ?? "3333";

if (process.platform === "win32") {
  console.warn(
    `[free-port] On Windows, if port ${port} is in use, stop the other process manually (Task Manager) or change PORT.`,
  );
  process.exit(0);
}

try {
  const raw = execSync(`lsof -ti :${port}`, { encoding: "utf8" }).trim();
  if (!raw) {
    console.log(`[free-port] Nothing listening on port ${port}`);
    process.exit(0);
  }
  const pids = [...new Set(raw.split(/[\s\n]+/).filter(Boolean))];
  for (const pid of pids) {
    try {
      process.kill(Number(pid), "SIGTERM");
      console.log(`[free-port] Sent SIGTERM to PID ${pid} (port ${port})`);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      console.warn(`[free-port] Could not signal PID ${pid}: ${msg}`);
    }
  }
  await setTimeout(300);
} catch (e) {
  const err = e;
  if (err && typeof err === "object" && "status" in err && err.status === 1) {
    console.log(`[free-port] Nothing listening on port ${port}`);
    process.exit(0);
  }
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes("lsof") || (err && typeof err === "object" && err.code === "ENOENT")) {
    console.warn("[free-port] lsof not found; skip freeing port (install lsof or free the port manually)");
    process.exit(0);
  }
  throw err;
}
