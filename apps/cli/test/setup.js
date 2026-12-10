import { TestRunner, vi } from "vitest";

/**
 * vitest setupFiles (vitest.config.mjs): runs before every test file.
 *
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
