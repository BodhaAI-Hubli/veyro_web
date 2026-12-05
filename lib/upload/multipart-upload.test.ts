import { describe, expect, it, vi } from "vitest";
import {
  MAX_BACKOFF_MS,
  MAX_PART_RETRIES,
  PartUploadError,
  computeMissingPartNumbers,
  computeRetryDelayMs,
  formatUploadErrorMessage,
  getAdaptiveUploadConcurrency,
  retryWithBackoff,
  waitUntilOnline,
} from "./multipart-upload";

describe("lib/upload/multipart-upload", () => {
  it("computes exponential backoff with bounded jitter across 7 retries", () => {
    expect(MAX_PART_RETRIES).toBe(7);

    // min jitter (random=0 -> 0.5x base) vs max jitter (random=1 -> 1.0x base)
    expect(computeRetryDelayMs(1, () => 0)).toBe(500);
    expect(computeRetryDelayMs(1, () => 1)).toBe(1000);

    expect(computeRetryDelayMs(4, () => 0)).toBe(4000);
    expect(computeRetryDelayMs(4, () => 1)).toBe(8000);

    expect(computeRetryDelayMs(7, () => 1)).toBe(MAX_BACKOFF_MS);
    expect(computeRetryDelayMs(7, () => 0)).toBe(MAX_BACKOFF_MS / 2);
  });

  it("retries transient failures up to maxRetries and stops on non-retryable errors", async () => {
    const sleep = vi.fn(async () => {});
    const task = vi
      .fn<() => Promise<string>>()
      .mockRejectedValueOnce(
        new PartUploadError("Network error", { retryable: true, code: "network" }),
      )
      .mockRejectedValueOnce(
        new PartUploadError("Timeout", { retryable: true, code: "timeout" }),
      )
      .mockResolvedValueOnce('"etag-ok"');

    const result = await retryWithBackoff(task, {
      maxRetries: 7,
      sleep,
      isOnline: () => true,
      randomFn: () => 0.5,
    });

    expect(result).toBe('"etag-ok"');
    expect(task).toHaveBeenCalledTimes(3);
    expect(sleep).toHaveBeenCalledTimes(2);

    const fatalTask = vi.fn().mockRejectedValue(
      new PartUploadError("Missing ETag", { retryable: false, code: "etag" }),
    );
    await expect(
      retryWithBackoff(fatalTask, { maxRetries: 7, sleep, isOnline: () => true }),
    ).rejects.toThrow("Missing ETag");
    expect(fatalTask).toHaveBeenCalledTimes(1);
  });

  it("pauses when offline and auto-resumes on online without consuming retries", async () => {
    let online = false;
    const listeners = new Set<() => void>();
    const onPauseOffline = vi.fn();
    const onResumeOnline = vi.fn();
    const sleep = vi.fn(async () => {});

    const task = vi.fn(async () => {
      if (!online) {
        throw new PartUploadError("Offline", { retryable: true, code: "offline" });
      }
      return '"resumed-etag"';
    });

    const promise = retryWithBackoff(task, {
      maxRetries: 1,
      isOnline: () => online,
      onPauseOffline,
      onResumeOnline,
      sleep,
      waitOffline: () =>
        waitUntilOnline({
          isOnline: () => online,
          addOnlineListener: (cb) => {
            listeners.add(cb);
            return () => listeners.delete(cb);
          },
          stabilizationMs: 0,
          sleep,
        }),
    });

    // Trigger reconnect
    online = true;
    for (const cb of listeners) cb();

    const etag = await promise;
    expect(etag).toBe('"resumed-etag"');
    expect(onPauseOffline).toHaveBeenCalledTimes(1);
    expect(onResumeOnline).toHaveBeenCalledTimes(1);
    expect(sleep).not.toHaveBeenCalled();
    expect(task).toHaveBeenCalledTimes(1);
  });

  it("computes missing part numbers when resuming from B2 ListParts", () => {
    const { existingParts, missingPartNumbers } = computeMissingPartNumbers(6, [
      { PartNumber: 3, ETag: '"e3"' },
      { PartNumber: 1, ETag: '"e1"' },
      { PartNumber: 3, ETag: '"e3-dup"' },
      { PartNumber: 99, ETag: '"out-of-range"' },
      { PartNumber: 2, ETag: "" },
    ]);

    expect(existingParts).toEqual([
      { PartNumber: 1, ETag: '"e1"' },
      { PartNumber: 3, ETag: '"e3-dup"' },
    ]);
    expect(missingPartNumbers).toEqual([2, 4, 5, 6]);
  });

  it("uses lower concurrency on mobile or slow networks and formats friendly errors", () => {
    expect(getAdaptiveUploadConcurrency({ connection: { saveData: true } }, false)).toBe(1);
    expect(
      getAdaptiveUploadConcurrency({ connection: { effectiveType: "3g" } }, false),
    ).toBe(1);
    expect(getAdaptiveUploadConcurrency({ connection: { effectiveType: "4g" } }, true)).toBe(
      1,
    );
    expect(
      getAdaptiveUploadConcurrency({ connection: { effectiveType: "4g" } }, false),
    ).toBe(2);

    const msg = formatUploadErrorMessage(
      new PartUploadError("Part 4 failed after 7 retries: Network error", {
        retryable: true,
        code: "network",
      }),
    );
    expect(msg).not.toContain("Part 4");
    expect(msg).toContain("Retry");
  });
});
