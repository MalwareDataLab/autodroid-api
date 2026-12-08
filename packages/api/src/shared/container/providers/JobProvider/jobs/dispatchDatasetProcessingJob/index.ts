import { DoneCallback, Job } from "bull";
import { injectable, container } from "tsyringe";

// Error import
import { AppError } from "@shared/errors/AppError";

// Provider import
import { IDatasetProcessorProvider } from "@shared/container/providers/DatasetProcessorProvider/models/IDatasetProcessor.provider";

// Type import
import { IJob } from "@shared/container/providers/JobProvider/types/IJob";

// DTO import
import {
  IJobOptionsDTO,
  IQueueOptionsDTO,
} from "../../types/IAddJobOptions.dto";

// Service import
import { ProcessingHandleFailureService } from "@modules/processing/services/processingHandleFailure.service";

type IDispatchDatasetProcessingJob = {
  processing_ids: string[];
};

@injectable()
class DispatchDatasetProcessingJob implements IJob {
  public readonly name = "DispatchDatasetProcessingJob";
  public readonly concurrency = 1;

  public readonly jobOptions = {
    attempts: 17280,
    backoff: {
      type: "fixed",
      delay: 5 * 1000,
    },
    stackTraceLimit: 1,
  } satisfies IJobOptionsDTO;
  public readonly queueOptions: IQueueOptionsDTO = {
    guardInterval: 1000,
    retryProcessDelay: 1000,
  };

  constructor() {}

  public async handle(
    job: Job<IDispatchDatasetProcessingJob>,
    done: DoneCallback,
  ): Promise<void> {
    const { processing_ids } = job.data;
    try {
      const datasetProcessorProvider =
        container.resolve<IDatasetProcessorProvider>(
          "DatasetProcessorProvider",
        );
      const processing =
        await datasetProcessorProvider.dispatchNotStartedProcesses({
          processing_ids,
        });

      const processingHandleFailureService = container.resolve(
        ProcessingHandleFailureService,
      );

      await Promise.all(
        processing.rejected.map(({ processing: rejectedProcessing, message }) =>
          processingHandleFailureService.execute({
            processing_ids: [rejectedProcessing.id],
            message,
          }),
        ),
      );

      done(
        null,
        `Dispatched ${processing.dispatched.length} processes, ${processing.failed.length} failed, ${processing.skipped.length} skipped and ${processing.rejected.length} rejected.`,
      );
    } catch (error: any) {
      done(
        new AppError({
          key: "@dispatch_dataset_processing_job/ERROR",
          message: processing_ids.length
            ? `Unable to dispatch processes originated from ${processing_ids[0]}${processing_ids.length > 1 ? ` and ${processing_ids.length - 1}` : ""}. ${error.message}`
            : `Unable to dispatch the pending processes. ${error.message}`,
        }),
      );
    }
  }

  public async onFailed(
    job: Job<IDispatchDatasetProcessingJob>,
    err: Error,
  ): Promise<void> {
    const { processing_ids } = job.data;

    if (job.attemptsMade >= this.jobOptions.attempts) {
      const processingHandleFailureService = container.resolve(
        ProcessingHandleFailureService,
      );

      await processingHandleFailureService.execute({
        processing_ids,
        message: `Fail to dispatch processing ${processing_ids[0]}${processing_ids.length > 1 ? ` and ${processing_ids.length - 1} more` : ""} after ${job.attemptsMade} attempts. ${err.message}`,
      });
    }
  }
}

export type { IDispatchDatasetProcessingJob };
export { DispatchDatasetProcessingJob };
