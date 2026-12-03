import {
  Bucket,
  File as GoogleCloudFile,
  Storage,
} from "@google-cloud/storage";
import { addDays, addMilliseconds, isAfter, isBefore } from "date-fns";
import { inject, injectable } from "tsyringe";

// i18n import
import { i18n, TFunction } from "@shared/i18n";

// Configuration import
import { getEnvConfig } from "@config/env";
import { getGoogleStorageProviderConfig } from "@config/google";
import { getMillisecondConfig } from "@config/millisecond";

// Error import
import { AppError } from "@shared/errors/AppError";

// Provider import
import { IStorageProvider } from "../../models/IStorage.provider";

// Util import
import { DateUtils } from "@shared/utils/dateUtils";
import { executeAction } from "@shared/utils/executeAction";
import { generateRandomFilename } from "@shared/utils/generateRandomFilename";
import { getFileExtensionFromFilename } from "@shared/utils/getFileExtensionFromFilename";
import { isValidMimeTypeExtension } from "@shared/utils/isValidMimeTypeExtension";

// Enum import
import { FILE_PROVIDER_STATUS } from "@modules/file/types/fileProviderStatus.enum";
import { FILE_TYPE } from "@modules/file/types/fileType.enum";
import { MIME_TYPE } from "@modules/file/types/mimeType.enum";
import { STORAGE_PROVIDER } from "@modules/file/types/storageProvider.enum";

// DTO import
import { IRefreshFileDTO } from "../../types/IRefreshFile.dto";
import { IRemoveFileByNameDTO } from "../../types/IRemoveFile.dto";
import { IGenerateUploadSignedUrlRequestParamsDTO } from "../../types/IUploadFile.dto";
import { IGoogleStorageProviderConfigurationDTO } from "./types/IGoogleStorageProvider.dto";

// Entity import
import { File } from "@modules/file/entities/file.entity";

// Repository import
import { IFileRepository } from "@shared/container/repositories";

@injectable()
class GoogleStorageProvider implements IStorageProvider {
  public readonly provider_code = STORAGE_PROVIDER.GOOGLE_CLOUD_STORAGE;
  public readonly initialization: Promise<void>;
  protected readonly configuration: IGoogleStorageProviderConfigurationDTO;

  private provider: Storage;
  private bucket: Bucket;

  constructor(
    @inject("FileRepository")
    private fileRepository: IFileRepository,
  ) {
    const googleStorageProviderConfig = getGoogleStorageProviderConfig();

    this.configuration = {
      project_id: googleStorageProviderConfig.project_id,
      client_email: googleStorageProviderConfig.client_email,
      bucket_name: googleStorageProviderConfig.bucket_name,
      private_key: googleStorageProviderConfig.private_key,
    };

    this.initialization = executeAction({
      action: () => this.getProvider({ language: "en" }),
      actionName: "Google storage provider init",
      retryDelay: 30 * 1000, // 30 seconds
      logging: true,
    });
  }

  private async getProvider(params: { language?: string }): Promise<{
    provider: Storage;
    bucket: Bucket;
    t: TFunction;
  }> {
    const { language } = params;

    const t = await i18n(language);

    if (!this.provider || !this.bucket) {
      if (
        !this.configuration.project_id ||
        !this.configuration.client_email ||
        !this.configuration.private_key ||
        !this.configuration.bucket_name
      )
        throw new AppError({
          key: "@google_storage_provider_get_provider/INVALID_CONFIGURATION",
          message: t(
            "@google_storage_provider_get_provider/INVALID_CONFIGURATION",
            "Invalid environment variables.",
          ),
        });

      this.provider = new Storage({
        projectId: this.configuration.project_id,
        credentials: {
          client_email: this.configuration.client_email,
          private_key: this.configuration.private_key,
        },
      });

      try {
        const bucket = this.provider.bucket(this.configuration.bucket_name);
        const exists = await bucket.exists();
        if (!exists[0]) throw new Error();
        const [metadata] = await bucket.getMetadata();
        if (
          !metadata.cors ||
          metadata.cors.length === 0 ||
          !metadata.cors.some(cors => cors.origin?.includes("*"))
        ) {
          await bucket.setCorsConfiguration([
            {
              maxAgeSeconds: 3600,
              method: ["GET", "HEAD", "PUT", "POST", "DELETE"],
              origin: ["*"],
              responseHeader: ["*"],
            },
          ]);
        }
      } catch (error) {
        throw new AppError({
          key: "@google_storage_provider_get_provider/BUCKET_NOT_FOUND",
          message: t(
            "@google_storage_provider_get_provider/BUCKET_NOT_FOUND",
            "Bucket not found.",
          ),
          statusCode: 500,
          debug: {
            code: this.provider_code,
            configuration: {
              project_id: this.configuration.project_id,
              client_email: this.configuration.client_email,
              bucket_name: this.configuration.bucket_name,
            },
          },
        });
      }

      this.bucket = this.provider.bucket(this.configuration.bucket_name);
    }

    return {
      provider: this.provider,
      bucket: this.bucket,
      t,
    };
  }

  public async generateUploadSignedUrl(
    params: IGenerateUploadSignedUrlRequestParamsDTO,
  ): Promise<File> {
    const {
      filename,
      size,
      mimeType,
      fileType,
      md5Hash,
      allowPublicAccess,
      cloudDirDestination,
      agentInfo,
      language,
    } = params;

    const { bucket, t } = await this.getProvider({
      language,
    });

    if (
      !cloudDirDestination ||
      cloudDirDestination.includes("/") ||
      cloudDirDestination.includes("\\")
    )
      throw new AppError({
        key: "@google_storage_provider_generate_upload_signed_url/INVALID_CLOUD_DIRECTORY",
        message: t(
          "@google_storage_provider_generate_upload_signed_url/INVALID_CLOUD_DIRECTORY",
          "Invalid cloud directory.",
        ),
        statusCode: 500,
      });

    if (!filename)
      throw new AppError({
        key: "@google_storage_provider_generate_upload_signed_url/MISSING_FILENAME",
        message: t(
          "@google_storage_provider_generate_upload_signed_url/MISSING_FILENAME",
          "Missing filename.",
        ),
      });

    const extension = getFileExtensionFromFilename(filename);

    if (!extension)
      throw new AppError({
        key: "@google_storage_provider_generate_upload_signed_url/MISSING_EXTENSION",
        message: t(
          "@google_storage_provider_generate_upload_signed_url/MISSING_EXTENSION",
          "Missing extension.",
        ),
      });

    if (!Object.values(MIME_TYPE).includes(mimeType))
      throw new AppError({
        key: "@google_storage_provider_generate_upload_signed_url/INVALID_MIME_TYPE",
        message: t(
          "@google_storage_provider_generate_upload_signed_url/INVALID_MIME_TYPE",
          "Invalid mime type.",
        ),
      });

    if (
      !isValidMimeTypeExtension({
        mimeType,
        extension,
      })
    )
      throw new AppError({
        key: "@google_storage_provider_generate_upload_signed_url/INVALID_MIME_TYPE_EXTENSION",
        message: t(
          "@google_storage_provider_generate_upload_signed_url/INVALID_MIME_TYPE_EXTENSION",
          "Invalid file extension for this mime type.",
        ),
      });

    if (!Object.values(FILE_TYPE).includes(fileType))
      throw new AppError({
        key: "@google_storage_provider_generate_upload_signed_url/INVALID_FILE_TYPE",
        message: t(
          "@google_storage_provider_generate_upload_signed_url/INVALID_FILE_TYPE",
          "Invalid file type.",
        ),
      });

    const destinationFilename = generateRandomFilename(filename);
    const destinationFilePath = `${
      getEnvConfig().NODE_ENV
    }/${cloudDirDestination}/${destinationFilename}`;

    const [exists] = await bucket.file(destinationFilePath).exists();

    if (exists)
      throw new AppError({
        key: "@google_storage_provider_generate_upload_signed_url/FILE_ALREADY_EXISTS",
        message: t(
          "@google_storage_provider_generate_upload_signed_url/FILE_ALREADY_EXISTS",
          "File already exists.",
        ),
        statusCode: 409,
      });

    const uploadSignedUrlExpirationDate = addMilliseconds(
      new Date(),
      getMillisecondConfig().STORAGE_PROVIDER_PUBLIC_WRITE_URL_EXPIRATION,
    );

    const md5Base64 = Buffer.from(md5Hash, "hex").toString("base64");

    try {
      const [url] = await bucket.file(destinationFilePath).getSignedUrl({
        version: "v4",
        action: "write",
        expires: uploadSignedUrlExpirationDate,
        contentType: mimeType,
        // contentMd5: md5Base64,
      });

      const file = await this.fileRepository.createOne({
        filename: destinationFilename,
        size,
        mime_type: mimeType,
        md5_hash: md5Base64,

        allow_public_access: allowPublicAccess,

        storage_provider: this.provider_code,
        provider_path: destinationFilePath,
        provider_verified_at: null,

        payload: {
          agentInfo,
        },

        upload_url: url,
        upload_url_expires_at: uploadSignedUrlExpirationDate,

        public_url: null,
        public_url_expires_at: null,

        type: fileType,
        provider_status: FILE_PROVIDER_STATUS.PENDING,
      });

      return file;
    } catch (err) {
      throw new AppError({
        key: "@google_storage_provider_generate_upload_signed_url/ERROR",
        message: t(
          "@google_storage_provider_generate_upload_signed_url/ERROR",
          "Error while generating upload URL.",
        ),
        debug: { error: err },
        statusCode: 500,
      });
    }
  }

  private async isUploadAsDeclared({
    cloudFile,
    file,
  }: {
    cloudFile: GoogleCloudFile;
    file: File;
  }): Promise<boolean> {
    if (!file.upload_url) return true;

    const [metadata] = await cloudFile.getMetadata();

    return (
      Number(metadata.size) === file.size && metadata.md5Hash === file.md5_hash
    );
  }

  public async refreshFile(params: IRefreshFileDTO): Promise<File> {
    const { file, customPublicUrlExpirationDate, language } = params;
    const { bucket, t } = await this.getProvider({
      language: language || "en",
    });

    if (file.storage_provider !== this.provider_code)
      throw new AppError({
        key: "@google_storage_provider_refresh_file/INVALID_STORAGE_PROVIDER",
        message: t(
          "@google_storage_provider_refresh_file/INVALID_STORAGE_PROVIDER",
          "Invalid storage provider.",
        ),
        debug: {
          file: {
            id: file.id,
            storage_provider: file.storage_provider,
            provider_path: file.provider_path,
          },
          provider: this.provider_code,
        },
      });

    if (!file.allow_public_access) return file;

    if (
      !file.upload_url &&
      !file.upload_url_expires_at &&
      file.public_url &&
      file.public_url_expires_at &&
      DateUtils.isBefore(
        new Date(),
        DateUtils.parse(file.public_url_expires_at)
          .subtract(30, "minutes")
          .toDate(),
      )
    )
      return file;

    if (
      customPublicUrlExpirationDate &&
      (isBefore(customPublicUrlExpirationDate, new Date()) ||
        isAfter(customPublicUrlExpirationDate, addDays(new Date(), 7)))
    )
      throw new AppError({
        key: "@google_storage_provider_update_public_url/INVALID_EXPIRATION_DATE",
        message: t(
          "@google_storage_provider_update_public_url/INVALID_EXPIRATION_DATE",
          "Invalid expiration date.",
        ),
        statusCode: 500,
        debug: {
          file: {
            id: file.id,
            storage_provider: file.storage_provider,
            provider_path: file.provider_path,
          },
          customPublicUrlExpirationDate: params.customPublicUrlExpirationDate,
        },
      });

    try {
      const cloudFile = bucket.file(file.provider_path);

      const [exists] = await cloudFile.exists();

      const hasDeclaredUpload =
        exists && (await this.isUploadAsDeclared({ cloudFile, file }));

      if (exists && !hasDeclaredUpload)
        await cloudFile.delete({ ignoreNotFound: true });

      if (!hasDeclaredUpload) {
        const isUploadProcessOpen =
          !!file.upload_url &&
          !!file.upload_url_expires_at &&
          isAfter(file.upload_url_expires_at, new Date());

        if (isUploadProcessOpen) {
          const updatedFile = await this.fileRepository.updateOne(
            { id: file.id },
            {
              provider_verified_at: new Date(),

              public_url: null,
              public_url_expires_at: null,
              provider_status: FILE_PROVIDER_STATUS.PENDING,
            },
          );

          if (!updatedFile)
            throw new Error(
              "File not found after update. Upload process not expired.",
            );

          return updatedFile;
        }

        const updatedFile = await this.fileRepository.updateOne(
          { id: file.id },
          {
            provider_verified_at: new Date(),

            public_url: null,
            public_url_expires_at: null,
            provider_status: FILE_PROVIDER_STATUS.NOT_FOUND,
          },
        );

        if (!updatedFile) throw new Error("File not found after update.");
        return updatedFile;
      }

      const expires =
        customPublicUrlExpirationDate ||
        addMilliseconds(
          new Date(),
          getMillisecondConfig().STORAGE_PROVIDER_PUBLIC_READ_URL_EXPIRATION,
        );

      const [url] = await cloudFile.getSignedUrl({
        version: "v4",
        action: "read",
        expires,
      });

      const updatedFile = await this.fileRepository.updateOne(
        { id: file.id },
        {
          provider_verified_at: new Date(),

          upload_url: null,
          upload_url_expires_at: null,

          public_url: url,
          public_url_expires_at: expires,
          provider_status: FILE_PROVIDER_STATUS.READY,
        },
      );

      if (!updatedFile) throw new Error();

      return updatedFile;
    } catch (err) {
      throw new AppError({
        key: "@google_storage_provider_update_public_url/ERROR",
        message: t(
          "@google_storage_provider_update_public_url/ERROR",
          "Error while generating public URL.",
        ),
        debug: { error: err },
        statusCode: 500,
      });
    }
  }

  public async removeFileByPath(params: IRemoveFileByNameDTO): Promise<string> {
    const { path, language } = params;

    const { bucket, t } = await this.getProvider({
      language,
    });

    if (!path)
      throw new AppError({
        key: "@google_storage_provider_remove_file_by_path/MISSING_PATH",
        message: t(
          "@google_storage_provider_remove_file_by_path/MISSING_PATH",
          "Missing path.",
        ),
        debug: {
          path,
        },
      });

    try {
      const [exists] = await bucket.file(path).exists();

      if (exists === true) await bucket.file(path).delete();

      const fileRegistry = await this.fileRepository.findOne({
        provider_path: path,
      });

      if (fileRegistry)
        this.fileRepository.deleteOne({ id: fileRegistry.id }).catch(
          err =>
            new AppError({
              key: "@google_storage_provider_remove_file_by_path/ERROR_WHILE_UPDATING_FILE_REGISTRY",
              message: t(
                "@google_storage_provider_remove_file_by_path/ERROR_WHILE_UPDATING_FILE_REGISTRY",
                "Error while removing file.",
              ),
              debug: { error: err },
              statusCode: 500,
            }),
        );

      return path;
    } catch (err) {
      throw new AppError({
        key: "@google_storage_provider_remove_file_by_path/ERROR",
        message: t(
          "@google_storage_provider_remove_file_by_path/ERROR",
          "Error while removing file.",
        ),
        debug: { error: err },
        statusCode: 500,
      });
    }
  }
}

export { GoogleStorageProvider };
