// i18n import
import { TFunction } from "@shared/i18n";

// Error import
import { AppError } from "@shared/errors/AppError";

// Util import
import {
  isProcessingParameterValueValid,
  isValueListItemReadable,
  MULTI_SELECT_VALUE_SEPARATOR,
  parseBooleanText,
  processingParameterTypeMap,
  processingParameterValidatorMap,
  VALUE_LIST_PARAMETER_TYPES,
} from "@modules/processing/utils/validateAndParseProcessingParameters.util";
import { trimString } from "@shared/utils/trimString";

// Enum import
import { PROCESSOR_PARAMETER_TYPE } from "../types/processorParameterType.enum";

// Schema import
import { ProcessorConfigurationParameterSchema } from "../schemas/processor.schema";

const CHOICE_PARAMETER_TYPES = [
  PROCESSOR_PARAMETER_TYPE.SELECT,
  PROCESSOR_PARAMETER_TYPE.MULTI_SELECT,
];

const areParameterOptionsValid = ({
  type,
  options,
}: ProcessorConfigurationParameterSchema) => {
  if (!CHOICE_PARAMETER_TYPES.includes(type))
    return options === null || options === undefined;

  if (!options || options.length === 0) return false;

  return (
    new Set(options).size === options.length &&
    options.every(
      option =>
        option.length > 0 &&
        trimString(option) === option &&
        !option.startsWith("-") &&
        (type !== PROCESSOR_PARAMETER_TYPE.MULTI_SELECT ||
          !option.includes(MULTI_SELECT_VALUE_SEPARATOR)),
    )
  );
};

const BOOLEAN_PARAMETER_TYPES = [
  PROCESSOR_PARAMETER_TYPE.BOOLEAN,
  PROCESSOR_PARAMETER_TYPE.BOOLEAN_LIST,
];

const areBooleanValuesValid = ({
  type,
  true_value,
  false_value,
  is_comma_joined,
}: ProcessorConfigurationParameterSchema) => {
  if (!BOOLEAN_PARAMETER_TYPES.includes(type))
    return (
      (true_value === null || true_value === undefined) &&
      (false_value === null || false_value === undefined)
    );

  const trueText = true_value ?? "true";
  const falseText = false_value ?? "false";

  return (
    trueText !== falseText &&
    [trueText, falseText].every(text => text.trim() === text) &&
    parseBooleanText(trueText) !== "false" &&
    parseBooleanText(falseText) !== "true" &&
    (type !== PROCESSOR_PARAMETER_TYPE.BOOLEAN_LIST ||
      [trueText, falseText].every(text =>
        is_comma_joined
          ? !text.includes(MULTI_SELECT_VALUE_SEPARATOR)
          : isValueListItemReadable(text),
      ))
  );
};

const validateProcessorConfigurationParameters = ({
  parameters,
  t,
}: {
  parameters: ProcessorConfigurationParameterSchema[];
  t: TFunction;
}) => {
  parameters.forEach((parameter, index) => {
    const repeatedParameter = parameters.find(
      (p, i) =>
        index !== i &&
        (p.name === parameter.name || p.sequence === parameter.sequence),
    );

    if (repeatedParameter)
      throw new AppError({
        key: "@validate_processor_configuration_parameters/REPEATED_PARAMETER",
        message: t(
          "@validate_processor_configuration_parameters/REPEATED_PARAMETER",
          "Parameter {{ parameter }} repeated with {{ repeated }}.",
          { parameter: parameter.name, repeated: repeatedParameter.name },
        ),
      });

    const isValid = processingParameterValidatorMap[parameter.type];

    if (!isValid)
      throw new AppError({
        key: "@validate_processor_configuration_parameters/INVALID_PARAMETER_TYPE",
        message: t(
          "@validate_processor_configuration_parameters/INVALID_PARAMETER_TYPE",
          "Invalid parameter type for parameter {{ parameter }}.",
          { parameter: parameter.name },
        ),
      });

    if (
      parameter.type === PROCESSOR_PARAMETER_TYPE.FLAG &&
      parameter.is_required
    )
      throw new AppError({
        key: "@validate_processor_configuration_parameters/REQUIRED_FLAG_PARAMETER",
        message: t(
          "@validate_processor_configuration_parameters/REQUIRED_FLAG_PARAMETER",
          "Parameter {{ parameter }} is a FLAG and cannot be required.",
          { parameter: parameter.name },
        ),
      });

    if (!areParameterOptionsValid(parameter))
      throw new AppError({
        key: "@validate_processor_configuration_parameters/INVALID_PARAMETER_OPTIONS",
        message: t(
          "@validate_processor_configuration_parameters/INVALID_PARAMETER_OPTIONS",
          "Invalid options for parameter {{ parameter }}.",
          { parameter: parameter.name },
        ),
      });

    if (
      parameter.is_comma_joined &&
      !VALUE_LIST_PARAMETER_TYPES.includes(parameter.type)
    )
      throw new AppError({
        key: "@validate_processor_configuration_parameters/INVALID_PARAMETER_COMMA_JOINED",
        message: t(
          "@validate_processor_configuration_parameters/INVALID_PARAMETER_COMMA_JOINED",
          "Parameter {{ parameter }} is not a list and cannot be comma-joined.",
          { parameter: parameter.name },
        ),
      });

    if (!areBooleanValuesValid(parameter))
      throw new AppError({
        key: "@validate_processor_configuration_parameters/INVALID_PARAMETER_BOOLEAN_VALUES",
        message: t(
          "@validate_processor_configuration_parameters/INVALID_PARAMETER_BOOLEAN_VALUES",
          "Invalid true or false text for parameter {{ parameter }}.",
          { parameter: parameter.name },
        ),
      });

    const { default_value } = parameter;

    if (
      default_value &&
      (!isProcessingParameterValueValid(parameter, default_value) ||
        processingParameterTypeMap[parameter.type](default_value.trim()) !==
          default_value)
    )
      throw new AppError({
        key: "@validate_processor_configuration_parameters/INVALID_PARAMETER_DEFAULT_VALUE",
        message: t(
          "@validate_processor_configuration_parameters/INVALID_PARAMETER_DEFAULT_VALUE",
          "Invalid default value for parameter {{ parameter }}.",
          { parameter: parameter.name },
        ),
      });
  });
};

export { validateProcessorConfigurationParameters };
