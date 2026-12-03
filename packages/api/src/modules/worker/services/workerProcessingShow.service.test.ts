import { faker } from "@faker-js/faker";
import { container } from "tsyringe";
import { beforeEach, describe, expect, it } from "vitest";

// Enum import
import { PROCESSING_STATUS } from "@modules/processing/types/processingStatus.enum";

// Repository import
import { IProcessingRepository } from "@shared/container/repositories";

// Factory import
import { processingFactory } from "@modules/processing/entities/factories/processing.factory";
import { workerFactory } from "@modules/worker/entities/factories/worker.factory";

// Target import
import { WorkerProcessingShowService } from "./workerProcessingShow.service";

describe("Service: WorkerProcessingShowService", () => {
  let processingRepository: IProcessingRepository;

  let workerProcessingShowService: WorkerProcessingShowService;

  beforeEach(() => {
    processingRepository = container.resolve("ProcessingRepository");

    workerProcessingShowService = new WorkerProcessingShowService(
      processingRepository,
    );
  });

  it("should show a processing", async () => {
    const worker = await workerFactory.create();
    const processing = await processingFactory.create({ worker_id: worker.id });

    const response = await workerProcessingShowService.execute({
      worker,
      processing_id: processing.id,
    });

    expect(response).toEqual(expect.objectContaining({ id: processing.id }));
  });

  it("should show a processing no worker acquired yet", async () => {
    const worker = await workerFactory.create();
    const processing = await processingFactory.create({
      status: PROCESSING_STATUS.PENDING,
    });
    await processingRepository.updateOne(
      { id: processing.id },
      { worker_id: null },
    );

    const response = await workerProcessingShowService.execute({
      worker,
      processing_id: processing.id,
    });

    expect(response).toEqual(
      expect.objectContaining({ id: processing.id, worker_id: null }),
    );
  });

  it("should throw if the processing was not found", async () => {
    const worker = await workerFactory.create();

    await expect(() =>
      workerProcessingShowService.execute({
        worker,
        processing_id: faker.string.uuid(),
      }),
    ).rejects.toThrowError(
      expect.objectContaining({
        key: "@worker_processing_show_service/PROCESSING_NOT_FOUND",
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
      workerProcessingShowService.execute({
        worker,
        processing_id: processing.id,
      }),
    ).rejects.toThrowError(
      expect.objectContaining({
        key: "@worker_processing_show_service/PROCESSING_NOT_FOUND",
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
