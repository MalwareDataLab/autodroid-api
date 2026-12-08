import { Job } from "bull";
import { container } from "tsyringe";
import { beforeEach, describe, expect, it, Mocked, vi } from "vitest";

// Error import
import { AppError } from "@shared/errors/AppError";

// Provider import
import { IDatasetProcessorProvider } from "@shared/container/providers/DatasetProcessorProvider/models/IDatasetProcessor.provider";

// Factory import
import { processingFactory } from "@modules/processing/entities/factories/processing.factory";

// Service import
import { ProcessingHandleFailureService } from "@modules/processing/services/processingHandleFailure.service";

// Target import
import { DispatchDatasetProcessingJob, IDispatchDatasetProcessingJob } from ".";

describe("Job: DispatchDatasetProcessingJob", () => {
  let datasetProcessorProvider: Mocked<IDatasetProcessorProvider>;
  let processingHandleFailureService: { execute: ReturnType<typeof vi.fn> };
  let done: ReturnType<typeof vi.fn>;

  let dispatchDatasetProcessingJob: DispatchDatasetProcessingJob;

  const buildJob = (processing_ids: string[], attemptsMade = 0) =>
    ({
      data: { processing_ids },
      attemptsMade,
    }) as unknown as Job<IDispatchDatasetProcessingJob>;

  beforeEach(() => {
    datasetProcessorProvider = {
      initialization: Promise.resolve(),
      dispatchNotStartedProcesses: vi.fn(),
    };
    processingHandleFailureService = { execute: vi.fn() };
    done = vi.fn();

    vi.spyOn(container, "resolve").mockImplementation((token: any): any => {
      if (token === "DatasetProcessorProvider") return datasetProcessorProvider;
      if (token === ProcessingHandleFailureService)
        return processingHandleFailureService;
      throw new Error(`Unexpected token: ${String(token)}`);
    });

    dispatchDatasetProcessingJob = new DispatchDatasetProcessingJob();
  });

  it("should retry every 5 seconds for 24 hours, keeping only the latest failure", () => {
    expect(dispatchDatasetProcessingJob.jobOptions).toEqual({
      attempts: 17280,
      backoff: { type: "fixed", delay: 5000 },
      stackTraceLimit: 1,
    });
  });

  it("should dispatch the processes and report the outcome of each group", async () => {
    datasetProcessorProvider.dispatchNotStartedProcesses.mockResolvedValueOnce({
      dispatched: [processingFactory.build(), processingFactory.build()],
      failed: [processingFactory.build()],
      skipped: [],
      rejected: [],
    });

    await dispatchDatasetProcessingJob.handle(
      buildJob(["processing-1", "processing-2"]),
      done,
    );

    expect(
      datasetProcessorProvider.dispatchNotStartedProcesses,
    ).toHaveBeenCalledWith({
      processing_ids: ["processing-1", "processing-2"],
    });
    expect(done).toHaveBeenCalledWith(
      null,
      "Dispatched 2 processes, 1 failed, 0 skipped and 0 rejected.",
    );
  });

  it("should fail each rejected process at once with the reason its stored values no longer fit the processor", async () => {
    const firstRejected = processingFactory.build();
    const secondRejected = processingFactory.build();
    datasetProcessorProvider.dispatchNotStartedProcesses.mockResolvedValueOnce({
      dispatched: [],
      failed: [],
      skipped: [],
      rejected: [
        {
          processing: firstRejected,
          message: "Invalid value for parameter classifier.",
        },
        {
          processing: secondRejected,
          message: "Missing required parameter epochs.",
        },
      ],
    });

    await dispatchDatasetProcessingJob.handle(buildJob([]), done);

    expect(processingHandleFailureService.execute.mock.calls).toEqual([
      [
        {
          processing_ids: [firstRejected.id],
          message: "Invalid value for parameter classifier.",
        },
      ],
      [
        {
          processing_ids: [secondRejected.id],
          message: "Missing required parameter epochs.",
        },
      ],
    ]);
    expect(done).toHaveBeenCalledWith(
      null,
      "Dispatched 0 processes, 0 failed, 0 skipped and 2 rejected.",
    );
  });

  it("should finish with an application error naming the single process when the dispatch fails", async () => {
    datasetProcessorProvider.dispatchNotStartedProcesses.mockRejectedValueOnce(
      new Error("worker is unreachable"),
    );

    await dispatchDatasetProcessingJob.handle(buildJob(["processing-1"]), done);

    expect(done).toHaveBeenCalledOnce();
    const [error] = done.mock.calls[0];
    expect(error).toBeInstanceOf(AppError);
    expect(error.key).toBe("@dispatch_dataset_processing_job/ERROR");
    expect(error.message).toBe(
      "Unable to dispatch processes originated from processing-1. worker is unreachable",
    );
  });

  it("should finish with an application error counting the remaining processes when the dispatch fails", async () => {
    datasetProcessorProvider.dispatchNotStartedProcesses.mockRejectedValueOnce(
      new Error("worker is unreachable"),
    );

    await dispatchDatasetProcessingJob.handle(
      buildJob(["processing-1", "processing-2", "processing-3"]),
      done,
    );

    const [error] = done.mock.calls[0];
    expect(error.message).toBe(
      "Unable to dispatch processes originated from processing-1 and 2. worker is unreachable",
    );
  });

  it("should finish with an application error about the pending processes when the periodic dispatch fails", async () => {
    datasetProcessorProvider.dispatchNotStartedProcesses.mockRejectedValueOnce(
      new Error("No worker available."),
    );

    await dispatchDatasetProcessingJob.handle(buildJob([]), done);

    const [error] = done.mock.calls[0];
    expect(error.key).toBe("@dispatch_dataset_processing_job/ERROR");
    expect(error.message).toBe(
      "Unable to dispatch the pending processes. No worker available.",
    );
  });

  it("should not fail the processes while attempts remain", async () => {
    await dispatchDatasetProcessingJob.onFailed(
      buildJob(["processing-1"], 17279),
      new Error("worker is unreachable"),
    );

    expect(processingHandleFailureService.execute).not.toHaveBeenCalled();
  });

  it("should fail the single process once the attempts are exhausted", async () => {
    await dispatchDatasetProcessingJob.onFailed(
      buildJob(["processing-1"], 17280),
      new Error("worker is unreachable"),
    );

    expect(processingHandleFailureService.execute).toHaveBeenCalledWith({
      processing_ids: ["processing-1"],
      message:
        "Fail to dispatch processing processing-1 after 17280 attempts. worker is unreachable",
    });
  });

  it("should fail every process counting the remaining ones once the attempts are exhausted", async () => {
    await dispatchDatasetProcessingJob.onFailed(
      buildJob(["processing-1", "processing-2", "processing-3"], 17281),
      new Error("worker is unreachable"),
    );

    expect(processingHandleFailureService.execute).toHaveBeenCalledWith({
      processing_ids: ["processing-1", "processing-2", "processing-3"],
      message:
        "Fail to dispatch processing processing-1 and 2 more after 17281 attempts. worker is unreachable",
    });
  });
});
