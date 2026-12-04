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
      'Text a BOOLEAN or BOOLEAN_LIST parameter sends for true; null sends "true". Null for every other type.',
  })
  true_value?: string | null;

  @Field(() => String, {
    nullable: true,
    description:
      'Text a BOOLEAN or BOOLEAN_LIST parameter sends for false; null sends "false", and an empty text sends an empty value. Null for every other type.',
  })
  false_value?: string | null;

  @Field(() => Boolean, {
    nullable: true,
    description:
      "Whether a list parameter passes all its items as one comma-separated value, as in --key a,b, instead of one value per item, as in --key a b. Null or false for one value per item and for every type that is not a list.",
  })
  is_comma_joined?: boolean | null;
}

export { ProcessorParameter };
