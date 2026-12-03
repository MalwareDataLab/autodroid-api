import { Prisma } from "@prisma/client";
import { inject, injectable } from "tsyringe";
import { isUUID } from "validator";

// Provider import
import {
  DatabaseHelperTypes,
  IDatabaseProvider,
} from "@shared/container/providers/DatabaseProvider/models/IDatabase.provider";

// Util import
import { makePaginationObj } from "@modules/pagination/utils/makePaginationObj";
import { makeSortingArr } from "@modules/sorting/utils/makeSortingArr";
import { parse } from "@shared/utils/instanceParser";

// Constant import
import { ProcessingSortingOptions } from "@modules/processing/constants/processingSortingOptions.constant";

// Enum import
import { PROCESSING_VISIBILITY } from "@modules/processing/types/processingVisibility.enum";

// DTO import
import { IPaginationDTO } from "@modules/pagination/types/IPagination.dto";
import {
  ICreateProcessingDTO,
  IFindProcessingDTO,
  IFindProcessingPublicOrUserPrivateDTO,
  IProcessingEstimatedDatasetProcessingTimeDTO,
  IProcessingEstimatedDatasetProcessingTimeFilterDTO,
  IUpdateProcessingDTO,
  IUpdateProcessingForWorkerFilterDTO,
} from "@modules/processing/types/IProcessing.dto";
import { ISortingDTO } from "@modules/sorting/types/ISorting.dto";

// Entity import
import { File } from "@modules/file/entities/file.entity";
import { Processing } from "@modules/processing/entities/processing.entity";

// Repository import
import { IProcessingRepository } from "@modules/processing/repositories/IProcessing.repository";

@injectable()
class PrismaProcessingRepository implements IProcessingRepository {
  private readonly relations = {
    user: true,
    dataset: {
      include: {
        file: true,
        user: true,
      },
    },
    processor: true,
    result_file: true,
    metrics_file: true,
    worker: true,
  } satisfies DatabaseHelperTypes.ProcessingInclude;

  constructor(
    @inject("DatabaseProvider")
    private databaseProvider: IDatabaseProvider,
  ) {}

  private getWhereClause(
    {
      id,
      status,
      visibility,

      user_id,
      processor_id,
      dataset_id,
      worker_id,
      result_file_id,
      metrics_file_id,

      started,
      finished,

      keep_until_start_date,
      keep_until_end_date,

      created_at_start_date,
      created_at_end_date,

      include_archived,
    }: IFindProcessingDTO,
    relations_enabled = true,
  ) {
    const conditions: DatabaseHelperTypes.ProcessingWhereInput[] = [];

    if (include_archived !== true)
      conditions.push({
        archived_at: null,
      });

    if (started !== undefined)
      conditions.push({
        started_at: started ? { not: null } : null,
      });

    if (finished !== undefined)
      conditions.push({
        finished_at: finished ? { not: null } : null,
      });

    if (keep_until_start_date !== undefined)
      conditions.push({
        keep_until: {
          not: null,
          gte: keep_until_start_date,
        },
      });

    if (keep_until_end_date !== undefined)
      conditions.push({
        keep_until: {
          not: null,
          lte: keep_until_end_date,
        },
      });

    if (created_at_start_date !== undefined)
      conditions.push({
        created_at: {
          gte: created_at_start_date,
        },
      });

    if (created_at_end_date !== undefined)
      conditions.push({
        created_at: {
          lte: created_at_end_date,
        },
      });

    return {
      id,
      status,
      visibility,

      user_id,
      processor_id,
      dataset_id,
      worker_id,
      result_file_id,
      metrics_file_id,

      AND: conditions,
    } satisfies DatabaseHelperTypes.ProcessingWhereInput;
  }

  private getWhereClausePublicOrUserPrivate({
    user_id,
    ...filter
  }: IFindProcessingPublicOrUserPrivateDTO): DatabaseHelperTypes.ProcessingWhereInput {
    const whereClause = this.getWhereClause(filter);
    return {
      ...whereClause,
      AND: [
        /* v8 ignore next -- getWhereClause always returns an AND array */
        ...(whereClause.AND || []),
        {
          OR: [
            { visibility: PROCESSING_VISIBILITY.PUBLIC },
            {
              visibility: PROCESSING_VISIBILITY.PRIVATE,
              user_id,
            },
          ],
        },
      ],
    };
  }

  public async createOne(data: ICreateProcessingDTO): Promise<Processing> {
    const processing = await this.databaseProvider.client.processing.create({
      data,
      include: this.relations,
    });

    return parse(Processing, processing);
  }

  public async findOne(filter: IFindProcessingDTO): Promise<Processing | null> {
    return this.findMany(filter, { skip: 0, take: 1 }).then(
      result => result[0] || null,
    );
  }

  public async findMany(
    filter: IFindProcessingDTO,
    pagination: IPaginationDTO,
    sorting?: ISortingDTO<typeof ProcessingSortingOptions>,
  ): Promise<Processing[]> {
    const processes = await this.databaseProvider.client.processing.findMany({
      where: this.getWhereClause(filter),

      include: this.relations,

      orderBy: makeSortingArr({
        options: ProcessingSortingOptions,
        sorting,
      }),
      ...makePaginationObj(pagination),
    });

    const result = await File.processAnyNested({
      cls: Processing,
      data: parse(Processing, processes),
    });

    return result;
  }

  public async findManyPublicOrUserPrivate(
    filter: IFindProcessingPublicOrUserPrivateDTO,
    pagination: IPaginationDTO,
    sorting?: ISortingDTO<typeof ProcessingSortingOptions>,
  ): Promise<Processing[]> {
    const processes = await this.databaseProvider.client.processing.findMany({
      where: this.getWhereClausePublicOrUserPrivate(filter),

      include: this.relations,

      orderBy: makeSortingArr({
        options: ProcessingSortingOptions,
        sorting,
      }),
      ...makePaginationObj(pagination),
    });

    const result = await File.processAnyNested({
      cls: Processing,
      data: parse(Processing, processes),
    });

    return result;
  }

  public async getCount(filter: IFindProcessingDTO): Promise<number> {
    return this.databaseProvider.client.processing.count({
      where: this.getWhereClause(filter, false),
    });
  }

  public async getCountPublicOrUserPrivate(
    filter: IFindProcessingPublicOrUserPrivateDTO,
  ): Promise<number> {
    return this.databaseProvider.client.processing.count({
      where: this.getWhereClausePublicOrUserPrivate(filter),
    });
  }

  public async updateOne(
    filter: IFindProcessingDTO,
    data: IUpdateProcessingDTO,
  ): Promise<Processing> {
    const record = await this.findOne(filter);
    if (!record) throw Error("No such record.");

    const processing = await this.databaseProvider.client.processing.update({
      where: { id: record.id },
      data,
      include: this.relations,
    });

    return parse(Processing, processing);
  }

  public async updateOneForWorker(
    { id, worker_id, status }: IUpdateProcessingForWorkerFilterDTO,
    data: IUpdateProcessingDTO,
  ): Promise<Processing | null> {
    const { count } = await this.databaseProvider.client.processing.updateMany({
      where: {
        id,
        archived_at: null,
        status,
        OR: [{ worker_id: null }, { worker_id }],
      },
      data,
    });

    if (count === 0) return null;

    return this.findOne({ id });
  }

  public async markAsReported(id: string): Promise<boolean> {
    const { count } = await this.databaseProvider.client.processing.updateMany({
      where: { id, reported_at: null },
      data: { reported_at: new Date() },
    });

    return count === 1;
  }

  public async deleteOne(filter: IFindProcessingDTO): Promise<Processing> {
    const record = await this.findOne(filter);
    if (!record) throw Error("No such record.");

    const processing = await this.databaseProvider.client.processing.update({
      where: { id: record.id },
      data: { archived_at: new Date() },
      include: this.relations,
    });

    return parse(Processing, processing);
  }

  public async getOneEstimatedExecutionTime({
    processor_id,
    dataset_id,
  }: IProcessingEstimatedDatasetProcessingTimeFilterDTO): Promise<IProcessingEstimatedDatasetProcessingTimeDTO | null> {
    if (!isUUID(processor_id) || !isUUID(dataset_id)) return null;

    const result = await this.databaseProvider.client.$queryRaw<
      IProcessingEstimatedDatasetProcessingTimeDTO[]
    >`
      SELECT
        processor_id,
        dataset_id,
        AVG(
          EXTRACT(EPOCH FROM (finished_at - started_at))
        ) AS average_execution_time_seconds
      FROM processes
      WHERE
        status = 'SUCCEEDED'
        AND started_at IS NOT NULL
        AND finished_at IS NOT NULL
        AND dataset_id = ${dataset_id}
        AND processor_id = ${processor_id}
      GROUP BY processor_id, dataset_id
      LIMIT 1;
    `;

    return result[0] || null;
  }

  public async getManyEstimatedExecutionTimes({
    dataset_id,
    processor_id,
  }: Partial<IProcessingEstimatedDatasetProcessingTimeFilterDTO> = {}): Promise<
    IProcessingEstimatedDatasetProcessingTimeDTO[]
  > {
    const result = await this.databaseProvider.client.$queryRaw<
      IProcessingEstimatedDatasetProcessingTimeDTO[]
    >`
      SELECT
        processor_id,
        dataset_id,
        AVG(
          EXTRACT(EPOCH FROM (finished_at - started_at))
        ) AS average_execution_time_seconds
      FROM processes
      WHERE
        status = 'SUCCEEDED'
        AND started_at IS NOT NULL
        AND finished_at IS NOT NULL
        ${dataset_id ? Prisma.sql`AND dataset_id = ${dataset_id}` : Prisma.empty}
        ${processor_id ? Prisma.sql`AND processor_id = ${processor_id}` : Prisma.empty}
      GROUP BY processor_id, dataset_id;
    `;

    return result;
  }
}

export { PrismaProcessingRepository };
