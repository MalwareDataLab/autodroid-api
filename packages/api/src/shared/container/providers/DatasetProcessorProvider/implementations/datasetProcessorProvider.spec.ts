import { faker } from "@faker-js/faker";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  Mocked,
  MockInstance,
  vi,
} from "vitest";

// Configuration import
import { getWorkerConfig } from "@config/worker";

// Error import
import { AppError } from "@shared/errors/AppError";

// Provider import
import { IJobProvider } from "@shared/container/providers/JobProvider/models/IJob.provider";
import { IWebsocketProvider } from "@shared/container/providers/WebsocketProvider/models/IWebsocket.provider";

// Util import
import { validateProcessor } from "@modules/processor/utils/validateProcessor.util";
import { parse } from "@shared/utils/instanceParser";
import { logger } from "@shared/utils/logger";

// Enum import
import { FILE_PROVIDER_STATUS } from "@modules/file/types/fileProviderStatus.enum";
import { PROCESSING_STATUS } from "@modules/processing/types/processingStatus.enum";
import { PROCESSOR_PARAMETER_TYPE } from "@modules/processor/types/processorParameterType.enum";
import { SORT_ORDER } from "@modules/sorting/types/sortOrder.enum";

// Entity import
import { File } from "@modules/file/entities/file.entity";
import { ProcessingParameter } from "@modules/processing/entities/processingParameter.entity";
import { ProcessorParameter } from "@modules/processor/entities/processorParameter.entity";

// Repository import
import { IProcessingRepository } from "@modules/processing/repositories/IProcessing.repository";
import { IWorkerRepository } from "@modules/worker/repositories/IWorker.repository";

// Factory import
import { datasetFactory } from "@modules/dataset/entities/factories/dataset.factory";
import { fileFactory } from "@modules/file/entities/factories/file.factory";
import { processingFactory } from "@modules/processing/entities/factories/processing.factory";
import { processorFactory } from "@modules/processor/entities/factories/processor.factory";
import { workerFactory } from "@modules/worker/entities/factories/worker.factory";

// Target import
import { DatasetProcessorProvider } from "./datasetProcessorProvider";

vi.mock("@config/worker", () => ({ getWorkerConfig: vi.fn() }));
vi.mock("@shared/utils/logger", () => ({
  logger: { info: vi.fn(), error: vi.fn() },
}));
vi.mock("@modules/processor/utils/validateProcessor.util", () => ({
  validateProcessor: vi.fn(),
}));

const getWorkerConfigMock = vi.mocked(getWorkerConfig);
const validateProcessorMock = vi.mocked(validateProcessor);

const workerJobsKey = "worker:JOBS";

const buildProcessing = (
  overrides: Record<string, unknown> = {},
  withFile = true,
) => {
  const dataset = withFile
    ? datasetFactory.build(
        {},
        {
          transient: { withRelations: true },
          associations: { file: fileFactory.build() },
        },
      )
    : datasetFactory.build();

  return processingFactory.build(
    { started_at: null, attempts: 0, ...overrides },
    { associations: { dataset, processor: processorFactory.build() } },
  );
};

const buildProcessingOfParameter = (
  parameter: Partial<ProcessorParameter>,
  value: string,
) => {
  const processor = processorFactory.build();
  processor.configuration.parameters = [
    {
      sequence: 0,
      name: "field",
      description: "field",
      type: PROCESSOR_PARAMETER_TYPE.STRING,
      is_required: false,
      default_value: null,
      options: null,
      ...parameter,
    },
  ];
  const processing = buildProcessing({
    configuration: [{ key: "field", value }],
  });
  processing.processor = processor;
  processing.processor_id = processor.id;
  return processing;
};

describe("Provider: DatasetProcessorProvider", () => {
  let workerRepositoryMock: Mocked<IWorkerRepository>;
  let processingRepositoryMock: Mocked<IProcessingRepository>;
  let inMemoryDatabaseProviderMock: {
    initialization: Promise<void>;
    connection: {
      hdel: ReturnType<typeof vi.fn>;
      hget: ReturnType<typeof vi.fn>;
      hset: ReturnType<typeof vi.fn>;
      hgetall: ReturnType<typeof vi.fn>;
      hincrby: ReturnType<typeof vi.fn>;
    };
  };
  let websocketProviderMock: Mocked<IWebsocketProvider>;
  let jobProviderMock: Mocked<IJobProvider>;
  let fileProcessSpy: MockInstance<typeof File.process>;

  let provider: DatasetProcessorProvider;

  beforeEach(async () => {
    vi.clearAllMocks();
    vi.useRealTimers();

    getWorkerConfigMock.mockReturnValue({
      worker_max_concurrent_jobs: 2,
    } as any);
    validateProcessorMock.mockResolvedValue(undefined);

    workerRepositoryMock = {
      createOne: vi.fn(),
      findOne: vi.fn(),
      findMany: vi.fn(),
      getCount: vi.fn(),
      updateOne: vi.fn(),
      deleteOne: vi.fn(),
    };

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

    inMemoryDatabaseProviderMock = {
      initialization: Promise.resolve(),
      connection: {
        hdel: vi.fn().mockResolvedValue(1),
        hget: vi.fn().mockResolvedValue(null),
        hset: vi.fn().mockResolvedValue(1),
        hgetall: vi.fn().mockResolvedValue({}),
        hincrby: vi.fn().mockResolvedValue(1),
      },
    };

    websocketProviderMock = {
      initialization: Promise.resolve(),
      sendMessageToRoom: vi.fn().mockResolvedValue(undefined),
      on: vi.fn(),
      off: vi.fn(),
      once: vi.fn(),
    };

    jobProviderMock = {
      initialization: Promise.resolve(),
      add: vi.fn().mockResolvedValue(undefined),
      close: vi.fn(),
    };

    fileProcessSpy = vi.spyOn(File, "process");

    provider = new DatasetProcessorProvider(
      workerRepositoryMock,
      processingRepositoryMock,
      inMemoryDatabaseProviderMock as any,
      websocketProviderMock,
      jobProviderMock,
    );
    await provider.initialization;
  });

  afterEach(() => {
    vi.useRealTimers();
    fileProcessSpy.mockRestore();
  });

  it("should register the worker status listener and persist a valid update", async () => {
    const worker = workerFactory.build();
    workerRepositoryMock.findOne.mockResolvedValueOnce(worker);
    workerRepositoryMock.updateOne.mockResolvedValueOnce(worker);

    const [, listener] = websocketProviderMock.on.mock.calls[0];

    (listener as any)({
      worker_id: worker.id,
      name: worker.name,
      version: worker.version,
      processing_ids: ["a", "b"],
    });

    await vi.waitFor(() => {
      expect(inMemoryDatabaseProviderMock.connection.hset).toHaveBeenCalledWith(
        workerJobsKey,
        worker.id,
        "2",
      );
    });
    expect(workerRepositoryMock.updateOne).toHaveBeenCalled();
  });

  describe("when a worker reports its status", () => {
    const reportStatus = async ({
      previousJobCount,
      jobCount,
    }: {
      previousJobCount: string | null;
      jobCount: number;
    }) => {
      const worker = workerFactory.build();
      workerRepositoryMock.findOne.mockResolvedValueOnce(worker);
      workerRepositoryMock.updateOne.mockResolvedValueOnce(worker);
      inMemoryDatabaseProviderMock.connection.hget.mockResolvedValueOnce(
        previousJobCount,
      );

      await (provider as any).handleWorkerStatus({
        worker_id: worker.id,
        data: {
          name: worker.name,
          version: worker.version,
          processing_ids: Array.from({ length: jobCount }, () =>
            faker.string.uuid(),
          ),
        },
      });

      expect(inMemoryDatabaseProviderMock.connection.hget).toHaveBeenCalledWith(
        workerJobsKey,
        worker.id,
      );
      expect(inMemoryDatabaseProviderMock.connection.hset).toHaveBeenCalledWith(
        workerJobsKey,
        worker.id,
        jobCount.toString(),
      );
    };

    it("should queue a dispatch of the pending processes once when a busy worker frees a slot", async () => {
      await reportStatus({ previousJobCount: "2", jobCount: 1 });

      expect(jobProviderMock.add.mock.calls).toEqual([
        [
          "DispatchDatasetProcessingJob",
          { processing_ids: [] },
          { attempts: 1 },
        ],
      ]);
    });

    it("should queue a dispatch when a worker it had no count for reports a free slot", async () => {
      await reportStatus({ previousJobCount: null, jobCount: 0 });

      expect(jobProviderMock.add.mock.calls).toEqual([
        [
          "DispatchDatasetProcessingJob",
          { processing_ids: [] },
          { attempts: 1 },
        ],
      ]);
    });

    it.each([
      ["the job count stays the same", "1", 1],
      ["the job count rises", "0", 1],
      ["the job count drops but every slot is still taken", "3", 2],
      ["a worker it had no count for reports every slot taken", null, 2],
    ])(
      "should not queue a dispatch when %s",
      async (_case, previousJobCount, jobCount) => {
        await reportStatus({ previousJobCount, jobCount });

        expect(jobProviderMock.add).not.toHaveBeenCalled();
      },
    );

    it("should log and keep the status when the dispatch cannot be queued", async () => {
      jobProviderMock.add.mockRejectedValueOnce(new Error("queue is down"));

      await reportStatus({ previousJobCount: "1", jobCount: 0 });

      expect(vi.mocked(logger.error)).toHaveBeenCalledWith(
        "❎ Cannot queue the dispatch of the pending processes. queue is down",
      );
      expect(workerRepositoryMock.updateOne).toHaveBeenCalled();
    });
  });

  it("should evict and throw when the status worker is not found", async () => {
    const worker_id = faker.string.uuid();
    workerRepositoryMock.findOne.mockResolvedValueOnce(null);

    await expect(
      (provider as any).handleWorkerStatus({
        worker_id,
        data: { processing_ids: [], name: "w", version: "1" },
      }),
    ).rejects.toThrowError(
      expect.objectContaining({
        key: "@dataset_processor_provider_handle_worker_status/WORKER_NOT_FOUND",
      }),
    );
    expect(inMemoryDatabaseProviderMock.connection.hdel).toHaveBeenCalledWith(
      workerJobsKey,
      worker_id,
    );
  });

  it("should throw when getWorkerById does not find the worker", async () => {
    const worker_id = faker.string.uuid();
    workerRepositoryMock.findOne.mockResolvedValueOnce(null);

    await expect(
      (provider as any).getWorkerById(worker_id),
    ).rejects.toThrowError(
      expect.objectContaining({
        key: "@dataset_processor_provider_get_worker_by_id/WORKER_NOT_FOUND",
      }),
    );
    expect(inMemoryDatabaseProviderMock.connection.hdel).toHaveBeenCalledWith(
      workerJobsKey,
      worker_id,
    );
  });

  it("should return the worker when it responds with a status", async () => {
    const worker = workerFactory.build();
    workerRepositoryMock.findOne.mockResolvedValueOnce(worker);
    websocketProviderMock.once.mockImplementationOnce((_event, l) =>
      (l as any)({}),
    );

    await expect((provider as any).getWorkerById(worker.id)).resolves.toEqual(
      worker,
    );
    expect(websocketProviderMock.sendMessageToRoom).toHaveBeenCalledWith(
      `worker:${worker.id}`,
      "worker:get-status",
    );
  });

  it("should reject with a timeout when the worker does not respond", async () => {
    vi.useFakeTimers();
    const worker = workerFactory.build();
    workerRepositoryMock.findOne.mockResolvedValueOnce(worker);

    const promise = (provider as any)
      .getWorkerById(worker.id)
      .catch((error: unknown) => error);

    await vi.advanceTimersByTimeAsync(5000);
    const error = await promise;

    expect(error).toEqual(
      expect.objectContaining({
        key: "@dataset_processor_provider_get_worker_by_id/WORKER_TIMEOUT",
      }),
    );
    expect(websocketProviderMock.off).toHaveBeenCalled();
    expect(inMemoryDatabaseProviderMock.connection.hdel).toHaveBeenCalledWith(
      workerJobsKey,
      worker.id,
    );
  });

  it("should reject as not available when the status request throws", async () => {
    const worker = workerFactory.build();
    workerRepositoryMock.findOne.mockResolvedValueOnce(worker);
    websocketProviderMock.sendMessageToRoom.mockRejectedValueOnce(
      new Error("socket down"),
    );

    await expect(
      (provider as any).getWorkerById(worker.id),
    ).rejects.toThrowError(
      expect.objectContaining({
        key: "@dataset_processor_provider_get_worker_by_id/WORKER_NOT_AVAILABLE",
      }),
    );
  });

  it("should dispatch a process to a worker successfully", async () => {
    const worker = workerFactory.build();
    const processing = buildProcessing();
    const updatedProcessing = buildProcessing();

    vi.spyOn(provider as any, "getWorkerById").mockResolvedValueOnce(worker);
    processingRepositoryMock.findOne.mockResolvedValueOnce(processing);
    const processedFile = fileFactory.build();
    processedFile.public_url = faker.internet.url();
    processedFile.provider_status = FILE_PROVIDER_STATUS.READY;
    fileProcessSpy.mockResolvedValueOnce(processedFile);
    websocketProviderMock.once.mockImplementationOnce((_event, l) =>
      (l as any)({}),
    );
    processingRepositoryMock.updateOneForWorker.mockResolvedValueOnce(
      updatedProcessing,
    );

    const result = await (provider as any).dispatchProcessToWorker({
      worker_id: worker.id,
      processing_id: processing.id,
    });

    expect(result).toEqual(updatedProcessing);
    expect(processingRepositoryMock.updateOneForWorker).toHaveBeenCalledWith(
      { id: processing.id, worker_id: worker.id },
      { worker_id: worker.id },
    );
    expect(
      processingRepositoryMock.updateOneForWorker.mock.invocationCallOrder[0],
    ).toBeGreaterThan(
      websocketProviderMock.sendMessageToRoom.mock.invocationCallOrder[0],
    );
  });

  it("should keep the processing assigned to the worker that acquired it when counting the worker load fails", async () => {
    const worker = workerFactory.build();
    const processing = buildProcessing({ attempts: 0 });
    vi.spyOn(provider as any, "getWorkerById").mockResolvedValueOnce(worker);
    processingRepositoryMock.findOne.mockResolvedValueOnce(processing);
    const processedFile = fileFactory.build();
    processedFile.public_url = faker.internet.url();
    processedFile.provider_status = FILE_PROVIDER_STATUS.READY;
    fileProcessSpy.mockResolvedValueOnce(processedFile);
    websocketProviderMock.once.mockImplementationOnce((_event, l) =>
      (l as any)({}),
    );
    processingRepositoryMock.updateOneForWorker.mockResolvedValue(processing);
    inMemoryDatabaseProviderMock.connection.hincrby.mockRejectedValueOnce(
      new Error("redis unavailable"),
    );

    await expect(
      (provider as any).dispatchProcessToWorker({
        worker_id: worker.id,
        processing_id: processing.id,
      }),
    ).rejects.toThrowError();

    expect(processingRepositoryMock.updateOneForWorker.mock.calls).toEqual([
      [{ id: processing.id, worker_id: worker.id }, { worker_id: worker.id }],
      [
        { id: processing.id, worker_id: worker.id },
        { attempts: 1, message: "An error occurred." },
      ],
    ]);
  });

  it("should not hand a processing to a worker when another worker claimed it during the acquisition, and leave the worker load untouched", async () => {
    const worker = workerFactory.build();
    const processing = buildProcessing({ attempts: 0 });
    vi.spyOn(provider as any, "getWorkerById").mockResolvedValueOnce(worker);
    processingRepositoryMock.findOne.mockResolvedValueOnce(processing);
    const processedFile = fileFactory.build();
    processedFile.public_url = faker.internet.url();
    processedFile.provider_status = FILE_PROVIDER_STATUS.READY;
    fileProcessSpy.mockResolvedValueOnce(processedFile);
    websocketProviderMock.once.mockImplementationOnce((_event, l) =>
      (l as any)({}),
    );
    processingRepositoryMock.updateOneForWorker.mockResolvedValue(null);

    await expect(
      (provider as any).dispatchProcessToWorker({
        worker_id: worker.id,
        processing_id: processing.id,
      }),
    ).rejects.toThrowError(
      expect.objectContaining({
        key: "@dataset_processor_provider_dispatch_process/PROCESSING_ALREADY_ASSIGNED",
      }),
    );

    expect(
      inMemoryDatabaseProviderMock.connection.hincrby,
    ).not.toHaveBeenCalled();
    expect(processingRepositoryMock.updateOne).not.toHaveBeenCalled();
    expect(processingRepositoryMock.updateOneForWorker.mock.calls).toEqual([
      [{ id: processing.id, worker_id: worker.id }, { worker_id: worker.id }],
      [
        { id: processing.id, worker_id: worker.id },
        {
          attempts: 1,
          message: "Processing already assigned to another worker.",
        },
      ],
    ]);
  });

  it("should dispatch logging the worker id when the worker has no name", async () => {
    const worker = workerFactory.build({ name: null as any });
    const processing = buildProcessing();

    vi.spyOn(provider as any, "getWorkerById").mockResolvedValueOnce(worker);
    processingRepositoryMock.findOne.mockResolvedValueOnce(processing);
    const processedFile = fileFactory.build();
    processedFile.public_url = faker.internet.url();
    processedFile.provider_status = FILE_PROVIDER_STATUS.READY;
    fileProcessSpy.mockResolvedValueOnce(processedFile);
    websocketProviderMock.once.mockImplementationOnce((_event, l) =>
      (l as any)({}),
    );
    processingRepositoryMock.updateOneForWorker.mockResolvedValueOnce(
      processing,
    );

    await (provider as any).dispatchProcessToWorker({
      worker_id: worker.id,
      processing_id: processing.id,
    });

    expect(logger.info).toHaveBeenCalledWith(
      expect.stringContaining(worker.id),
    );
  });

  it("should throw when the processing to dispatch is not found", async () => {
    const worker = workerFactory.build();
    vi.spyOn(provider as any, "getWorkerById").mockResolvedValueOnce(worker);
    processingRepositoryMock.findOne.mockResolvedValueOnce(null);

    await expect(
      (provider as any).dispatchProcessToWorker({
        worker_id: worker.id,
        processing_id: faker.string.uuid(),
      }),
    ).rejects.toThrowError(
      expect.objectContaining({
        key: "@dataset_processor_provider_dispatch_process/PROCESSING_NOT_FOUND",
      }),
    );
  });

  it("should throw when the processing has already started", async () => {
    const worker = workerFactory.build();
    const processing = buildProcessing({ started_at: new Date() });
    vi.spyOn(provider as any, "getWorkerById").mockResolvedValueOnce(worker);
    processingRepositoryMock.findOne.mockResolvedValueOnce(processing);

    await expect(
      (provider as any).dispatchProcessToWorker({
        worker_id: worker.id,
        processing_id: processing.id,
      }),
    ).rejects.toThrowError(
      expect.objectContaining({
        key: "@dataset_processor_provider_dispatch_process/PROCESSING_ALREADY_STARTED",
      }),
    );
  });

  it("should throw when the dataset file is missing", async () => {
    const worker = workerFactory.build();
    const processing = buildProcessing({}, false);
    vi.spyOn(provider as any, "getWorkerById").mockResolvedValueOnce(worker);
    processingRepositoryMock.findOne.mockResolvedValueOnce(processing);

    await expect(
      (provider as any).dispatchProcessToWorker({
        worker_id: worker.id,
        processing_id: processing.id,
      }),
    ).rejects.toThrowError(
      expect.objectContaining({
        key: "@dataset_processor_provider_dispatch_process/FILE_NOT_FOUND",
      }),
    );
  });

  it("should throw when the processed dataset has no public url", async () => {
    const worker = workerFactory.build();
    const processing = buildProcessing({ attempts: 3 });
    vi.spyOn(provider as any, "getWorkerById").mockResolvedValueOnce(worker);
    processingRepositoryMock.findOne.mockResolvedValueOnce(processing);
    const processedFile = fileFactory.build();
    processedFile.public_url = null as any;
    processedFile.provider_status = FILE_PROVIDER_STATUS.READY;
    fileProcessSpy.mockResolvedValueOnce(processedFile);
    processingRepositoryMock.updateOneForWorker.mockResolvedValueOnce(
      processing,
    );

    await expect(
      (provider as any).dispatchProcessToWorker({
        worker_id: worker.id,
        processing_id: processing.id,
      }),
    ).rejects.toThrowError(
      expect.objectContaining({
        key: "@dataset_processor_provider_dispatch_process/DATASET_NOT_AVAILABLE",
      }),
    );
    expect(processingRepositoryMock.updateOneForWorker).toHaveBeenCalledWith(
      { id: processing.id, worker_id: worker.id },
      expect.objectContaining({ message: "Dataset not available." }),
    );
  });

  it.for([
    [null, 1],
    [0, 1],
    [1, 2],
    [3, 4],
  ])(
    "should count a failed dispatch of a processing that had %j attempts as attempt %j",
    async ([previousAttempts, expectedAttempts]) => {
      const worker = workerFactory.build();
      const processing = buildProcessing({ attempts: previousAttempts });
      vi.spyOn(provider as any, "getWorkerById").mockResolvedValueOnce(worker);
      processingRepositoryMock.findOne.mockResolvedValueOnce(processing);
      const processedFile = fileFactory.build();
      processedFile.public_url = null as any;
      fileProcessSpy.mockResolvedValueOnce(processedFile);
      processingRepositoryMock.updateOneForWorker.mockResolvedValueOnce(
        processing,
      );

      await expect(
        (provider as any).dispatchProcessToWorker({
          worker_id: worker.id,
          processing_id: processing.id,
        }),
      ).rejects.toThrowError();
      expect(processingRepositoryMock.updateOneForWorker).toHaveBeenCalledWith(
        { id: processing.id, worker_id: worker.id },
        expect.objectContaining({ attempts: expectedAttempts }),
      );
    },
  );

  it("should throw when the processed dataset is not ready", async () => {
    const worker = workerFactory.build();
    const processing = buildProcessing();
    vi.spyOn(provider as any, "getWorkerById").mockResolvedValueOnce(worker);
    processingRepositoryMock.findOne.mockResolvedValueOnce(processing);
    const processedFile = fileFactory.build();
    processedFile.public_url = faker.internet.url();
    processedFile.provider_status = FILE_PROVIDER_STATUS.PENDING;
    fileProcessSpy.mockResolvedValueOnce(processedFile);
    processingRepositoryMock.updateOneForWorker.mockResolvedValueOnce(
      processing,
    );

    await expect(
      (provider as any).dispatchProcessToWorker({
        worker_id: worker.id,
        processing_id: processing.id,
      }),
    ).rejects.toThrowError(
      expect.objectContaining({
        key: "@dataset_processor_provider_dispatch_process/DATASET_NOT_AVAILABLE",
      }),
    );
  });

  it("should reject when the worker does not acquire the processing in time", async () => {
    vi.useFakeTimers();
    const worker = workerFactory.build();
    const processing = buildProcessing();
    vi.spyOn(provider as any, "getWorkerById").mockResolvedValueOnce(worker);
    processingRepositoryMock.findOne.mockResolvedValueOnce(processing);
    const processedFile = fileFactory.build();
    processedFile.public_url = faker.internet.url();
    processedFile.provider_status = FILE_PROVIDER_STATUS.READY;
    fileProcessSpy.mockResolvedValueOnce(processedFile);
    processingRepositoryMock.updateOneForWorker.mockResolvedValue(processing);

    const promise = (provider as any)
      .dispatchProcessToWorker({
        worker_id: worker.id,
        processing_id: processing.id,
      })
      .catch((error: unknown) => error);

    await vi.advanceTimersByTimeAsync(30000);
    const error = await promise;

    expect(error).toEqual(
      expect.objectContaining({
        key: "@dataset_processor_provider_dispatch_process/PROCESSING_NOT_ACQUIRED",
      }),
    );
    expect(websocketProviderMock.off).toHaveBeenCalled();
    expect(processingRepositoryMock.updateOneForWorker.mock.calls).toEqual([
      [
        { id: processing.id, worker_id: worker.id },
        {
          attempts: 1,
          message: "Worker has not responded with processing acquired.",
        },
      ],
    ]);
  });

  it("should wrap non-app errors as a dispatch error and swallow the update failure", async () => {
    const worker = workerFactory.build();
    const processing = buildProcessing();
    vi.spyOn(provider as any, "getWorkerById").mockResolvedValueOnce(worker);
    processingRepositoryMock.findOne.mockResolvedValueOnce(processing);
    fileProcessSpy.mockRejectedValueOnce(new Error("boom"));
    processingRepositoryMock.updateOneForWorker.mockRejectedValueOnce(
      new Error("update failed"),
    );

    await expect(
      (provider as any).dispatchProcessToWorker({
        worker_id: worker.id,
        processing_id: processing.id,
      }),
    ).rejects.toThrowError(
      expect.objectContaining({
        key: "@dataset_processor_provider_dispatch_process/PROCESSING_DISPATCH_ERROR",
      }),
    );
    expect(processingRepositoryMock.updateOneForWorker).toHaveBeenCalledWith(
      { id: processing.id, worker_id: worker.id },
      expect.objectContaining({ message: "An error occurred." }),
    );
  });

  it("should return empty results when there are no processes to dispatch", async () => {
    processingRepositoryMock.findMany.mockResolvedValueOnce([]);

    const result = await provider.dispatchNotStartedProcesses({
      processing_ids: [],
    });

    expect(result).toEqual({
      dispatched: [],
      failed: [],
      skipped: [],
      rejected: [],
    });
    expect(logger.info).toHaveBeenCalledWith("🆗 No processes to dispatch.");
  });

  it("should dispatch the oldest pending process and never a failed one that no worker received", async () => {
    const failedWithoutWorker = buildProcessing({
      status: PROCESSING_STATUS.FAILED,
      worker_id: null,
      created_at: new Date("2026-10-06T22:20:43Z"),
    });
    const pending = buildProcessing({
      status: PROCESSING_STATUS.PENDING,
      worker_id: null,
      created_at: new Date("2026-10-23T15:22:07Z"),
    });
    const storedProcesses = [failedWithoutWorker, pending];
    processingRepositoryMock.findMany.mockImplementation(
      async (filter: Record<string, unknown>, pagination, sorting) => {
        expect(pagination).toBeUndefined();
        expect(sorting).toEqual([
          { field: "created_at", order: SORT_ORDER.ASC },
        ]);
        return storedProcesses
          .filter(processing =>
            Object.entries(filter).every(
              ([field, value]) => (processing as any)[field] === value,
            ),
          )
          .sort((a, b) => a.created_at.getTime() - b.created_at.getTime());
      },
    );
    inMemoryDatabaseProviderMock.connection.hgetall.mockResolvedValueOnce({
      "worker-a": "1",
    });
    const dispatchSpy = vi
      .spyOn(provider as any, "dispatchProcessToWorker")
      .mockImplementation(async ({ processing_id }: any) =>
        storedProcesses.find(processing => processing.id === processing_id),
      );

    const result = await provider.dispatchNotStartedProcesses({
      processing_ids: [],
    });

    expect(dispatchSpy.mock.calls).toEqual([
      [{ processing_id: pending.id, worker_id: "worker-a" }],
    ]);
    expect(result).toEqual({
      dispatched: [pending],
      failed: [],
      skipped: [],
      rejected: [],
    });
  });

  it("should throw when there are no workers available", async () => {
    processingRepositoryMock.findMany.mockResolvedValueOnce([
      buildProcessing(),
    ]);
    inMemoryDatabaseProviderMock.connection.hgetall.mockResolvedValueOnce(null);

    await expect(
      provider.dispatchNotStartedProcesses({ processing_ids: [] }),
    ).rejects.toThrowError(
      expect.objectContaining({
        key: "@dataset_processor_provider_dispatch_process/NO_WORKER_AVAILABLE",
      }),
    );
  });

  it("should throw when all workers are busy", async () => {
    processingRepositoryMock.findMany.mockResolvedValueOnce([
      buildProcessing(),
    ]);
    inMemoryDatabaseProviderMock.connection.hgetall.mockResolvedValueOnce({
      "worker-a": "2",
    });

    await expect(
      provider.dispatchNotStartedProcesses({ processing_ids: [] }),
    ).rejects.toThrowError(
      expect.objectContaining({
        key: "@dataset_processor_provider_dispatch_process/ALL_WORKERS_BUSY",
      }),
    );
  });

  it("should fail a pending run whose stored value no longer fits the processor without giving it a worker slot, and dispatch the next run", async () => {
    const invalidProcessing = buildProcessingOfParameter(
      {
        type: PROCESSOR_PARAMETER_TYPE.MULTI_SELECT,
        options: ["RF"],
      },
      "RF,--epochs=999",
    );
    const validProcessing = buildProcessing();
    processingRepositoryMock.findMany.mockResolvedValueOnce([
      invalidProcessing,
      validProcessing,
    ]);
    inMemoryDatabaseProviderMock.connection.hgetall.mockResolvedValueOnce({
      "worker-a": "1",
    });
    const dispatchSpy = vi
      .spyOn(provider as any, "dispatchProcessToWorker")
      .mockResolvedValue(validProcessing);

    const result = await provider.dispatchNotStartedProcesses({
      processing_ids: [],
    });

    expect(dispatchSpy.mock.calls).toEqual([
      [{ processing_id: validProcessing.id, worker_id: "worker-a" }],
    ]);
    expect(result).toEqual({
      dispatched: [validProcessing],
      failed: [],
      skipped: [],
      rejected: [
        {
          processing: invalidProcessing,
          message: expect.stringMatching(
            /INVALID_PARAMETER|Invalid value for parameter field\./,
          ),
        },
      ],
    });
  });

  it("should store a run value in the form the current processor reads before dispatching it, so yes saved as text runs as true once the parameter becomes a BOOLEAN", async () => {
    const processing = buildProcessingOfParameter(
      { type: PROCESSOR_PARAMETER_TYPE.BOOLEAN },
      "yes",
    );
    processingRepositoryMock.findMany.mockResolvedValueOnce([processing]);
    inMemoryDatabaseProviderMock.connection.hgetall.mockResolvedValueOnce({
      "worker-a": "0",
    });
    const dispatchSpy = vi
      .spyOn(provider as any, "dispatchProcessToWorker")
      .mockResolvedValue(processing);

    await provider.dispatchNotStartedProcesses({ processing_ids: [] });

    expect(processingRepositoryMock.updateOne.mock.calls).toEqual([
      [
        { id: processing.id },
        { configuration: [{ key: "field", value: "true" }] },
      ],
    ]);
    expect(
      processingRepositoryMock.updateOne.mock.invocationCallOrder[0],
    ).toBeLessThan(dispatchSpy.mock.invocationCallOrder[0]);
  });

  it("should fail a pending run that misses a parameter made required after it was requested, instead of adding its default value", async () => {
    const processing = buildProcessingOfParameter(
      { is_required: true, default_value: "value" },
      "",
    );
    processing.configuration = [];
    processingRepositoryMock.findMany.mockResolvedValueOnce([processing]);
    inMemoryDatabaseProviderMock.connection.hgetall.mockResolvedValueOnce({
      "worker-a": "0",
    });
    const dispatchSpy = vi.spyOn(provider as any, "dispatchProcessToWorker");

    const result = await provider.dispatchNotStartedProcesses({
      processing_ids: [],
    });

    expect(result.rejected).toEqual([
      {
        processing,
        message: expect.stringMatching(/MISSING_PARAMETER|Missing/),
      },
    ]);
    expect(processingRepositoryMock.updateOne).not.toHaveBeenCalled();
    expect(dispatchSpy).not.toHaveBeenCalled();
  });

  it("should fail only the run whose stored values cannot be read and dispatch the next run", async () => {
    const unreadableProcessing = buildProcessing();
    unreadableProcessing.configuration = {};
    const validProcessing = buildProcessing();
    processingRepositoryMock.findMany.mockResolvedValueOnce([
      unreadableProcessing,
      validProcessing,
    ]);
    inMemoryDatabaseProviderMock.connection.hgetall.mockResolvedValueOnce({
      "worker-a": "1",
    });
    const dispatchSpy = vi
      .spyOn(provider as any, "dispatchProcessToWorker")
      .mockResolvedValue(validProcessing);

    const result = await provider.dispatchNotStartedProcesses({
      processing_ids: [],
    });

    expect(dispatchSpy.mock.calls).toEqual([
      [{ processing_id: validProcessing.id, worker_id: "worker-a" }],
    ]);
    expect(result.rejected).toEqual([
      {
        processing: unreadableProcessing,
        message: "The stored parameters of this run cannot be read.",
      },
    ]);
  });

  it("should not rewrite a run whose stored values the repository returns as parameter entities already in the form the processor reads", async () => {
    const processing = buildProcessingOfParameter(
      { type: PROCESSOR_PARAMETER_TYPE.BOOLEAN },
      "true",
    );
    processing.configuration = parse(ProcessingParameter, [
      { key: "field", value: "true" },
    ]);
    processingRepositoryMock.findMany.mockResolvedValueOnce([processing]);
    inMemoryDatabaseProviderMock.connection.hgetall.mockResolvedValueOnce({
      "worker-a": "0",
    });
    const dispatchSpy = vi
      .spyOn(provider as any, "dispatchProcessToWorker")
      .mockResolvedValue(processing);

    await provider.dispatchNotStartedProcesses({ processing_ids: [] });

    expect(processing.configuration[0]).toBeInstanceOf(ProcessingParameter);
    expect(processingRepositoryMock.updateOne).not.toHaveBeenCalled();
    expect(dispatchSpy).toHaveBeenCalledOnce();
  });

  it("should leave a run whose normalized values cannot be saved for the next sweep, without failing it, and dispatch the other runs", async () => {
    const deletedProcessing = buildProcessingOfParameter(
      { type: PROCESSOR_PARAMETER_TYPE.BOOLEAN },
      "yes",
    );
    const validProcessing = buildProcessing();
    processingRepositoryMock.findMany.mockResolvedValueOnce([
      deletedProcessing,
      validProcessing,
    ]);
    inMemoryDatabaseProviderMock.connection.hgetall.mockResolvedValueOnce({
      "worker-a": "0",
    });
    processingRepositoryMock.updateOne.mockRejectedValueOnce(
      new Error("No such record."),
    );
    const dispatchSpy = vi
      .spyOn(provider as any, "dispatchProcessToWorker")
      .mockResolvedValue(validProcessing);

    const result = await provider.dispatchNotStartedProcesses({
      processing_ids: [],
    });

    expect(dispatchSpy.mock.calls).toEqual([
      [{ processing_id: validProcessing.id, worker_id: "worker-a" }],
    ]);
    expect(result).toEqual({
      dispatched: [validProcessing],
      failed: [],
      skipped: [],
      rejected: [],
    });
    expect(logger.error).toHaveBeenCalledWith(
      `❎ Cannot store the parameters of processing ID ${deletedProcessing.id}. No such record.`,
    );
  });

  it("should dispatch a not started process to an available worker", async () => {
    const processing = buildProcessing();
    processingRepositoryMock.findMany.mockResolvedValueOnce([processing]);
    inMemoryDatabaseProviderMock.connection.hgetall.mockResolvedValueOnce({
      "worker-a": "0",
      "worker-b": "not-a-number",
    });
    const dispatchSpy = vi
      .spyOn(provider as any, "dispatchProcessToWorker")
      .mockResolvedValue(processing);

    const result = await provider.dispatchNotStartedProcesses({
      processing_ids: [],
    });

    expect(dispatchSpy).toHaveBeenCalled();
    expect(result.dispatched).toContain(processing);
    expect(result.skipped).toHaveLength(0);
  });

  it("should collect app errors as failed dispatches", async () => {
    const processing = buildProcessing();
    processingRepositoryMock.findMany.mockResolvedValueOnce([processing]);
    inMemoryDatabaseProviderMock.connection.hgetall.mockResolvedValueOnce({
      "worker-a": "0",
    });
    vi.spyOn(provider as any, "dispatchProcessToWorker").mockRejectedValue(
      new AppError({
        key: "@dataset_processor_provider_dispatch_process/PROCESSING_DISPATCH_ERROR",
        message: "dispatch failed",
      }),
    );

    const result = await provider.dispatchNotStartedProcesses({
      processing_ids: [],
    });

    expect(logger.error).toHaveBeenCalled();
    expect(result).toEqual({
      dispatched: [],
      failed: [processing],
      skipped: [],
      rejected: [],
    });
  });

  it("should rethrow non-app errors raised while dispatching", async () => {
    const processing = buildProcessing();
    processingRepositoryMock.findMany.mockResolvedValueOnce([processing]);
    inMemoryDatabaseProviderMock.connection.hgetall.mockResolvedValueOnce({
      "worker-a": "0",
    });
    vi.spyOn(provider as any, "dispatchProcessToWorker").mockRejectedValue(
      new Error("fatal"),
    );

    await expect(
      provider.dispatchNotStartedProcesses({ processing_ids: [] }),
    ).rejects.toThrowError("fatal");
  });
});
