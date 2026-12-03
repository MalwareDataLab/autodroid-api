import { Type } from "class-transformer";
import { IsArray, IsString, IsUUID, ValidateNested } from "class-validator";
import { Field, InputType } from "type-graphql";

// Decorator import
import { ValidString } from "@shared/decorators/validString.decorator";

@InputType()
class RequestDatasetProcessingParameterSchema {
  @ValidString()
  @Field({ description: "The parameter name." })
  name: string;

  @IsString()
  @Field({
    description:
      "The parameter value. A blank value leaves an optional parameter out and gives a required one its default value. A MULTI_SELECT or list value separates its items with commas.",
  })
  value: string;
}

@InputType()
class RequestDatasetProcessingSchema {
  @ValidString()
  @IsUUID()
  @Field({ description: "The processor id." })
  processor_id: string;

  @ValidString()
  @IsUUID()
  @Field({ description: "The dataset id." })
  dataset_id: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => RequestDatasetProcessingParameterSchema)
  @Field(() => [RequestDatasetProcessingParameterSchema], {
    description:
      "Processor parameters as name/value pairs; an empty list when there are none. A required one left out uses its default value; an optional one left out is not sent.",
  })
  parameters: RequestDatasetProcessingParameterSchema[];
}

export {
  RequestDatasetProcessingSchema,
  RequestDatasetProcessingParameterSchema,
};
