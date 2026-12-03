import { inject, injectable } from "tsyringe";

// Error import
import { AppError } from "@shared/errors/AppError";

// Util import
import { isProcessingAvailableToWorker } from "../utils/isProcessingAvailableToWorker.util";

// Enum import
import { FILE_PROVIDER_STATUS } from "@modules/file/types/fileProviderStatus.enum";
import { PROCESSING_STATUS } from "@modules/processing/types/processingStatus.enum";

// Entity import
import { File } from "@modules/file/entities/file.entity";
import { Worker } from "../entities/worker.entity";

// Repository import
import { IProcessingRepository } from "@shared/container/repositories";

interface IRequest {
  worker: Worker;
  processing_id: string;
}

@injectable()
class WorkerHandleProcessingMetricsUploadFileService {
  constructor(
    @inject("ProcessingRepository")
    private processingRepository: IProcessingRepository,
  ) {}

  public async execute({ worker, processing_id }: IRequest): Promise<File> {
    const processing = await this.processingRepository.findOne({
      id: processing_id,
    });

    if (!isProcessingAvailableToWorker(processing, worker))
      throw new AppError({
        key: "@worker_handle_processing_metrics_upload_file_service/PROCESSING_NOT_FOUND",
        message: "Processing not found.",
      });

    if (!processing.metrics_file?.id)
      throw new AppError({
        key: "@worker_handle_processing_metrics_upload_file_service/METRICS_FILE_NOT_FOUND",
        message: "Metrics file not found.",
      });

    const file = await File.process(processing.metrics_file);

    if (!file.public_url || file.provider_status !== FILE_PROVIDER_STATUS.READY)
      throw new AppError({
        key: "@worker_handle_processing_metrics_upload_file_service/METRICS_NOT_AVAILABLE",
        message: "Metrics file not sent.",
      });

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

    if (!updatedProcessing?.metrics_file)
      throw new AppError({
        key: "@worker_handle_processing_metrics_upload_file_service/PROCESSING_UPDATE_FAILED",
        message: "Processing update failed.",
      });

    return updatedProcessing.metrics_file;
  }
}

export { WorkerHandleProcessingMetricsUploadFileService };
