import { IsInt, IsOptional, Max, Min } from "class-validator";
import { ArgsType, Field, Int } from "type-graphql";

// Constant import
import {
  PROCESSING_WAIT_DEFAULT_TIMEOUT_SECONDS,
  PROCESSING_WAIT_MAX_TIMEOUT_SECONDS,
} from "@modules/processing/constants/processingWait.constant";

@ArgsType()
class ProcessingWaitSchema {
  @IsInt()
  @Min(1)
  @Max(PROCESSING_WAIT_MAX_TIMEOUT_SECONDS)
  @IsOptional()
  @Field(() => Int, {
    nullable: true,
    description: `How many seconds to wait for the run to finish, from 1 to ${PROCESSING_WAIT_MAX_TIMEOUT_SECONDS} (default ${PROCESSING_WAIT_DEFAULT_TIMEOUT_SECONDS}).`,
  })
  timeout_seconds?: number | null;
}

export { ProcessingWaitSchema };
