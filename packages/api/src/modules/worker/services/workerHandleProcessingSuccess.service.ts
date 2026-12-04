import { inject, injectable } from "tsyringe";

// Error import
import { AppError } from "@shared/errors/AppError";

// Provider import
import { IJobProvider } from "@shared/container/providers/JobProvider/models/IJob.provider";

// Util import
import { isProcessingAvailableToWorker } from "../utils/isProcessingAvailableToWorker.util";

// Enum import
import { FILE_PROVIDER_STATUS } from "@modules/file/types/fileProviderStatus.enum";
import { PROCESSING_STATUS } from "@modules/processing/types/processingStatus.enum";

// Entity import
import { File } from "@modules/file/entities/file.entity";
import { Processing } from "@modules/processing/entities/processing.entity";
import { Worker } from "../entities/worker.entity";

// Repository import
import { IProcessingRepository } from "@shared/container/repositories";

// Service import
import { ProcessingReportStatusService } from "@modules/processing/services/processingReportStatus.service";

interface IRequest {
  worker: Worker;
  processing_id: string;
}

@injectable()
class WorkerHandleProcessingSuccessService {
  private processingReportStatusService: ProcessingReportStatusService;

  constructor(
    @inject("ProcessingRepository")
    private processingRepository: IProcessingRepository,

    @inject("JobProvider")
    private jobProvider: IJobProvider,
  ) {
    this.processingReportStatusService = new ProcessingReportStatusService(
      this.processingRepository,
      this.jobProvider,
    );
  }

  public async execute({
    worker,
    processing_id,
  }: IRequest): Promise<Processing> {
    const processing = await this.processingRepository.findOne({
      id: processing_id,
    });

    if (!isProcessingAvailableToWorker(processing, worker))
      throw new AppError({
        key: "@worker_handle_processing_success_service/PROCESSING_NOT_FOUND",
        message: "Processing not found.",
      });

    const hasResultFile = !!processing.result_file?.id;
    const hasMetricsFile = !!processing.metrics_file?.id;

    if (!hasResultFile && !hasMetricsFile)
      throw new AppError({
        key: "@worker_handle_processing_success_service/NO_OUTPUT_FILES_FOUND",
        message: "No output files found.",
      });

    const filesToValidate = [
      ...(processing.result_file ? [processing.result_file] : []),
      ...(processing.metrics_file ? [processing.metrics_file] : []),
    ];

    const files = await Promise.all(
      filesToValidate.map(file => File.process(file)),
    );

    files.forEach(file => {
      if (
        !file.public_url ||
        file.provider_status !== FILE_PROVIDER_STATUS.READY
      )
        throw new AppError({
          key: "@worker_handle_processing_success_service/FILE_NOT_AVAILABLE",
          message: "Some of the required files are not available.",
        });
    });

    const updatedProcessing =
      await this.processingRepository.updateOneForWorker(
        { id: processing_id, worker_id: worker.id, status: processing.status },
        {
          verified_at: new Date(),
          started_at: processing.started_at || new Date(),
          finished_at: new Date(),

          worker_id: worker.id,
          status: PROCESSING_STATUS.SUCCEEDED,
          ...(processing.status !== PROCESSING_STATUS.SUCCEEDED && {
            reported_at: null,
          }),
        },
      );

    if (!updatedProcessing)
      throw new AppError({
        key: "@worker_handle_processing_success_service/PROCESSING_UPDATE_FAILED",
        message: "Processing update failed.",
      });

    await this.processingReportStatusService.execute({
      processing_id: updatedProcessing.id,
    });

    return updatedProcessing;
  }
}

export { WorkerHandleProcessingSuccessService };
