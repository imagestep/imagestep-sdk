import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { TestRunner, afterAll, beforeAll, vi } from "vitest";

// Before each test file (vitest.config.mjs setupFiles, #896): the file's temp folder is one of its own, removed when the
// file ends. The server keeps one scratch folder per process and removes it on `exit` (src/server.js `scratchDir`), and a
// vitest worker runs file after file without exiting — every file that reached it left one behind. `os.tmpdir()` reads
// TMPDIR on every call, so whatever the server or a test makes under it lands here. Made in beforeAll, not when this file
// loads: a file whose cases all skip runs neither hook, so it makes nothing and leaves nothing (#900). Nothing reads TMPDIR
// while a test file loads — the server makes its scratch folder on the first call that needs one.
const outer = process.env.TMPDIR;
let dir;

beforeAll(() => {
  dir = mkdtempSync(join(tmpdir(), "imagestep-test-mcp-test-"));
  process.env.TMPDIR = dir;
});

afterAll(() => {
  if (outer === undefined) delete process.env.TMPDIR;
  else process.env.TMPDIR = outer;
  if (dir) rmSync(dir, { recursive: true, force: true });
});

/**
 * vi.waitFor and vi.waitUntil give up after 1 s unless the call says otherwise, and vitest has no setting for that:
 * `timeout = 1e3` is a default parameter inside each function. 1 s is a clock a loaded machine runs out, and the case
 * goes red on a wait that was only slow. So both are wrapped once here: a call that
 * names no timeout waits waitTimeout() — two thirds of the case's own timeout (20 s of the 30 s family ceiling, less in
 * a case given a shorter one). Under the case's timeout, so a wait that never comes true still fails on its own error —
 * waitFor's is the callback's last failed assertion, what it was waiting for — rather than on vitest's bare «Test timed
 * out», and its polling has stopped before the next case starts. A call that names its timeout keeps it.
 * test/wait-for-timeouts.test.js goes red if a vitest upgrade undoes this.
 */
export function waitTimeout(test = TestRunner.getCurrentTest()) {
  return Math.round(((test?.timeout ?? 30_000) * 2) / 3);
}

// This runs before each test file, and a worker may keep one `vi` across files: wrap each once
for (const name of ["waitFor", "waitUntil"]) {
  const wait = vi[name];
  if (wait.timeoutOfTheCase) continue;
  function waitWithinTheCase(callback, options = {}) {
    const given = typeof options === "number" ? { timeout: options } : options;
    return wait(callback, { timeout: waitTimeout(), ...given });
  }
  waitWithinTheCase.timeoutOfTheCase = true;
  vi[name] = waitWithinTheCase;
}
