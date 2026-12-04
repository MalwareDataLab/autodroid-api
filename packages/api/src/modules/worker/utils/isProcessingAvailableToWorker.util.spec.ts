import { describe, expect, it } from "vitest";

// Factory import
import { processingFactory } from "@modules/processing/entities/factories/processing.factory";
import { workerFactory } from "../entities/factories/worker.factory";

// Target import
import { isProcessingAvailableToWorker } from "./isProcessingAvailableToWorker.util";

describe("Util: isProcessingAvailableToWorker", () => {
  const worker = workerFactory.build();
  const otherWorker = workerFactory.build();

  it.for([
    { holder: "the worker itself", worker_id: worker.id, expected: true },
    { holder: "no worker", worker_id: null, expected: true },
    { holder: "another worker", worker_id: otherWorker.id, expected: false },
  ])(
    "should answer $expected for a processing held by $holder",
    ({ worker_id, expected }) => {
      const processing = processingFactory.build({ worker_id });

      expect(isProcessingAvailableToWorker(processing, worker)).toBe(expected);
    },
  );

  it("should answer false when there is no processing", () => {
    expect(isProcessingAvailableToWorker(null, worker)).toBe(false);
  });
});
