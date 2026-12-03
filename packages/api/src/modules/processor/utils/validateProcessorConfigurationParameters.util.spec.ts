import { describe, expect, it } from "vitest";

// i18n import
import { t } from "@shared/i18n";

// Enum import
import { PROCESSOR_PARAMETER_TYPE } from "../types/processorParameterType.enum";

// Schema import
import { ProcessorConfigurationParameterSchema } from "../schemas/processor.schema";

// Target import
import { validateProcessorConfigurationParameters } from "./validateProcessorConfigurationParameters.util";

const buildParameter = (
  overrides: Partial<ProcessorConfigurationParameterSchema>,
): ProcessorConfigurationParameterSchema => ({
  sequence: 0,
  name: "name",
  description: "description",
  type: PROCESSOR_PARAMETER_TYPE.STRING,
  is_required: false,
  default_value: null,
  options: null,
  ...overrides,
});

const INVALID_OPTIONS_KEY =
  "@validate_processor_configuration_parameters/INVALID_PARAMETER_OPTIONS";
const INVALID_DEFAULT_VALUE_KEY =
  "@validate_processor_configuration_parameters/INVALID_PARAMETER_DEFAULT_VALUE";

describe("Utils: validateProcessorConfigurationParameters", () => {
  it("should not throw for an empty parameter list", () => {
    expect(() =>
      validateProcessorConfigurationParameters({ parameters: [], t }),
    ).not.toThrow();
  });

  it("should not throw for a valid parameter with a valid default value", () => {
    expect(() =>
      validateProcessorConfigurationParameters({
        parameters: [
          buildParameter({
            type: PROCESSOR_PARAMETER_TYPE.INTEGER,
            default_value: "5",
          }),
        ],
        t,
      }),
    ).not.toThrow();
  });

  it("should throw when a parameter name is repeated", () => {
    expect(() =>
      validateProcessorConfigurationParameters({
        parameters: [
          buildParameter({ sequence: 0, name: "same" }),
          buildParameter({ sequence: 1, name: "same" }),
        ],
        t,
      }),
    ).toThrowError(
      expect.objectContaining({
        key: "@validate_processor_configuration_parameters/REPEATED_PARAMETER",
      }),
    );
  });

  it("should throw when a parameter sequence is repeated", () => {
    expect(() =>
      validateProcessorConfigurationParameters({
        parameters: [
          buildParameter({ sequence: 0, name: "first" }),
          buildParameter({ sequence: 0, name: "second" }),
        ],
        t,
      }),
    ).toThrowError(
      expect.objectContaining({
        key: "@validate_processor_configuration_parameters/REPEATED_PARAMETER",
      }),
    );
  });

  it("should throw when a parameter type is invalid", () => {
    expect(() =>
      validateProcessorConfigurationParameters({
        parameters: [
          buildParameter({
            type: "DECIMAL" as unknown as PROCESSOR_PARAMETER_TYPE,
          }),
        ],
        t,
      }),
    ).toThrowError(
      expect.objectContaining({
        key: "@validate_processor_configuration_parameters/INVALID_PARAMETER_TYPE",
      }),
    );
  });

  it.each([
    [PROCESSOR_PARAMETER_TYPE.INTEGER, "+5"],
    [PROCESSOR_PARAMETER_TYPE.FLOAT, "1."],
  ])(
    "should throw when a %s default value is %j, which the web app number field cannot show",
    (type, defaultValue) => {
      expect(() =>
        validateProcessorConfigurationParameters({
          parameters: [buildParameter({ type, default_value: defaultValue })],
          t,
        }),
      ).toThrowError(
        expect.objectContaining({ key: INVALID_DEFAULT_VALUE_KEY }),
      );
    },
  );

  it("should throw when a parameter default value is invalid", () => {
    expect(() =>
      validateProcessorConfigurationParameters({
        parameters: [
          buildParameter({
            type: PROCESSOR_PARAMETER_TYPE.INTEGER,
            default_value: "not-a-number",
          }),
        ],
        t,
      }),
    ).toThrowError(
      expect.objectContaining({
        key: "@validate_processor_configuration_parameters/INVALID_PARAMETER_DEFAULT_VALUE",
      }),
    );
  });

  it("should accept choice parameters whose options and default values are valid", () => {
    expect(() =>
      validateProcessorConfigurationParameters({
        parameters: [
          buildParameter({
            sequence: 0,
            name: "model_type",
            type: PROCESSOR_PARAMETER_TYPE.SELECT,
            options: ["adversarial"],
            default_value: "adversarial",
          }),
          buildParameter({
            sequence: 1,
            name: "classifier",
            type: PROCESSOR_PARAMETER_TYPE.MULTI_SELECT,
            options: ["RandomForest", "KNN", "DecisionTree"],
            default_value: "RandomForest,KNN",
          }),
          buildParameter({
            sequence: 2,
            name: "use_gpu",
            type: PROCESSOR_PARAMETER_TYPE.FLAG,
            default_value: "false",
          }),
          buildParameter({
            sequence: 3,
            name: "learning_rate",
            type: PROCESSOR_PARAMETER_TYPE.FLOAT,
            default_value: "0.001",
          }),
          buildParameter({
            sequence: 4,
            name: "save_data",
            type: PROCESSOR_PARAMETER_TYPE.SELECT,
            options: ["True", "False"],
          }),
          buildParameter({
            sequence: 5,
            name: "dense_layer_sizes_g",
            type: PROCESSOR_PARAMETER_TYPE.INTEGER_LIST,
            default_value: "512,256,256",
          }),
          buildParameter({
            sequence: 6,
            name: "perceptron_training_metric",
            type: PROCESSOR_PARAMETER_TYPE.STRING_LIST,
            default_value: "accuracy",
          }),
        ],
        t,
      }),
    ).not.toThrow();
  });

  it.each([
    [PROCESSOR_PARAMETER_TYPE.SELECT, null],
    [PROCESSOR_PARAMETER_TYPE.SELECT, undefined],
    [PROCESSOR_PARAMETER_TYPE.SELECT, []],
    [PROCESSOR_PARAMETER_TYPE.MULTI_SELECT, []],
    [PROCESSOR_PARAMETER_TYPE.SELECT, ["a", "a"]],
    [PROCESSOR_PARAMETER_TYPE.SELECT, ["a", ""]],
    [PROCESSOR_PARAMETER_TYPE.SELECT, [" a"]],
    [PROCESSOR_PARAMETER_TYPE.SELECT, ["Random  Forest"]],
    [PROCESSOR_PARAMETER_TYPE.MULTI_SELECT, ["Random\tForest"]],
    [PROCESSOR_PARAMETER_TYPE.MULTI_SELECT, ["a,b"]],
    [PROCESSOR_PARAMETER_TYPE.MULTI_SELECT, ["a", "--use_gpu"]],
    [PROCESSOR_PARAMETER_TYPE.SELECT, ["-x"]],
    [PROCESSOR_PARAMETER_TYPE.STRING, ["a"]],
    [PROCESSOR_PARAMETER_TYPE.FLAG, []],
    [PROCESSOR_PARAMETER_TYPE.INTEGER_LIST, ["512"]],
    [PROCESSOR_PARAMETER_TYPE.STRING_LIST, ["accuracy"]],
  ])("should throw when a %s parameter has the options %j", (type, options) => {
    expect(() =>
      validateProcessorConfigurationParameters({
        parameters: [buildParameter({ name: "field", type, options })],
        t,
      }),
    ).toThrowError(
      expect.objectContaining({
        key: INVALID_OPTIONS_KEY,
      }),
    );
  });

  it("should throw when a FLAG parameter is required, because false would satisfy it while leaving the flag out", () => {
    expect(() =>
      validateProcessorConfigurationParameters({
        parameters: [
          buildParameter({
            type: PROCESSOR_PARAMETER_TYPE.FLAG,
            is_required: true,
          }),
        ],
        t,
      }),
    ).toThrowError(
      expect.objectContaining({
        key: "@validate_processor_configuration_parameters/REQUIRED_FLAG_PARAMETER",
      }),
    );
  });

  it.each([
    [PROCESSOR_PARAMETER_TYPE.SELECT, "c"],
    [PROCESSOR_PARAMETER_TYPE.MULTI_SELECT, "a,c"],
    [PROCESSOR_PARAMETER_TYPE.MULTI_SELECT, "a,a"],
    [PROCESSOR_PARAMETER_TYPE.FLAG, "yes"],
    [PROCESSOR_PARAMETER_TYPE.FLAG, "1"],
    [PROCESSOR_PARAMETER_TYPE.BOOLEAN, "True"],
    [PROCESSOR_PARAMETER_TYPE.BOOLEAN, "0"],
    [PROCESSOR_PARAMETER_TYPE.BOOLEAN, " true"],
    [PROCESSOR_PARAMETER_TYPE.MULTI_SELECT, "a, b"],
    [PROCESSOR_PARAMETER_TYPE.STRING, " padded "],
    [PROCESSOR_PARAMETER_TYPE.INTEGER_LIST, "512, 256"],
    [PROCESSOR_PARAMETER_TYPE.FLOAT_LIST, "0.5,-1e-5"],
    [PROCESSOR_PARAMETER_TYPE.FLOAT, "fast"],
  ])(
    "should throw when a %s parameter has the default value %j",
    (type, defaultValue) => {
      const isChoice =
        type === PROCESSOR_PARAMETER_TYPE.SELECT ||
        type === PROCESSOR_PARAMETER_TYPE.MULTI_SELECT;

      expect(() =>
        validateProcessorConfigurationParameters({
          parameters: [
            buildParameter({
              type,
              options: isChoice ? ["a", "b"] : null,
              default_value: defaultValue,
            }),
          ],
          t,
        }),
      ).toThrowError(
        expect.objectContaining({ key: INVALID_DEFAULT_VALUE_KEY }),
      );
    },
  );

  it("should accept a BOOLEAN parameter that sends its own text for each state, including an empty value for false", () => {
    expect(() =>
      validateProcessorConfigurationParameters({
        parameters: [
          buildParameter({
            sequence: 0,
            name: "save_data",
            type: PROCESSOR_PARAMETER_TYPE.BOOLEAN,
            true_value: "True",
            false_value: "",
            default_value: "false",
          }),
          buildParameter({
            sequence: 1,
            name: "shuffle",
            type: PROCESSOR_PARAMETER_TYPE.BOOLEAN,
            true_value: null,
            false_value: null,
            default_value: "true",
          }),
        ],
        t,
      }),
    ).not.toThrow();
  });

  it.each([
    [PROCESSOR_PARAMETER_TYPE.STRING, "x", null],
    [PROCESSOR_PARAMETER_TYPE.FLAG, null, ""],
    [PROCESSOR_PARAMETER_TYPE.SELECT, "True", "False"],
    [PROCESSOR_PARAMETER_TYPE.BOOLEAN, "yes", "yes"],
    [PROCESSOR_PARAMETER_TYPE.BOOLEAN, "", ""],
    [PROCESSOR_PARAMETER_TYPE.BOOLEAN, null, "true"],
    [PROCESSOR_PARAMETER_TYPE.BOOLEAN, "false", null],
    [PROCESSOR_PARAMETER_TYPE.BOOLEAN, "0", "1"],
    [PROCESSOR_PARAMETER_TYPE.BOOLEAN, "True", "on"],
    [PROCESSOR_PARAMETER_TYPE.BOOLEAN, " True", ""],
    [PROCESSOR_PARAMETER_TYPE.BOOLEAN, "True", "False "],
  ])(
    "should throw when a %s parameter sends %j for true and %j for false",
    (type, trueValue, falseValue) => {
      expect(() =>
        validateProcessorConfigurationParameters({
          parameters: [
            buildParameter({
              name: "field",
              type,
              options:
                type === PROCESSOR_PARAMETER_TYPE.SELECT ? ["True"] : null,
              true_value: trueValue,
              false_value: falseValue,
            }),
          ],
          t,
        }),
      ).toThrowError(
        expect.objectContaining({
          key: "@validate_processor_configuration_parameters/INVALID_PARAMETER_BOOLEAN_VALUES",
        }),
      );
    },
  );
});
