import { faker } from "@faker-js/faker";
import { beforeEach, describe, it, expect, vi } from "vitest";

// Provider import
import { IJobProvider } from "@shared/container/providers/JobProvider/models/IJob.provider";

// Enum import
import { PROCESSING_STATUS } from "@modules/processing/types/processingStatus.enum";

// Repository import
import { IProcessingRepository } from "../repositories/IProcessing.repository";

// Factory import
import { userFactory } from "@modules/user/entities/factories/user.factory";
import { processingFactory } from "../entities/factories/processing.factory";

// Target import
import { ProcessingReportStatusService } from "./processingReportStatus.service";

describe("Service: ProcessingReportStatusService", () => {
  let processingReportStatusService: ProcessingReportStatusService;
  let jobProviderAdd: ReturnType<typeof vi.fn>;

  beforeEach(context => {
    jobProviderAdd = vi.fn().mockResolvedValue(undefined);
    context.container.registerInstance<IJobProvider>("JobProvider", {
      initialization: Promise.resolve(),
      add: jobProviderAdd,
      close: async () => undefined,
    });

    processingReportStatusService = context.container.resolve(
      ProcessingReportStatusService,
    );
  });

  it("should throw when the processing was not found", async () => {
    await expect(() =>
      processingReportStatusService.execute({
        processing_id: faker.string.uuid(),
      }),
    ).rejects.toThrowError(
      expect.objectContaining({
        key: "@processing_report_status_service/PROCESSING_NOT_FOUND",
      }),
    );
  });

  it("should return without sending a notification when already reported", async () => {
    const user = await userFactory.create({ notifications_enabled: true });
    const processing = await processingFactory.create(
      {
        status: PROCESSING_STATUS.SUCCEEDED,
        reported_at: faker.date.recent(),
      },
      { associations: { user } },
    );

    await processingReportStatusService.execute({
      processing_id: processing.id,
    });

    expect(jobProviderAdd).not.toHaveBeenCalled();
  });

  it("should return without sending a notification when notifications are disabled", async () => {
    const user = await userFactory.create({ notifications_enabled: false });
    const processing = await processingFactory.create(
      {
        status: PROCESSING_STATUS.SUCCEEDED,
        reported_at: null,
      },
      { associations: { user } },
    );

    await processingReportStatusService.execute({
      processing_id: processing.id,
    });

    expect(jobProviderAdd).not.toHaveBeenCalled();
  });

  it("should send a success notification when the processing succeeded", async () => {
    const user = await userFactory.create({
      notifications_enabled: true,
      language: "en",
    });
    const processing = await processingFactory.create(
      {
        status: PROCESSING_STATUS.SUCCEEDED,
        reported_at: null,
      },
      { associations: { user } },
    );

    await processingReportStatusService.execute({
      processing_id: processing.id,
    });

    expect(jobProviderAdd).toHaveBeenCalledWith(
      "SendEmailNotificationJob",
      expect.objectContaining({
        to: [{ email: user.email, name: user.name }],
        template: expect.objectContaining({
          type: "processingResult",
          variables: expect.objectContaining({
            processing_id: processing.id,
          }),
        }),
      }),
    );
  });

  it("should send a failure notification when the processing did not succeed", async () => {
    const user = await userFactory.create({
      notifications_enabled: true,
      language: "en",
    });
    const processing = await processingFactory.create(
      {
        status: PROCESSING_STATUS.FAILED,
        reported_at: null,
      },
      { associations: { user } },
    );

    await processingReportStatusService.execute({
      processing_id: processing.id,
    });

    expect(jobProviderAdd).toHaveBeenCalledOnce();
    const [, payload] = jobProviderAdd.mock.calls[0];
    expect(payload.subject).not.toMatch(/sucesso|success/i);
  });

  it("should record the report and send the notification only once when the result is reported twice", async context => {
    const processingRepository: IProcessingRepository =
      context.container.resolve("ProcessingRepository");
    const user = await userFactory.create({ notifications_enabled: true });
    const processing = await processingFactory.create(
      {
        status: PROCESSING_STATUS.SUCCEEDED,
        reported_at: null,
      },
      { associations: { user } },
    );

    await processingReportStatusService.execute({
      processing_id: processing.id,
    });
    await processingReportStatusService.execute({
      processing_id: processing.id,
    });

    expect(jobProviderAdd).toHaveBeenCalledOnce();
    const reportedProcessing = await processingRepository.findOne({
      id: processing.id,
    });
    expect(reportedProcessing?.reported_at).toBeInstanceOf(Date);
  });

  it("should answer and keep the processing reported when queueing the notification fails", async context => {
    const processingRepository: IProcessingRepository =
      context.container.resolve("ProcessingRepository");
    const user = await userFactory.create({ notifications_enabled: true });
    const processing = await processingFactory.create(
      { status: PROCESSING_STATUS.FAILED, reported_at: null },
      { associations: { user } },
    );
    jobProviderAdd.mockRejectedValueOnce(new Error("redis unavailable"));

    await expect(
      processingReportStatusService.execute({ processing_id: processing.id }),
    ).resolves.toBeUndefined();

    expect(jobProviderAdd).toHaveBeenCalledOnce();
    const reportedProcessing = await processingRepository.findOne({
      id: processing.id,
    });
    expect(reportedProcessing?.reported_at).toBeInstanceOf(Date);
  });

  it("should send the notification only once when the result is reported twice at the same time", async () => {
    const user = await userFactory.create({ notifications_enabled: true });
    const processing = await processingFactory.create(
      {
        status: PROCESSING_STATUS.SUCCEEDED,
        reported_at: null,
      },
      { associations: { user } },
    );

    await Promise.all([
      processingReportStatusService.execute({ processing_id: processing.id }),
      processingReportStatusService.execute({ processing_id: processing.id }),
      processingReportStatusService.execute({ processing_id: processing.id }),
    ]);

    expect(jobProviderAdd).toHaveBeenCalledOnce();
  });
});
