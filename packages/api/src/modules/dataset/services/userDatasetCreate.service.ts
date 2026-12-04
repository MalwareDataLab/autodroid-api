import { inject, injectable } from "tsyringe";

// i18n import
import { i18n } from "@shared/i18n";

// Error import
import { AppError } from "@shared/errors/AppError";

// Provider import
import { IStorageProvider } from "@shared/container/providers/StorageProvider/models/IStorage.provider";

// Util import
import { isValidCommaSeparatedString } from "@shared/utils/isValidCommaSeparatedString";

// Constant import
import { DATASET_MAX_FILE_SIZE } from "../constants/datasetMaxFileSize.constant";

// Enum import
import { FILE_TYPE } from "@modules/file/types/fileType.enum";
import { DATASET_VISIBILITY } from "../types/datasetVisibility.enum";

// DTO import
import { IParsedUserAgentInfoDTO } from "@shared/container/providers/UserAgentInfoProvider/types/IParsedUserAgentInfo.dto";

// Entity import
import { Dataset } from "@modules/dataset/entities/dataset.entity";
import { User } from "@modules/user/entities/user.entity";

// Schema import
import { UserDatasetCreateSchema } from "../schemas/userDataset.schema";

// Repository import
import { IDatasetRepository } from "@modules/dataset/repositories/IDataset.repository";
import { IProcessorRepository } from "@shared/container/repositories";

interface IRequest {
  data: UserDatasetCreateSchema;

  user: User;
  agent_info?: IParsedUserAgentInfoDTO;
  language: string;
}

@injectable()
class UserDatasetCreateService {
  constructor(
    @inject("DatasetRepository")
    private datasetRepository: IDatasetRepository,

    @inject("ProcessorRepository")
    private processorRepository: IProcessorRepository,

    @inject("StorageProvider")
    private storageProvider: IStorageProvider,
  ) {}

  public async execute({
    data,
    user,
    agent_info,
    language,
  }: IRequest): Promise<Dataset> {
    const t = await i18n(language);

    if (!!data.description && typeof data.description !== "string")
      throw new AppError({
        key: "@user_dataset_create_service/INVALID_DESCRIPTION",
        message: t(
          "@user_dataset_create_service/INVALID_DESCRIPTION",
          "Invalid description.",
        ),
      });

    if (!!data.tags && !isValidCommaSeparatedString(data.tags))
      throw new AppError({
        key: "@user_dataset_create_service/TAGS_NOT_PROVIDED",
        message: t(
          "@user_dataset_create_service/TAGS_NOT_PROVIDED",
          "Tags must be a comma-separated list.",
        ),
      });

    if (data.size > DATASET_MAX_FILE_SIZE)
      throw new AppError({
        key: "@user_dataset_create_service/FILE_TOO_LARGE",
        message: t(
          "@user_dataset_create_service/FILE_TOO_LARGE",
          "The file is larger than the {{ limit }} MB limit.",
          { limit: DATASET_MAX_FILE_SIZE / 1024 / 1024 },
        ),
      });

    const acceptedMimeTypes =
      await this.processorRepository.getAllowedMimeTypes();

    if (!acceptedMimeTypes.includes(data.mime_type.toString()))
      throw new AppError({
        key: "@user_dataset_create_service/MIME_TYPE_NOT_ACCEPTED_BY_ANY_PROCESSOR",
        message: t(
          "@user_dataset_create_service/MIME_TYPE_NOT_ACCEPTED_BY_ANY_PROCESSOR",
          "The file type is not accepted by any processor.",
        ),
      });

    const file = await this.storageProvider.generateUploadSignedUrl({
      filename: data.filename,
      mimeType: data.mime_type,
      fileType: FILE_TYPE.DATASET,
      size: data.size,
      md5Hash: data.md5_hash,

      cloudDirDestination: "datasets",
      allowPublicAccess: true,

      user,
      agentInfo: agent_info,
      language,
    });

    const dataset = await this.datasetRepository.createOne({
      user_id: user.id,
      file_id: file.id,

      description: data.description ? String(data.description).trim() : null,
      tags: data.tags
        ? String(data.tags)
            .split(",")
            .map(tag => tag.trim())
            .join(",")
        : null,

      visibility: DATASET_VISIBILITY.PRIVATE,
    });

    return dataset;
  }
}

export { UserDatasetCreateService };
