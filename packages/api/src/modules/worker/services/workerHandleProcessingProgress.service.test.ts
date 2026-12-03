import { faker } from "@faker-js/faker";
import { container } from "tsyringe";
import { beforeEach, describe, expect, it } from "vitest";

// Enum import
import { PROCESSING_STATUS } from "@modules/processing/types/processingStatus.enum";

// Repository import
import { IProcessingRepository } from "@shared/container/repositories";

// Factory import
import { fileFactory } from "@modules/file/entities/factories/file.factory";
import { processingFactory } from "@modules/processing/entities/factories/processing.factory";
import { workerFactory } from "@modules/worker/entities/factories/worker.factory";

// Target import
import { WorkerHandleProcessingProgressService } from "./workerHandleProcessingProgress.service";

describe("Service: WorkerHandleProcessingProgressService", () => {
  let processingRepository: IProcessingRepository;

  let workerHandleProcessingProgressService: WorkerHandleProcessingProgressService;

  beforeEach(() => {
    processingRepository = container.resolve("ProcessingRepository");

    workerHandleProcessingProgressService =
      new WorkerHandleProcessingProgressService(processingRepository);
  });

  it("should update the processing progress", async () => {
    const worker = await workerFactory.create();
    const processing = await processingFactory.create({
      status: PROCESSING_STATUS.PENDING,
      started_at: null,
      finished_at: null,
      worker_id: worker.id,
    });

    const response = await workerHandleProcessingProgressService.execute({
      worker,
      processing_id: processing.id,
    });

    expect(response).toEqual(
      expect.objectContaining({
        id: processing.id,
        status: PROCESSING_STATUS.RUNNING,
        worker_id: worker.id,
        finished_at: null,
      }),
    );
    expect(response.started_at).not.toBeNull();
  });

  it("should claim a processing no worker holds for the calling worker when asked to update the processing progress", async () => {
    const worker = await workerFactory.create();
    const processing = await processingFactory.create({
      status: PROCESSING_STATUS.PENDING,
      started_at: null,
      finished_at: null,
      worker_id: worker.id,
    });
    await container
      .resolve<IProcessingRepository>("ProcessingRepository")
      .updateOne({ id: processing.id }, { worker_id: null });

    const response = await workerHandleProcessingProgressService.execute({
      worker,
      processing_id: processing.id,
    });

    expect(response).toEqual(
      expect.objectContaining({
        id: processing.id,
        status: PROCESSING_STATUS.RUNNING,
        worker_id: worker.id,
        finished_at: null,
      }),
    );
    expect(response.started_at).not.toBeNull();
  });

  it("should return the processing when it already succeeded and is complete", async () => {
    const worker = await workerFactory.create();
    const publicFile = await fileFactory.create({
      allow_public_access: true,
      upload_url: null,
      upload_url_expires_at: null,
      public_url: faker.internet.url(),
      public_url_expires_at: faker.date.future(),
    });
    const processing = await processingFactory.create({
      worker_id: worker.id,
      status: PROCESSING_STATUS.SUCCEEDED,
      result_file_id: publicFile.id,
      metrics_file_id: publicFile.id,
    });

    const response = await workerHandleProcessingProgressService.execute({
      worker,
      processing_id: processing.id,
    });

    expect(response).toEqual(expect.objectContaining({ id: processing.id }));

    const untouched = await processingRepository.findOne({
      id: processing.id,
    });
    expect(untouched).toMatchObject({
      status: PROCESSING_STATUS.SUCCEEDED,
      started_at: processing.started_at,
      finished_at: processing.finished_at,
      verified_at: processing.verified_at,
      updated_at: processing.updated_at,
    });
  });

  it("should let only one of two workers claim a processing no worker holds when both report progress at the same time", async () => {
    const workers = await Promise.all([
      workerFactory.create(),
      workerFactory.create(),
    ]);
    const processing = await processingFactory.create({
      status: PROCESSING_STATUS.RUNNING,
    });
    await processingRepository.updateOne(
      { id: processing.id },
      { worker_id: null },
    );

    const results = await Promise.allSettled(
      workers.map(worker =>
        workerHandleProcessingProgressService.execute({
          worker,
          processing_id: processing.id,
        }),
      ),
    );

    const claims = results.filter(result => result.status === "fulfilled");
    expect(claims).toHaveLength(1);
    expect(results.filter(result => result.status === "rejected")).toEqual([
      expect.objectContaining({
        reason: expect.objectContaining({
          key: expect.stringMatching(
            /^@worker_handle_processing_progress_service\/(PROCESSING_UPDATE_FAILED|PROCESSING_NOT_FOUND)$/,
          ),
        }),
      }),
    ]);
    const stored = await processingRepository.findOne({ id: processing.id });
    expect(stored?.worker_id).toBe(claims[0].value.worker_id);
  });

  it("should throw if the processing was not found", async () => {
    const worker = await workerFactory.create();

    await expect(() =>
      workerHandleProcessingProgressService.execute({
        worker,
        processing_id: faker.string.uuid(),
      }),
    ).rejects.toThrowError(
      expect.objectContaining({
        key: "@worker_handle_processing_progress_service/PROCESSING_NOT_FOUND",
      }),
    );
  });

  it("should throw as not found when the processing runs on another worker, and leave it untouched", async () => {
    const worker = await workerFactory.create();
    const runningWorker = await workerFactory.create();
    const processing = await processingFactory.create({
      worker_id: runningWorker.id,
      status: PROCESSING_STATUS.RUNNING,
    });

    await expect(() =>
      workerHandleProcessingProgressService.execute({
        worker,
        processing_id: processing.id,
      }),
    ).rejects.toThrowError(
      expect.objectContaining({
        key: "@worker_handle_processing_progress_service/PROCESSING_NOT_FOUND",
      }),
    );
    const storedProcessing = await container
      .resolve<IProcessingRepository>("ProcessingRepository")
      .findOne({ id: processing.id });
    expect(storedProcessing).toMatchObject({
      worker_id: runningWorker.id,
      status: PROCESSING_STATUS.RUNNING,
      updated_at: processing.updated_at,
    });
  });
});
