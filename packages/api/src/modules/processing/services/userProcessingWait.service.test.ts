import { beforeEach, describe, expect, it } from "vitest";

// Util import
import { sleep } from "@shared/utils/sleep";

// Enum import
import { DATASET_VISIBILITY } from "@modules/dataset/types/datasetVisibility.enum";
import { PROCESSOR_VISIBILITY } from "@modules/processor/types/processorVisibility.enum";
import { PROCESSING_STATUS } from "../types/processingStatus.enum";
import { PROCESSING_VISIBILITY } from "../types/processingVisibility.enum";

// Factory import
import { datasetFactory } from "@modules/dataset/entities/factories/dataset.factory";
import { processorFactory } from "@modules/processor/entities/factories/processor.factory";
import { userFactory } from "@modules/user/entities/factories/user.factory";
import { processingFactory } from "../entities/factories/processing.factory";

// Target import
import { UserProcessingWaitService } from "./userProcessingWait.service";

describe("Service: UserProcessingWaitService", () => {
  let userProcessingWaitService: UserProcessingWaitService;

  const seedRun = async ({
    status,
    visibility = PROCESSING_VISIBILITY.PRIVATE,
    owned = true,
  }: {
    status: PROCESSING_STATUS;
    visibility?: PROCESSING_VISIBILITY;
    owned?: boolean;
  }) => {
    const user = await userFactory.create();
    const owner = owned ? user : await userFactory.create();
    const dataset = await datasetFactory.create({
      visibility: DATASET_VISIBILITY.PUBLIC,
    });
    const processor = await processorFactory.create({
      visibility: PROCESSOR_VISIBILITY.PUBLIC,
    });
    const processing = await processingFactory.create(
      { status, visibility },
      { associations: { user: owner, dataset, processor } },
    );

    return { user, processing };
  };

  beforeEach(context => {
    userProcessingWaitService = context.container.resolve(
      UserProcessingWaitService,
    );
  });

  it("should return a run that already finished at once", async () => {
    const { user, processing } = await seedRun({
      status: PROCESSING_STATUS.SUCCEEDED,
    });
    const startedAt = performance.now();

    const response = await userProcessingWaitService.execute({
      user,
      processing_id: processing.id,
      timeout_seconds: 90,
      language: "en",
    });

    expect(performance.now() - startedAt).toBeLessThan(10000);
    expect(response).toMatchObject({
      id: processing.id,
      status: PROCESSING_STATUS.SUCCEEDED,
    });
  });

  it("should return the run as soon as it finishes during the wait", async context => {
    const { user, processing } = await seedRun({
      status: PROCESSING_STATUS.RUNNING,
    });
    const startedAt = performance.now();

    const waiting = userProcessingWaitService.execute({
      user,
      processing_id: processing.id,
      timeout_seconds: 10,
      language: "en",
    });
    await sleep(1500);
    await context.repositories.ProcessingRepository.updateOne(
      { id: processing.id },
      { status: PROCESSING_STATUS.FAILED },
    );
    const response = await waiting;

    expect(performance.now() - startedAt).toBeLessThan(4000);
    expect(response).toMatchObject({
      id: processing.id,
      status: PROCESSING_STATUS.FAILED,
    });
  });

  it("should return the current state of a run still running when the timeout ends", async () => {
    const { user, processing } = await seedRun({
      status: PROCESSING_STATUS.RUNNING,
    });
    const startedAt = performance.now();

    const response = await userProcessingWaitService.execute({
      user,
      processing_id: processing.id,
      timeout_seconds: 2,
      language: "en",
    });

    expect(performance.now() - startedAt).toBeGreaterThanOrEqual(2000);
    expect(performance.now() - startedAt).toBeLessThan(4000);
    expect(response).toMatchObject({
      id: processing.id,
      status: PROCESSING_STATUS.RUNNING,
    });
  });

  it("should return another user's PUBLIC run", async () => {
    const { user, processing } = await seedRun({
      status: PROCESSING_STATUS.CANCELLED,
      visibility: PROCESSING_VISIBILITY.PUBLIC,
      owned: false,
    });

    const response = await userProcessingWaitService.execute({
      user,
      processing_id: processing.id,
      timeout_seconds: 90,
      language: "en",
    });

    expect(response).toMatchObject({
      id: processing.id,
      status: PROCESSING_STATUS.CANCELLED,
    });
  });

  it("should throw when the run is private and belongs to another user", async () => {
    const { user, processing } = await seedRun({
      status: PROCESSING_STATUS.RUNNING,
      owned: false,
    });

    await expect(() =>
      userProcessingWaitService.execute({
        user,
        processing_id: processing.id,
        timeout_seconds: 90,
        language: "en",
      }),
    ).rejects.toThrowError(
      expect.objectContaining({
        key: "@processing_guard/PROCESSOR_NOT_PUBLIC",
      }),
    );
  });
});
