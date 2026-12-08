import { inject, injectable } from "tsyringe";

// i18n import
import { i18n } from "@shared/i18n";

// Error import
import { AppError } from "@shared/errors/AppError";

// Util import
import { sleep } from "@shared/utils/sleep";

// Constant import
import {
  PROCESSING_WAIT_DEFAULT_TIMEOUT_SECONDS,
  PROCESSING_WAIT_FINISHED_STATUSES,
  PROCESSING_WAIT_MAX_ACTIVE_PER_USER,
  PROCESSING_WAIT_READ_INTERVAL_MS,
} from "../constants/processingWait.constant";

// Entity import
import { User } from "@modules/user/entities/user.entity";
import { Processing } from "../entities/processing.entity";

// Repository import
import { IProcessingRepository } from "@modules/processing/repositories/IProcessing.repository";
import {
  IDatasetRepository,
  IProcessorRepository,
} from "@shared/container/repositories";

// Service import
import { UserProcessingShowService } from "./userProcessingShow.service";

interface IRequest {
  user: User;

  processing_id: string;
  timeout_seconds?: number | null;

  language: string;
}

const activeWaitsByUserId = new Map<string, number>();

@injectable()
class UserProcessingWaitService {
  private userProcessingShowService: UserProcessingShowService;

  constructor(
    @inject("ProcessingRepository")
    private processingRepository: IProcessingRepository,

    @inject("DatasetRepository")
    private datasetRepository: IDatasetRepository,

    @inject("ProcessorRepository")
    private processorRepository: IProcessorRepository,
  ) {
    this.userProcessingShowService = new UserProcessingShowService(
      this.processingRepository,
      this.datasetRepository,
      this.processorRepository,
    );
  }

  public async execute({
    user,

    processing_id,
    timeout_seconds,

    language,
  }: IRequest): Promise<Processing> {
    const activeWaits = activeWaitsByUserId.get(user.id) ?? 0;
    if (activeWaits >= PROCESSING_WAIT_MAX_ACTIVE_PER_USER) {
      const t = await i18n(language);
      throw new AppError({
        key: "@user_processing_wait_service/TOO_MANY_WAITS",
        message: t(
          "@user_processing_wait_service/TOO_MANY_WAITS",
          "You are already waiting for {{ limit }} processing runs. Wait until one of them returns, then try again.",
          { limit: PROCESSING_WAIT_MAX_ACTIVE_PER_USER },
        ),
        statusCode: 429,
      });
    }
    activeWaitsByUserId.set(user.id, activeWaits + 1);

    const deadline =
      performance.now() +
      (timeout_seconds ?? PROCESSING_WAIT_DEFAULT_TIMEOUT_SECONDS) * 1000;

    const readUntilFinishedOrDeadline = async (): Promise<Processing> => {
      const processing = await this.userProcessingShowService.execute({
        user,
        processing_id,
        language,
      });

      const timeLeft = deadline - performance.now();
      if (
        PROCESSING_WAIT_FINISHED_STATUSES.includes(processing.status) ||
        timeLeft <= 0
      )
        return processing;

      await sleep(Math.min(PROCESSING_WAIT_READ_INTERVAL_MS, timeLeft));
      return readUntilFinishedOrDeadline();
    };

    try {
      return await readUntilFinishedOrDeadline();
    } finally {
      const remainingWaits = activeWaitsByUserId.get(user.id)! - 1;
      if (remainingWaits === 0) activeWaitsByUserId.delete(user.id);
      else activeWaitsByUserId.set(user.id, remainingWaits);
    }
  }
}

export { UserProcessingWaitService };
