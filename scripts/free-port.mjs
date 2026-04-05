#!/usr/bin/env node
/**
 * Frees a TCP port before starting the API (avoids EADDRINUSE when an old Node process still holds 3333).
 * Tries `lsof` first, then `ss` (common on Linux without lsof, e.g. Replit). Windows: prints a hint and exits 0.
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

/** PIDs listening on TCP port (Linux `ss`, no lsof required). */
function pidsFromSs(portNum) {
  try {
    const raw = execSync("ss -ltnp", { encoding: "utf8" });
    const portNeedle = `:${portNum}`;
    const pids = new Set();
    for (const line of raw.split("\n")) {
      if (!line.includes("LISTEN") || !line.includes(portNeedle)) continue;
      const afterColon = line.indexOf(portNeedle);
      if (afterColon === -1) continue;
      const nextChar = line[afterColon + portNeedle.length];
      if (nextChar !== undefined && nextChar >= "0" && nextChar <= "9") continue;
      for (const m of line.matchAll(/pid=(\d+)/g)) {
        if (m[1]) pids.add(m[1]);
      }
    }
    return [...pids];
  } catch {
    return [];
  }
}

async function signalPids(pids, portNum) {
  for (const pid of pids) {
    try {
      process.kill(Number(pid), "SIGTERM");
      console.log(`[free-port] Sent SIGTERM to PID ${pid} (port ${portNum})`);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      console.warn(`[free-port] Could not signal PID ${pid}: ${msg}`);
    }
  }
  await setTimeout(300);
}

try {
  const raw = execSync(`lsof -ti :${port}`, { encoding: "utf8" }).trim();
  if (!raw) {
    console.log(`[free-port] Nothing listening on port ${port}`);
    process.exit(0);
  }
  const pids = [...new Set(raw.split(/[\s\n]+/).filter(Boolean))];
  await signalPids(pids, port);
} catch (e) {
  const err = e;
  if (err && typeof err === "object" && "status" in err && err.status === 1) {
    console.log(`[free-port] Nothing listening on port ${port}`);
    process.exit(0);
  }
  const msg = err instanceof Error ? err.message : String(err);
  const noLsof =
    msg.includes("lsof") || (err && typeof err === "object" && err.code === "ENOENT");
  if (noLsof) {
    const pids = pidsFromSs(port);
    if (pids.length === 0) {
      console.log(`[free-port] lsof not found; ss found nothing on port ${port} (ok)`);
      process.exit(0);
    }
    console.warn(`[free-port] lsof not found; using ss to free port ${port}`);
    await signalPids(pids, port);
    process.exit(0);
  }
  throw err;
}
