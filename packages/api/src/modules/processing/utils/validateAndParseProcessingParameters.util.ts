// i18n import
import { TFunction } from "@shared/i18n";

// Error import
import { AppError } from "@shared/errors/AppError";

// Enum import
import { PROCESSOR_PARAMETER_TYPE } from "@modules/processor/types/processorParameterType.enum";

// Entity import
import { ProcessingParameter } from "@modules/processing/entities/processingParameter.entity";
import { Processor } from "@modules/processor/entities/processor.entity";
import { ProcessorParameter } from "@modules/processor/entities/processorParameter.entity";

// Schema import
import { RequestDatasetProcessingParameterSchema } from "../schemas/requestDatasetProcessing.schema";

interface IValidateAndParseProcessingParametersDTO {
  parameters: RequestDatasetProcessingParameterSchema[];
  processor: Processor;
  t: TFunction;
  shouldUseRequiredDefaults?: boolean;
}

const MULTI_SELECT_VALUE_SEPARATOR = ",";

const splitValueList = (value: string) =>
  value.split(MULTI_SELECT_VALUE_SEPARATOR).map(item => item.trim());

const joinValueList = (value: string) =>
  splitValueList(value).join(MULTI_SELECT_VALUE_SEPARATOR);

const TRUE_SPELLINGS = ["true", "t", "yes", "y", "on", "1"];
const FALSE_SPELLINGS = ["false", "f", "no", "n", "off", "0"];

const BOOLEAN_TEXT_BY_SPELLING = new Map<string, string>([
  ...TRUE_SPELLINGS.map(spelling => [spelling, "true"] as const),
  ...FALSE_SPELLINGS.map(spelling => [spelling, "false"] as const),
]);

const parseBooleanText = (value: string) =>
  BOOLEAN_TEXT_BY_SPELLING.get(value.toLowerCase());

const isBooleanText = (value: string) => parseBooleanText(value) !== undefined;

const toBooleanText = (value: string) => String(parseBooleanText(value));

const INTEGER_PATTERN = /^-?\d+$/;

const FLOAT_PATTERN = /^-?(\d+(\.\d+)?|\.\d+)([eE][-+]?\d+)?$/;

const NEGATIVE_NUMBER_ARGUMENT_PATTERN = /^-(\d+|\d*\.\d+)$/;

const VALUE_LIST_PARAMETER_TYPES = [
  PROCESSOR_PARAMETER_TYPE.MULTI_SELECT,
  PROCESSOR_PARAMETER_TYPE.INTEGER_LIST,
  PROCESSOR_PARAMETER_TYPE.FLOAT_LIST,
  PROCESSOR_PARAMETER_TYPE.STRING_LIST,
  PROCESSOR_PARAMETER_TYPE.BOOLEAN_LIST,
];

const isValueListItemReadable = (item: string) =>
  !item.startsWith("-") || NEGATIVE_NUMBER_ARGUMENT_PATTERN.test(item);

const isValueListOf =
  (isItemValid: (item: string) => boolean) => (value: string) =>
    splitValueList(value).every(item => item.length > 0 && isItemValid(item));

const processingParameterValidatorMap: Record<
  PROCESSOR_PARAMETER_TYPE,
  (value: string, options: string[]) => boolean
> = {
  [PROCESSOR_PARAMETER_TYPE.STRING]: (value: string) =>
    typeof value === "string" && value.trim().length > 0,
  [PROCESSOR_PARAMETER_TYPE.INTEGER]: (value: string) =>
    INTEGER_PATTERN.test(value),
  [PROCESSOR_PARAMETER_TYPE.FLOAT]: (value: string) =>
    FLOAT_PATTERN.test(value),
  [PROCESSOR_PARAMETER_TYPE.BOOLEAN]: isBooleanText,
  [PROCESSOR_PARAMETER_TYPE.FLAG]: isBooleanText,
  [PROCESSOR_PARAMETER_TYPE.SELECT]: (value: string, options: string[]) =>
    options.includes(value),
  [PROCESSOR_PARAMETER_TYPE.MULTI_SELECT]: (
    value: string,
    options: string[],
  ) => {
    const items = splitValueList(value);
    return (
      items.every(item => options.includes(item)) &&
      new Set(items).size === items.length
    );
  },
  [PROCESSOR_PARAMETER_TYPE.INTEGER_LIST]: isValueListOf(item =>
    INTEGER_PATTERN.test(item),
  ),
  [PROCESSOR_PARAMETER_TYPE.FLOAT_LIST]: isValueListOf(item =>
    FLOAT_PATTERN.test(item),
  ),
  [PROCESSOR_PARAMETER_TYPE.STRING_LIST]: isValueListOf(() => true),
  [PROCESSOR_PARAMETER_TYPE.BOOLEAN_LIST]: isValueListOf(isBooleanText),
};

const processingParameterTypeMap = {
  [PROCESSOR_PARAMETER_TYPE.STRING]: (value: string) => value,
  [PROCESSOR_PARAMETER_TYPE.INTEGER]: (value: string) => value,
  [PROCESSOR_PARAMETER_TYPE.FLOAT]: (value: string) => value,
  [PROCESSOR_PARAMETER_TYPE.BOOLEAN]: toBooleanText,
  [PROCESSOR_PARAMETER_TYPE.FLAG]: toBooleanText,
  [PROCESSOR_PARAMETER_TYPE.SELECT]: (value: string) => value,
  [PROCESSOR_PARAMETER_TYPE.MULTI_SELECT]: joinValueList,
  [PROCESSOR_PARAMETER_TYPE.INTEGER_LIST]: joinValueList,
  [PROCESSOR_PARAMETER_TYPE.FLOAT_LIST]: joinValueList,
  [PROCESSOR_PARAMETER_TYPE.STRING_LIST]: joinValueList,
  [PROCESSOR_PARAMETER_TYPE.BOOLEAN_LIST]: (value: string) =>
    splitValueList(value).map(toBooleanText).join(MULTI_SELECT_VALUE_SEPARATOR),
} satisfies Record<PROCESSOR_PARAMETER_TYPE, (value: string) => string>;

const isProcessingParameterValueValid = (
  parameter: ProcessorParameter,
  value: string,
) =>
  processingParameterValidatorMap[parameter.type](
    value,
    parameter.options ?? [],
  ) &&
  (!!parameter.is_comma_joined ||
    !VALUE_LIST_PARAMETER_TYPES.includes(parameter.type) ||
    splitValueList(value).every(isValueListItemReadable));

const validateAndParseProcessingParameters = (
  params: IValidateAndParseProcessingParametersDTO,
): ProcessingParameter[] => {
  const { parameters, processor, t, shouldUseRequiredDefaults } = params;

  const unknownParameters = parameters.filter(
    parameter =>
      !processor.configuration.parameters.find(p => p.name === parameter.name),
  );
  if (unknownParameters.length > 0)
    throw new AppError({
      key: "@validate_processor_configuration_parameters/UNKNOWN_PARAMETER",
      message: t(
        "@validate_processor_configuration_parameters/UNKNOWN_PARAMETER",
        "Unknown parameter {{ parameter }}.",
        { parameter: unknownParameters[0].name },
      ),
    });

  const repeatedParameter = parameters.find((parameter, index) =>
    parameters.find((p, i) => index !== i && p.name === parameter.name),
  );
  if (repeatedParameter)
    throw new AppError({
      key: "@validate_processor_configuration_parameters/REPEATED_PARAMETER",
      message: t(
        "@validate_processor_configuration_parameters/REPEATED_PARAMETER",
        "Repeated parameter {{ parameter }}.",
        { parameter: repeatedParameter.name },
      ),
    });

  return [...processor.configuration.parameters]
    .sort((a, b) => a.sequence - b.sequence)
    .flatMap(parameter => {
      const defaultValue =
        shouldUseRequiredDefaults && parameter.is_required
          ? parameter.default_value
          : null;
      const givenValue = parameters.find(p => p.name === parameter.name)?.value;
      const buildInvalidParameterError = () =>
        new AppError({
          key: "@validate_processor_configuration_parameters/INVALID_PARAMETER",
          message: t(
            "@validate_processor_configuration_parameters/INVALID_PARAMETER",
            "Invalid value for parameter {{ parameter }}.",
            { parameter: parameter.name },
          ),
        });

      if (givenValue != null && typeof givenValue !== "string")
        throw buildInvalidParameterError();

      const providedValue =
        (givenValue ?? "").trim() || (defaultValue ?? "").trim();

      if (!providedValue) {
        if (parameter.is_required)
          throw new AppError({
            key: "@validate_processor_configuration_parameters/MISSING_PARAMETER",
            message: t(
              "@validate_processor_configuration_parameters/MISSING_PARAMETER",
              "Missing required parameter {{ parameter }}.",
              { parameter: parameter.name },
            ),
          });

        return [];
      }

      if (!isProcessingParameterValueValid(parameter, providedValue))
        throw buildInvalidParameterError();

      return [
        {
          key: parameter.name,
          value: processingParameterTypeMap[parameter.type](providedValue),
        },
      ];
    });
};

export {
  validateAndParseProcessingParameters,
  isProcessingParameterValueValid,
  isValueListItemReadable,
  parseBooleanText,
  processingParameterValidatorMap,
  processingParameterTypeMap,
  MULTI_SELECT_VALUE_SEPARATOR,
  VALUE_LIST_PARAMETER_TYPES,
};
