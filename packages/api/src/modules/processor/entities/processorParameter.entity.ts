import { ObjectType, Field, Int } from "type-graphql";

// Enum import
import { PROCESSOR_PARAMETER_TYPE } from "@modules/processor/types/processorParameterType.enum";

@ObjectType()
class ProcessorParameter {
  @Field(() => Int)
  sequence: number;

  @Field()
  name: string;

  @Field()
  description: string;

  @Field(() => PROCESSOR_PARAMETER_TYPE)
  type: PROCESSOR_PARAMETER_TYPE;

  @Field()
  is_required: boolean;

  @Field(() => String, { nullable: true })
  default_value: string | null;

  @Field(() => [String], {
    nullable: true,
    description:
      "The values a SELECT or MULTI_SELECT parameter accepts; null for every other type.",
  })
  options?: string[] | null;

  @Field(() => String, {
    nullable: true,
    description:
      'Text a BOOLEAN parameter sends when true; null sends "true". Null for every other type.',
  })
  true_value?: string | null;

  @Field(() => String, {
    nullable: true,
    description:
      'Text a BOOLEAN parameter sends when false; null sends "false", and an empty text sends the argument with an empty value. Null for every other type.',
  })
  false_value?: string | null;
}

export { ProcessorParameter };
