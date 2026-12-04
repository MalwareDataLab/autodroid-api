import { faker } from "@faker-js/faker";
import { beforeEach, describe, expect, it, Mocked, vi } from "vitest";

// Provider import
import { IStorageProvider } from "@shared/container/providers/StorageProvider/models/IStorage.provider";

// Enum import
import { MIME_TYPE } from "@modules/file/types/mimeType.enum";
import { STORAGE_PROVIDER } from "@modules/file/types/storageProvider.enum";
import { PROCESSING_STATUS } from "@modules/processing/types/processingStatus.enum";

// Schema import
import { RequestFileUploadSignedUrlSchema } from "@modules/file/schemas/requestFileUploadSignedUrl.schema";

// Repository import
import { IProcessingRepository } from "@modules/processing/repositories/IProcessing.repository";

// Factory import
import { fileFactory } from "@modules/file/entities/factories/file.factory";
import { processingFactory } from "@modules/processing/entities/factories/processing.factory";
import { workerFactory } from "@modules/worker/entities/factories/worker.factory";

// Target import
import { WorkerGenerateProcessingMetricsUploadFileService } from "./workerGenerateProcessingMetricsUploadFile.service";

describe("Service: WorkerGenerateProcessingMetricsUploadFileService", () => {
  let processingRepositoryMock: Mocked<IProcessingRepository>;
  let storageProviderMock: Mocked<IStorageProvider>;

  let workerGenerateProcessingMetricsUploadFileService: WorkerGenerateProcessingMetricsUploadFileService;

  const data: RequestFileUploadSignedUrlSchema = {
    filename: "metrics.csv",
    mime_type: MIME_TYPE.CSV,
    size: 1024,
    md5_hash: faker.string.hexadecimal({ length: 32, prefix: "" }),
  };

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

    storageProviderMock = {
      provider_code: STORAGE_PROVIDER.GOOGLE_CLOUD_STORAGE,
      initialization: Promise.resolve(),
      generateUploadSignedUrl: vi.fn(),
      refreshFile: vi.fn(),
      removeFileByPath: vi.fn(),
    };

    workerGenerateProcessingMetricsUploadFileService =
      new WorkerGenerateProcessingMetricsUploadFileService(
        processingRepositoryMock,
        storageProviderMock,
      );
  });

  it("should generate a metrics upload url and remove the previous metrics file", async () => {
    const worker = workerFactory.build();
    const previous_metrics_file = fileFactory.build();
    const processing = processingFactory.build(
      { status: PROCESSING_STATUS.RUNNING, started_at: new Date() },
      { associations: { metrics_file: previous_metrics_file } },
    );

    const generatedFile = fileFactory.build();
    const updatedProcessing = processingFactory.build(
      {},
      { associations: { metrics_file: generatedFile } },
    );

    processingRepositoryMock.findOne.mockResolvedValueOnce(processing);
    storageProviderMock.generateUploadSignedUrl.mockResolvedValueOnce(
      generatedFile,
    );
    processingRepositoryMock.updateOneForWorker.mockResolvedValueOnce(
      updatedProcessing,
    );

    const response =
      await workerGenerateProcessingMetricsUploadFileService.execute({
        worker,
        processing_id: processing.id,
        data,
      });

    expect(response).toBe(updatedProcessing.metrics_file);
    expect(storageProviderMock.removeFileByPath).toHaveBeenCalledWith({
      path: previous_metrics_file.provider_path,
      language: expect.any(String),
    });
  });

  it("should remove the previous metrics file only after the processing points to the new one", async () => {
    const worker = workerFactory.build();
    const previous_metrics_file = fileFactory.build();
    const processing = processingFactory.build(
      { status: PROCESSING_STATUS.RUNNING, started_at: new Date() },
      { associations: { metrics_file: previous_metrics_file } },
    );
    const generatedFile = fileFactory.build();
    processingRepositoryMock.findOne.mockResolvedValueOnce(processing);
    storageProviderMock.generateUploadSignedUrl.mockResolvedValueOnce(
      generatedFile,
    );
    processingRepositoryMock.updateOneForWorker.mockResolvedValueOnce(
      processingFactory.build(
        {},
        { associations: { metrics_file: generatedFile } },
      ),
    );

    await workerGenerateProcessingMetricsUploadFileService.execute({
      worker,
      processing_id: processing.id,
      data,
    });

    expect(
      storageProviderMock.removeFileByPath.mock.invocationCallOrder[0],
    ).toBeGreaterThan(
      processingRepositoryMock.updateOneForWorker.mock.invocationCallOrder[0],
    );
  });

  it("should keep the previous metrics file and remove the new one when the processing changed before it could point to it", async () => {
    const worker = workerFactory.build();
    const previous_metrics_file = fileFactory.build();
    const processing = processingFactory.build(
      { status: PROCESSING_STATUS.RUNNING, started_at: new Date() },
      { associations: { metrics_file: previous_metrics_file } },
    );
    const generatedFile = fileFactory.build();
    processingRepositoryMock.findOne.mockResolvedValueOnce(processing);
    storageProviderMock.generateUploadSignedUrl.mockResolvedValueOnce(
      generatedFile,
    );
    processingRepositoryMock.updateOneForWorker.mockResolvedValueOnce(null);

    await expect(() =>
      workerGenerateProcessingMetricsUploadFileService.execute({
        worker,
        processing_id: processing.id,
        data,
      }),
    ).rejects.toThrowError(
      expect.objectContaining({
        key: "@worker_generate_processing_metrics_upload_file_service/PROCESSING_UPDATE_FAILED",
      }),
    );
    expect(storageProviderMock.removeFileByPath.mock.calls).toEqual([
      [{ path: generatedFile.provider_path, language: expect.any(String) }],
    ]);
  });

  it("should generate a metrics upload url without a previous metrics file", async () => {
    const worker = workerFactory.build();
    const processing = processingFactory.build({
      status: PROCESSING_STATUS.RUNNING,
      started_at: null,
    });

    const generatedFile = fileFactory.build();
    const updatedProcessing = processingFactory.build(
      {},
      { associations: { metrics_file: generatedFile } },
    );

    processingRepositoryMock.findOne.mockResolvedValueOnce(processing);
    storageProviderMock.generateUploadSignedUrl.mockResolvedValueOnce(
      generatedFile,
    );
    processingRepositoryMock.updateOneForWorker.mockResolvedValueOnce(
      updatedProcessing,
    );

    const response =
      await workerGenerateProcessingMetricsUploadFileService.execute({
        worker,
        processing_id: processing.id,
        data,
      });

    expect(response).toBe(updatedProcessing.metrics_file);
    expect(storageProviderMock.removeFileByPath).not.toHaveBeenCalled();
  });

  it("should throw if the processing was not found", async () => {
    const worker = workerFactory.build();

    processingRepositoryMock.findOne.mockResolvedValueOnce(null);

    await expect(() =>
      workerGenerateProcessingMetricsUploadFileService.execute({
        worker,
        processing_id: faker.string.uuid(),
        data,
      }),
    ).rejects.toThrowError(
      expect.objectContaining({
        key: "@worker_generate_processing_metrics_upload_file_service/PROCESSING_NOT_FOUND",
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
      workerGenerateProcessingMetricsUploadFileService.execute({
        worker,
        processing_id: processing.id,
        data,
      }),
    ).rejects.toThrowError(
      expect.objectContaining({
        key: "@worker_generate_processing_metrics_upload_file_service/PROCESSING_NOT_FOUND",
      }),
    );
    expect(processingRepositoryMock.updateOneForWorker).not.toHaveBeenCalled();
  });

  it("should throw if the processing already succeeded", async () => {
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

    await expect(() =>
      workerGenerateProcessingMetricsUploadFileService.execute({
        worker,
        processing_id: processing.id,
        data,
      }),
    ).rejects.toThrowError(
      expect.objectContaining({
        key: "@worker_generate_processing_metrics_upload_file_service/PROCESSING_ALREADY_SUCCEEDED",
      }),
    );
  });

  it("should throw if the processing update failed", async () => {
    const worker = workerFactory.build();
    const processing = processingFactory.build({
      status: PROCESSING_STATUS.RUNNING,
      started_at: null,
    });

    const generatedFile = fileFactory.build();

    processingRepositoryMock.findOne.mockResolvedValueOnce(processing);
    storageProviderMock.generateUploadSignedUrl.mockResolvedValueOnce(
      generatedFile,
    );
    processingRepositoryMock.updateOneForWorker.mockResolvedValueOnce(
      processingFactory.build(),
    );

    await expect(() =>
      workerGenerateProcessingMetricsUploadFileService.execute({
        worker,
        processing_id: processing.id,
        data,
      }),
    ).rejects.toThrowError(
      expect.objectContaining({
        key: "@worker_generate_processing_metrics_upload_file_service/PROCESSING_UPDATE_FAILED",
      }),
    );
  });
});
