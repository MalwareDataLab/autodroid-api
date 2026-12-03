import { faker } from "@faker-js/faker";
import { beforeEach, describe, expect, it, Mocked, vi } from "vitest";

// Enum import
import { PROCESSING_STATUS } from "@modules/processing/types/processingStatus.enum";

// Repository import
import { IProcessingRepository } from "@modules/processing/repositories/IProcessing.repository";

// Factory import
import { fileFactory } from "@modules/file/entities/factories/file.factory";
import { processingFactory } from "@modules/processing/entities/factories/processing.factory";
import { workerFactory } from "@modules/worker/entities/factories/worker.factory";

// Target import
import { WorkerHandleProcessingProgressService } from "./workerHandleProcessingProgress.service";

describe("Service: WorkerHandleProcessingProgressService", () => {
  let processingRepositoryMock: Mocked<IProcessingRepository>;

  let workerHandleProcessingProgressService: WorkerHandleProcessingProgressService;

  beforeEach(() => {
    processingRepositoryMock = {
      createOne: vi.fn(),
      findOne: vi.fn(),
      findMany: vi.fn(),
      findManyPublicOrUserPrivate: vi.fn(),
      getCount: vi.fn(),
      getCountPublicOrUserPrivate: vi.fn(),
      updateOne: vi.fn(),
      deleteOne: vi.fn(),
      getOneEstimatedExecutionTime: vi.fn(),
      getManyEstimatedExecutionTimes: vi.fn(),
      updateOneForWorker: vi.fn(),
      markAsReported: vi.fn(),
    };

    workerHandleProcessingProgressService =
      new WorkerHandleProcessingProgressService(processingRepositoryMock);
  });

  it("should update the processing progress", async () => {
    const worker = workerFactory.build();
    const processing = processingFactory.build({
      status: PROCESSING_STATUS.RUNNING,
      started_at: new Date(),
    });
    const updatedProcessing = processingFactory.build();

    processingRepositoryMock.findOne.mockResolvedValueOnce(processing);
    processingRepositoryMock.updateOneForWorker.mockResolvedValueOnce(
      updatedProcessing,
    );

    const response = await workerHandleProcessingProgressService.execute({
      worker,
      processing_id: processing.id,
    });

    expect(response).toBe(updatedProcessing);
  });

  it("should return the processing when it already succeeded and is complete", async () => {
    const worker = workerFactory.build();
    const metrics_file = fileFactory.build({
      public_url: faker.internet.url(),
    });
    const result_file = fileFactory.build({ public_url: faker.internet.url() });
    const processing = processingFactory.build(
      { status: PROCESSING_STATUS.SUCCEEDED },
      { associations: { metrics_file, result_file } },
    );

    processingRepositoryMock.findOne.mockResolvedValueOnce(processing);

    const response = await workerHandleProcessingProgressService.execute({
      worker,
      processing_id: processing.id,
    });

    expect(response).toBe(processing);
    expect(processingRepositoryMock.updateOneForWorker).not.toHaveBeenCalled();
  });

  it("should throw if the processing was not found", async () => {
    const worker = workerFactory.build();

    processingRepositoryMock.findOne.mockResolvedValueOnce(null);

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

  it("should throw as not found when the processing runs on another worker, and leave it unchanged", async () => {
    const worker = workerFactory.build();

    const processing = processingFactory.build({
      worker_id: workerFactory.build().id,
    });

    processingRepositoryMock.findOne.mockResolvedValueOnce(processing);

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
    expect(processingRepositoryMock.updateOneForWorker).not.toHaveBeenCalled();
  });

  it("should throw if the processing was not updated", async () => {
    const worker = workerFactory.build();
    const processing = processingFactory.build({
      status: PROCESSING_STATUS.RUNNING,
      started_at: null,
    });

    processingRepositoryMock.findOne.mockResolvedValueOnce(processing);
    processingRepositoryMock.updateOneForWorker.mockResolvedValueOnce(
      null as unknown as ReturnType<typeof processingFactory.build>,
    );

    await expect(() =>
      workerHandleProcessingProgressService.execute({
        worker,
        processing_id: processing.id,
      }),
    ).rejects.toThrowError(
      expect.objectContaining({
        key: "@worker_handle_processing_progress_service/PROCESSING_UPDATE_FAILED",
      }),
    );
  });
});
