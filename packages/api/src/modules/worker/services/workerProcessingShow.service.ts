import { inject, injectable } from "tsyringe";

// Error import
import { AppError } from "@shared/errors/AppError";

// Util import
import { isProcessingAvailableToWorker } from "../utils/isProcessingAvailableToWorker.util";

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
class WorkerProcessingShowService {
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
        key: "@worker_processing_show_service/PROCESSING_NOT_FOUND",
        message: "Processing not found.",
      });

    return processing;
  }
}

export { WorkerProcessingShowService };
