import { faker } from "@faker-js/faker";
import { container } from "tsyringe";
import { beforeEach, describe, expect, it, vi } from "vitest";

// Provider import
import { IJobProvider } from "@shared/container/providers/JobProvider/models/IJob.provider";

// Enum import
import { FILE_PROVIDER_STATUS } from "@modules/file/types/fileProviderStatus.enum";
import { PROCESSING_STATUS } from "@modules/processing/types/processingStatus.enum";

// Repository import
import { IProcessingRepository } from "@shared/container/repositories";

// Factory import
import { fileFactory } from "@modules/file/entities/factories/file.factory";
import { processingFactory } from "@modules/processing/entities/factories/processing.factory";
import { userFactory } from "@modules/user/entities/factories/user.factory";
import { workerFactory } from "@modules/worker/entities/factories/worker.factory";

// Service import
import { WorkerHandleProcessingFailureService } from "./workerHandleProcessingFailure.service";

// Target import
import { WorkerHandleProcessingSuccessService } from "./workerHandleProcessingSuccess.service";

describe("Service: WorkerHandleProcessingSuccessService", () => {
  let processingRepository: IProcessingRepository;
  let jobProvider: IJobProvider;

  let workerHandleProcessingSuccessService: WorkerHandleProcessingSuccessService;

  beforeEach(() => {
    processingRepository = container.resolve("ProcessingRepository");
    jobProvider = container.resolve("JobProvider");

    workerHandleProcessingSuccessService =
      new WorkerHandleProcessingSuccessService(
        processingRepository,
        jobProvider,
      );
  });

  const buildPublicFile = () =>
    fileFactory.create({
      allow_public_access: true,
      upload_url: null,
      upload_url_expires_at: null,
      public_url: faker.internet.url(),
      public_url_expires_at: faker.date.future(),
      provider_status: FILE_PROVIDER_STATUS.READY,
    });

  it("should mark the processing as succeeded with both output files", async () => {
    const worker = await workerFactory.create();
    const resultFile = await buildPublicFile();
    const metricsFile = await buildPublicFile();
    const processing = await processingFactory.create({
      worker_id: worker.id,
      status: PROCESSING_STATUS.RUNNING,
      result_file_id: resultFile.id,
      metrics_file_id: metricsFile.id,
      finished_at: null,
    });

    const response = await workerHandleProcessingSuccessService.execute({
      worker,
      processing_id: processing.id,
    });

    expect(response).toEqual(
      expect.objectContaining({
        id: processing.id,
        status: PROCESSING_STATUS.SUCCEEDED,
        worker_id: worker.id,
      }),
    );
    expect(response.finished_at).not.toBeNull();
  });

  it("should claim a processing no worker holds for the calling worker when asked to mark the processing as succeeded with both output files", async () => {
    const worker = await workerFactory.create();
    const resultFile = await buildPublicFile();
    const metricsFile = await buildPublicFile();
    const processing = await processingFactory.create({
      worker_id: worker.id,
      status: PROCESSING_STATUS.RUNNING,
      result_file_id: resultFile.id,
      metrics_file_id: metricsFile.id,
      finished_at: null,
    });
    await container
      .resolve<IProcessingRepository>("ProcessingRepository")
      .updateOne({ id: processing.id }, { worker_id: null });

    const response = await workerHandleProcessingSuccessService.execute({
      worker,
      processing_id: processing.id,
    });

    expect(response).toEqual(
      expect.objectContaining({
        id: processing.id,
        status: PROCESSING_STATUS.SUCCEEDED,
        worker_id: worker.id,
      }),
    );
    expect(response.finished_at).not.toBeNull();
  });

  it("should mark the processing as succeeded with only the metrics file", async () => {
    const worker = await workerFactory.create();
    const metricsFile = await buildPublicFile();
    const processing = await processingFactory.create({
      worker_id: worker.id,
      status: PROCESSING_STATUS.RUNNING,
      metrics_file_id: metricsFile.id,
      finished_at: null,
    });
    await processingRepository.updateOne(
      { id: processing.id },
      { result_file_id: null },
    );

    const response = await workerHandleProcessingSuccessService.execute({
      worker,
      processing_id: processing.id,
    });

    expect(response).toEqual(
      expect.objectContaining({
        id: processing.id,
        status: PROCESSING_STATUS.SUCCEEDED,
      }),
    );
  });

  it("should throw if the processing was not found", async () => {
    const worker = await workerFactory.create();

    await expect(() =>
      workerHandleProcessingSuccessService.execute({
        worker,
        processing_id: faker.string.uuid(),
      }),
    ).rejects.toThrowError(
      expect.objectContaining({
        key: "@worker_handle_processing_success_service/PROCESSING_NOT_FOUND",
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
      workerHandleProcessingSuccessService.execute({
        worker,
        processing_id: processing.id,
      }),
    ).rejects.toThrowError(
      expect.objectContaining({
        key: "@worker_handle_processing_success_service/PROCESSING_NOT_FOUND",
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

  it("should throw if there are no output files", async () => {
    const worker = await workerFactory.create();
    const processing = await processingFactory.create({ worker_id: worker.id });
    await processingRepository.updateOne(
      { id: processing.id },
      { result_file_id: null, metrics_file_id: null },
    );

    await expect(() =>
      workerHandleProcessingSuccessService.execute({
        worker,
        processing_id: processing.id,
      }),
    ).rejects.toThrowError(
      expect.objectContaining({
        key: "@worker_handle_processing_success_service/NO_OUTPUT_FILES_FOUND",
      }),
    );
  });

  it("should throw if a required file is not available", async () => {
    const worker = await workerFactory.create();
    const notReadyFile = await fileFactory.create({
      allow_public_access: false,
      upload_url: null,
      upload_url_expires_at: null,
      public_url: null,
      public_url_expires_at: null,
    });
    const processing = await processingFactory.create({
      worker_id: worker.id,
      result_file_id: notReadyFile.id,
      metrics_file_id: null,
    });

    await expect(() =>
      workerHandleProcessingSuccessService.execute({
        worker,
        processing_id: processing.id,
      }),
    ).rejects.toThrowError(
      expect.objectContaining({
        key: "@worker_handle_processing_success_service/FILE_NOT_AVAILABLE",
      }),
    );
  });

  it("should accept only one of a success and a failure that both read the processing before either wrote it, and send one notification", async () => {
    const addJob = vi.spyOn(jobProvider, "add").mockResolvedValue(undefined);
    const worker = await workerFactory.create();
    const user = await userFactory.create({ notifications_enabled: true });
    const resultFile = await buildPublicFile();
    const metricsFile = await buildPublicFile();
    const processing = await processingFactory.create(
      {
        worker_id: worker.id,
        status: PROCESSING_STATUS.RUNNING,
        reported_at: null,
        result_file_id: resultFile.id,
        metrics_file_id: metricsFile.id,
        finished_at: null,
      },
      { associations: { user } },
    );
    const workerHandleProcessingFailureService =
      new WorkerHandleProcessingFailureService(
        processingRepository,
        jobProvider,
      );
    const updateOneForWorker =
      processingRepository.updateOneForWorker.bind(processingRepository);
    const releaseWaitingUpdates: (() => void)[] = [];
    vi.spyOn(processingRepository, "updateOneForWorker").mockImplementation(
      async (...updateArguments) => {
        await new Promise<void>(resolve => {
          releaseWaitingUpdates.push(resolve);
          if (releaseWaitingUpdates.length === 2)
            releaseWaitingUpdates.forEach(release => release());
        });
        return updateOneForWorker(...updateArguments);
      },
    );

    const results = await Promise.allSettled([
      workerHandleProcessingSuccessService.execute({
        worker,
        processing_id: processing.id,
      }),
      workerHandleProcessingFailureService.execute({
        worker,
        processing_id: processing.id,
        data: { reason: "container exited with code 1" },
      }),
    ]);

    const accepted = results.filter(result => result.status === "fulfilled");
    expect(accepted).toHaveLength(1);
    const stored = await processingRepository.findOne({ id: processing.id });
    expect(stored?.status).toBe(accepted[0].value.status);
    expect(addJob).toHaveBeenCalledOnce();
  });

  it("should send the success notification once when a processing already reported as failed succeeds", async () => {
    const addJob = vi.spyOn(jobProvider, "add").mockResolvedValue(undefined);
    const worker = await workerFactory.create();
    const user = await userFactory.create({ notifications_enabled: true });
    const resultFile = await buildPublicFile();
    const metricsFile = await buildPublicFile();
    const processing = await processingFactory.create(
      {
        worker_id: worker.id,
        status: PROCESSING_STATUS.FAILED,
        reported_at: faker.date.recent(),
        result_file_id: resultFile.id,
        metrics_file_id: metricsFile.id,
      },
      { associations: { user } },
    );

    await workerHandleProcessingSuccessService.execute({
      worker,
      processing_id: processing.id,
    });
    await workerHandleProcessingSuccessService.execute({
      worker,
      processing_id: processing.id,
    });

    expect(addJob).toHaveBeenCalledOnce();
    expect(addJob).toHaveBeenCalledWith(
      "SendEmailNotificationJob",
      expect.objectContaining({
        to: [{ email: user.email, name: user.name }],
        template: expect.objectContaining({
          variables: expect.objectContaining({ processing_id: processing.id }),
        }),
      }),
    );
  });
});
