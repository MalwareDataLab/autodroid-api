import { inject, injectable } from "tsyringe";

// Error import
import { AppError } from "@shared/errors/AppError";

// Util import
import { isProcessingSucceededAndComplete } from "@modules/processing/utils/isProcessingSucceededAndComplete.util";
import { isProcessingAvailableToWorker } from "../utils/isProcessingAvailableToWorker.util";

// Enum import
import { PROCESSING_STATUS } from "@modules/processing/types/processingStatus.enum";

// Entity import
import { Processing } from "@modules/processing/entities/processing.entity";
import { Worker } from "../entities/worker.entity";

// Repository import
import { IProcessingRepository } from "@shared/container/repositories";

interface IRequest {
  worker: Worker;
  processing_id: string;
}

@injectable()
class WorkerHandleProcessingProgressService {
  constructor(
    @inject("ProcessingRepository")
    private processingRepository: IProcessingRepository,
  ) {}

  public async execute({
    worker,
    processing_id,
  }: IRequest): Promise<Processing> {
    const processing = await this.processingRepository.findOne({
      id: processing_id,
    });

    if (!isProcessingAvailableToWorker(processing, worker))
      throw new AppError({
        key: "@worker_handle_processing_progress_service/PROCESSING_NOT_FOUND",
        message: "Processing not found.",
      });

    if (isProcessingSucceededAndComplete(processing)) return processing;

    const updatedProcessing =
      await this.processingRepository.updateOneForWorker(
        { id: processing_id, worker_id: worker.id, status: processing.status },
        {
          verified_at: new Date(),
          started_at: processing.started_at || new Date(),
          finished_at: null,

          worker_id: worker.id,
          status: PROCESSING_STATUS.RUNNING,
        },
      );

    if (!updatedProcessing)
      throw new AppError({
        key: "@worker_handle_processing_progress_service/PROCESSING_UPDATE_FAILED",
        message: "Processing update failed.",
      });

    return updatedProcessing;
  }
}

export { WorkerHandleProcessingProgressService };
