import { faker } from "@faker-js/faker";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  Mocked,
  vi,
} from "vitest";

// Enum import
import { DATASET_VISIBILITY } from "@modules/dataset/types/datasetVisibility.enum";
import { PROCESSOR_VISIBILITY } from "@modules/processor/types/processorVisibility.enum";
import { PROCESSING_STATUS } from "../types/processingStatus.enum";
import { PROCESSING_VISIBILITY } from "../types/processingVisibility.enum";

// Entity import
import { Processing } from "../entities/processing.entity";

// Repository import
import { IProcessingRepository } from "@modules/processing/repositories/IProcessing.repository";
import {
  IDatasetRepository,
  IProcessorRepository,
} from "@shared/container/repositories";

// Factory import
import { datasetFactory } from "@modules/dataset/entities/factories/dataset.factory";
import { processorFactory } from "@modules/processor/entities/factories/processor.factory";
import { userFactory } from "@modules/user/entities/factories/user.factory";
import { processingFactory } from "../entities/factories/processing.factory";

// Target import
import { UserProcessingWaitService } from "./userProcessingWait.service";

describe("Service: UserProcessingWaitService", () => {
  let processingRepositoryMock: Mocked<IProcessingRepository>;
  let datasetRepositoryMock: Mocked<IDatasetRepository>;
  let processorRepositoryMock: Mocked<IProcessorRepository>;

  let userProcessingWaitService: UserProcessingWaitService;

  const user = userFactory.build();

  const buildRunState = (
    status: PROCESSING_STATUS,
    overrides: Partial<Processing> = {},
  ) =>
    processingFactory.build({
      visibility: PROCESSING_VISIBILITY.PRIVATE,
      user_id: user.id,
      status,
      ...overrides,
    });

  const readStatesInTurn = (states: Processing[]) =>
    processingRepositoryMock.findOne.mockImplementation(async () =>
      states.length > 1 ? states.shift()! : states[0],
    );

  const startWaiting = (
    processing_id: string,
    timeout_seconds?: number | null,
  ) => {
    const outcome = { settled: false };
    const promise = userProcessingWaitService
      .execute({ user, processing_id, timeout_seconds, language: "en" })
      .finally(() => {
        outcome.settled = true;
      });

    return { outcome, promise };
  };

  beforeEach(() => {
    vi.useFakeTimers();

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

    datasetRepositoryMock = {
      createOne: vi.fn(),
      findOne: vi.fn(),
      findMany: vi.fn(),
      findManyPublicOrUserPrivate: vi.fn(),
      getCount: vi.fn(),
      getCountPublicOrUserPrivate: vi.fn(),
      updateOne: vi.fn(),
      deleteOne: vi.fn(),
    };

    processorRepositoryMock = {
      createOne: vi.fn(),
      findOne: vi.fn(),
      findMany: vi.fn(),
      findManyPublicOrUserPrivate: vi.fn(),
      getAllowedMimeTypes: vi.fn(),
      getCount: vi.fn(),
      getCountPublicOrUserPrivate: vi.fn(),
      updateOne: vi.fn(),
      deleteOne: vi.fn(),
    };

    datasetRepositoryMock.findOne.mockResolvedValue(
      datasetFactory.build({ visibility: DATASET_VISIBILITY.PUBLIC }),
    );
    processorRepositoryMock.findOne.mockResolvedValue(
      processorFactory.build({ visibility: PROCESSOR_VISIBILITY.PUBLIC }),
    );

    userProcessingWaitService = new UserProcessingWaitService(
      processingRepositoryMock,
      datasetRepositoryMock,
      processorRepositoryMock,
    );
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it.each([
    PROCESSING_STATUS.SUCCEEDED,
    PROCESSING_STATUS.FAILED,
    PROCESSING_STATUS.CANCELLED,
  ])(
    "should return a run already %s at once, reading it a single time",
    async status => {
      const finished = buildRunState(status);
      readStatesInTurn([finished]);

      const { outcome, promise } = startWaiting(finished.id, 90);
      await vi.advanceTimersByTimeAsync(0);

      expect(outcome.settled).toBe(true);
      await expect(promise).resolves.toBe(finished);
      expect(processingRepositoryMock.findOne).toHaveBeenCalledOnce();
      expect(processingRepositoryMock.findOne).toHaveBeenCalledWith({
        id: finished.id,
        dataset_id: undefined,
        processor_id: undefined,
      });
    },
  );

  it("should read the run again every second and return as soon as it finishes", async () => {
    const processing_id = faker.string.uuid();
    const pending = buildRunState(PROCESSING_STATUS.PENDING, {
      id: processing_id,
    });
    const running = buildRunState(PROCESSING_STATUS.RUNNING, {
      id: processing_id,
    });
    const succeeded = buildRunState(PROCESSING_STATUS.SUCCEEDED, {
      id: processing_id,
    });
    readStatesInTurn([pending, running, succeeded]);

    const { outcome, promise } = startWaiting(processing_id, 90);

    await vi.advanceTimersByTimeAsync(999);
    expect(processingRepositoryMock.findOne).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(processingRepositoryMock.findOne).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(999);
    expect(outcome.settled).toBe(false);
    await vi.advanceTimersByTimeAsync(1);

    expect(outcome.settled).toBe(true);
    await expect(promise).resolves.toBe(succeeded);
    expect(processingRepositoryMock.findOne).toHaveBeenCalledTimes(3);
  });

  it("should return the latest state of a run still running when the timeout ends", async () => {
    const processing_id = faker.string.uuid();
    const states = [1, 2, 3, 4].map(() =>
      buildRunState(PROCESSING_STATUS.RUNNING, { id: processing_id }),
    );
    const latest = states[3];
    readStatesInTurn([...states]);

    const { outcome, promise } = startWaiting(processing_id, 3);

    await vi.advanceTimersByTimeAsync(2999);
    expect(outcome.settled).toBe(false);
    await vi.advanceTimersByTimeAsync(1);

    expect(outcome.settled).toBe(true);
    await expect(promise).resolves.toBe(latest);
    expect(processingRepositoryMock.findOne).toHaveBeenCalledTimes(4);
  });

  it("should wait a single second and read twice when the timeout is the minimum", async () => {
    const running = buildRunState(PROCESSING_STATUS.RUNNING);
    readStatesInTurn([running]);

    const { outcome, promise } = startWaiting(running.id, 1);

    await vi.advanceTimersByTimeAsync(999);
    expect(outcome.settled).toBe(false);
    await vi.advanceTimersByTimeAsync(1);

    expect(outcome.settled).toBe(true);
    await expect(promise).resolves.toBe(running);
    expect(processingRepositoryMock.findOne).toHaveBeenCalledTimes(2);
  });

  it.each([undefined, null])(
    "should wait 25 seconds when the timeout is %s",
    async timeout_seconds => {
      const pending = buildRunState(PROCESSING_STATUS.PENDING);
      readStatesInTurn([pending]);

      const { outcome, promise } = startWaiting(pending.id, timeout_seconds);

      await vi.advanceTimersByTimeAsync(24999);
      expect(outcome.settled).toBe(false);
      await vi.advanceTimersByTimeAsync(1);

      expect(outcome.settled).toBe(true);
      await expect(promise).resolves.toBe(pending);
      expect(processingRepositoryMock.findOne).toHaveBeenCalledTimes(26);
    },
  );

  it("should wait no longer than the time left when a read takes part of the last second", async () => {
    const running = buildRunState(PROCESSING_STATUS.RUNNING);
    let reads = 0;
    processingRepositoryMock.findOne.mockImplementation(() => {
      reads += 1;
      if (reads !== 2) return Promise.resolve(running);
      return new Promise(resolve => {
        setTimeout(() => resolve(running), 400);
      });
    });

    const { outcome, promise } = startWaiting(running.id, 2);

    await vi.advanceTimersByTimeAsync(1000);
    expect(reads).toBe(2);
    await vi.advanceTimersByTimeAsync(999);
    expect(outcome.settled).toBe(false);
    await vi.advanceTimersByTimeAsync(1);

    expect(outcome.settled).toBe(true);
    await expect(promise).resolves.toBe(running);
    expect(reads).toBe(3);
  });

  it.each([
    ["back", -60000],
    ["forward", 60000],
  ])(
    "should keep to the timeout when the wall clock steps %s during the wait",
    async (_direction, step) => {
      const running = buildRunState(PROCESSING_STATUS.RUNNING);
      readStatesInTurn([running]);

      const { outcome, promise } = startWaiting(running.id, 2);
      await vi.advanceTimersByTimeAsync(0);
      vi.setSystemTime(Date.now() + step);
      await vi.advanceTimersByTimeAsync(1999);
      const settledBeforeTimeout = outcome.settled;
      await vi.advanceTimersByTimeAsync(1);

      expect(settledBeforeTimeout).toBe(false);
      expect(outcome.settled).toBe(true);
      await expect(promise).resolves.toBe(running);
      expect(processingRepositoryMock.findOne).toHaveBeenCalledTimes(3);
    },
  );

  it("should throw at once when the run was not found", async () => {
    processingRepositoryMock.findOne.mockResolvedValue(null);

    await expect(() =>
      userProcessingWaitService.execute({
        user,
        processing_id: faker.string.uuid(),
        timeout_seconds: 90,
        language: "en",
      }),
    ).rejects.toThrowError(
      expect.objectContaining({
        key: "@processing_guard/PROCESSING_NOT_FOUND",
      }),
    );
    expect(processingRepositoryMock.findOne).toHaveBeenCalledOnce();
  });

  it("should throw at once when the run is private and belongs to another user", async () => {
    const othersRun = buildRunState(PROCESSING_STATUS.RUNNING, {
      user_id: faker.string.uuid(),
    });
    readStatesInTurn([othersRun]);

    await expect(() =>
      userProcessingWaitService.execute({
        user,
        processing_id: othersRun.id,
        timeout_seconds: 90,
        language: "en",
      }),
    ).rejects.toThrowError(
      expect.objectContaining({
        key: "@processing_guard/PROCESSOR_NOT_PUBLIC",
      }),
    );
    expect(processingRepositoryMock.findOne).toHaveBeenCalledOnce();
  });

  it("should stop waiting with the error when the run is deleted during the wait", async () => {
    const running = buildRunState(PROCESSING_STATUS.RUNNING);
    processingRepositoryMock.findOne
      .mockResolvedValueOnce(running)
      .mockResolvedValueOnce(null);

    const { promise } = startWaiting(running.id, 90);
    const rejection = expect(promise).rejects.toThrowError(
      expect.objectContaining({
        key: "@processing_guard/PROCESSING_NOT_FOUND",
      }),
    );
    await vi.advanceTimersByTimeAsync(1000);

    await rejection;
    expect(processingRepositoryMock.findOne).toHaveBeenCalledTimes(2);
  });

  describe("waits at once", () => {
    const otherUser = userFactory.build();
    const runningRun = buildRunState(PROCESSING_STATUS.RUNNING);
    const otherUsersRun = buildRunState(PROCESSING_STATUS.RUNNING, {
      user_id: otherUser.id,
    });
    const missingRunId = faker.string.uuid();

    const waitFor = (
      waiter: typeof user,
      processing_id: string,
      timeout_seconds: number,
    ) =>
      userProcessingWaitService.execute({
        user: waiter,
        processing_id,
        timeout_seconds,
        language: "en",
      });

    beforeEach(() => {
      const runs = new Map(
        [runningRun, otherUsersRun].map(run => [run.id, run]),
      );
      processingRepositoryMock.findOne.mockImplementation(
        async ({ id }) => runs.get(id!) ?? null,
      );
    });

    it("should refuse a sixth wait of one user while five run, before reading the run, and still let another user wait", async () => {
      const running = Array.from({ length: 5 }, () =>
        waitFor(user, runningRun.id, 2),
      );
      await vi.advanceTimersByTimeAsync(0);
      const readsBeforeSixth =
        processingRepositoryMock.findOne.mock.calls.length;

      const sixth = waitFor(user, runningRun.id, 2).then(
        () => "waited",
        error => error,
      );
      await vi.advanceTimersByTimeAsync(0);
      const readsAfterSixth =
        processingRepositoryMock.findOne.mock.calls.length;
      const othersWait = waitFor(otherUser, otherUsersRun.id, 2);
      await vi.advanceTimersByTimeAsync(2000);

      await expect(sixth).resolves.toMatchObject({
        key: "@user_processing_wait_service/TOO_MANY_WAITS",
        statusCode: 429,
      });
      expect(readsAfterSixth).toBe(readsBeforeSixth);
      await expect(Promise.all(running)).resolves.toEqual(
        Array(5).fill(runningRun),
      );
      await expect(othersWait).resolves.toBe(otherUsersRun);
    });

    it("should keep a user's count when a wait is refused, so after the five end exactly five more run and the next is refused", async () => {
      const keyOf = (outcome: Promise<unknown>) =>
        outcome.then(
          () => "waited",
          error => error.key,
        );
      const first = Array.from({ length: 5 }, () =>
        keyOf(waitFor(user, runningRun.id, 1)),
      );
      const refusedWhileFull = [
        keyOf(waitFor(user, runningRun.id, 1)),
        keyOf(waitFor(user, runningRun.id, 1)),
      ];
      await vi.advanceTimersByTimeAsync(1000);
      await Promise.all(first);

      const second = Array.from({ length: 6 }, () =>
        keyOf(waitFor(user, runningRun.id, 1)),
      );
      await vi.advanceTimersByTimeAsync(1000);

      await expect(Promise.all(refusedWhileFull)).resolves.toEqual([
        "@user_processing_wait_service/TOO_MANY_WAITS",
        "@user_processing_wait_service/TOO_MANY_WAITS",
      ]);
      await expect(Promise.all(second)).resolves.toEqual([
        ...Array(5).fill("waited"),
        "@user_processing_wait_service/TOO_MANY_WAITS",
      ]);
    });

    it("should give a user the slots back once their waits end", async () => {
      const first = Array.from({ length: 5 }, () =>
        waitFor(user, runningRun.id, 1),
      );
      await vi.advanceTimersByTimeAsync(1000);
      await Promise.all(first);

      const second = Array.from({ length: 5 }, () =>
        waitFor(user, runningRun.id, 1),
      );
      await vi.advanceTimersByTimeAsync(1000);

      await expect(Promise.all(second)).resolves.toEqual(
        Array(5).fill(runningRun),
      );
    });

    it("should give a user the slots back once their waits fail", async () => {
      const failing = Array.from({ length: 5 }, () =>
        waitFor(user, missingRunId, 1).catch(error => error.key),
      );
      await expect(Promise.all(failing)).resolves.toEqual(
        Array(5).fill("@processing_guard/PROCESSING_NOT_FOUND"),
      );

      const next = Array.from({ length: 5 }, () =>
        waitFor(user, runningRun.id, 1),
      );
      await vi.advanceTimersByTimeAsync(1000);

      await expect(Promise.all(next)).resolves.toEqual(
        Array(5).fill(runningRun),
      );
    });
  });
});
