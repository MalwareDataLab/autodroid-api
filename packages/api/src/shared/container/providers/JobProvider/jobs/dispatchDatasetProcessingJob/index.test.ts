import { randomUUID } from "node:crypto";
import Bull from "bull";
import { afterEach, describe, expect, it } from "vitest";

// Configuration import
import { getRedisConfig } from "@config/redis";

// Target import
import { DispatchDatasetProcessingJob } from ".";

describe("Job: DispatchDatasetProcessingJob", () => {
  const queues: Bull.Queue[] = [];

  afterEach(async () => {
    await Promise.all(queues.splice(0).map(queue => queue.close()));
  });

  it("should keep only the latest failure of a dispatch that keeps failing, so a pending run stored in Redis does not grow with each attempt", async () => {
    const queue = new Bull(`dispatch-${randomUUID()}`, {
      redis: getRedisConfig(),
    });
    queues.push(queue);
    const thirdAttemptFailed = new Promise<void>(resolve => {
      queue.on("failed", async failedJob => {
        if (failedJob.attemptsMade === 3) resolve();
        else await failedJob.promote();
      });
    });
    queue.process(async job => {
      throw new Error(`All workers are busy. Attempt ${job.attemptsMade + 1}.`);
    });

    const { id } = await queue.add(
      { processing_ids: [] },
      new DispatchDatasetProcessingJob().jobOptions,
    );
    await thirdAttemptFailed;

    const job = (await queue.getJob(id))!;
    expect(job.attemptsMade).toBe(3);
    expect(job.stacktrace).toEqual([
      expect.stringMatching(/^Error: All workers are busy\. Attempt 3\./),
    ]);
  });
});
