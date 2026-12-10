import assert from "node:assert/strict";
import { describe, it, vi } from "vitest";

/**
 * vi.waitFor and vi.waitUntil, called with no timeout, give up at two thirds of their case's timeout (20 s of the 30 s
 * family ceiling), not at their 1 s default: a 1 s clock is one busy machine away from a red nobody caused. vitest has no
 * setting for it, so test/setup.js wraps both; this goes red if that stops taking — an upgrade that
 * freezes `vi`, a case whose timeout is no longer readable, a config that drops the setup file.
 */
function after(ms) {
  const at = performance.now() + ms;
  return () => performance.now() >= at;
}

describe("a vi.waitFor / vi.waitUntil that names no timeout gives up at two thirds of its case's timeout, not at 1 s", () => {
  it("waits past 1.5 s", async () => {
    const ready = after(1500);
    await vi.waitFor(() => assert.ok(ready(), "1.5 s on"));
    const later = after(1500);
    assert.equal(await vi.waitUntil(() => later() && "done"), "done");
  });

  it("in a case given a shorter timeout, a shorter wait, still under it", { timeout: 3000 }, async () => {
    const started = performance.now();
    await assert.rejects(
      vi.waitFor(() => assert.fail("still waiting")),
      /still waiting/
    );
    // gave up on its own, so before the case's 3 s; and not at 1 s
    assert.ok(performance.now() - started >= 1900, `${Math.round(performance.now() - started)} ms`);
  });

  it("a call that names its timeout keeps it, and fails on its callback's last error", async () => {
    const started = performance.now();
    await assert.rejects(
      vi.waitFor(() => assert.fail("still waiting"), { timeout: 100 }),
      /still waiting/
    );
    await assert.rejects(
      vi.waitFor(() => assert.fail("still waiting"), 100),
      /still waiting/
    );
    await assert.rejects(
      vi.waitUntil(() => false, { timeout: 100 }),
      /Timed out in waitUntil/
    );
    // three 100 ms waits, nowhere near the 20 s a call that names no timeout gets
    assert.ok(performance.now() - started < 10_000, `${Math.round(performance.now() - started)} ms`);
  });
});
