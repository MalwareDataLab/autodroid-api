import { describe, expect, it } from "vitest";

// i18n import
import { t } from "@shared/i18n";

// Enum import
import { PROCESSOR_PARAMETER_TYPE } from "@modules/processor/types/processorParameterType.enum";

// Entity import
import { Processor } from "@modules/processor/entities/processor.entity";
import { ProcessorParameter } from "@modules/processor/entities/processorParameter.entity";

// Factory import
import { processorFactory } from "@modules/processor/entities/factories/processor.factory";

// Target import
import {
  validateAndParseProcessingParameters,
  processingParameterValidatorMap,
  processingParameterTypeMap,
} from "./validateAndParseProcessingParameters.util";

const buildParameter = (
  overrides: Partial<ProcessorParameter>,
): ProcessorParameter => ({
  sequence: 0,
  name: "name",
  description: "description",
  type: PROCESSOR_PARAMETER_TYPE.STRING,
  is_required: false,
  default_value: null,
  options: null,
  ...overrides,
});

const buildProcessor = (parameters: ProcessorParameter[]): Processor => {
  const processor = processorFactory.build();
  processor.configuration.parameters = parameters;
  return processor;
};

describe("Utils: validateAndParseProcessingParameters", () => {
  it("should throw when an unknown parameter is provided", () => {
    expect(() =>
      validateAndParseProcessingParameters({
        parameters: [{ name: "unknown", value: "value" }],
        processor: buildProcessor([]),
        t,
      }),
    ).toThrowError(
      expect.objectContaining({
        key: "@validate_processor_configuration_parameters/UNKNOWN_PARAMETER",
      }),
    );
  });

  it("should throw when a parameter is repeated", () => {
    const processor = buildProcessor([
      buildParameter({ name: "field", type: PROCESSOR_PARAMETER_TYPE.STRING }),
    ]);

    expect(() =>
      validateAndParseProcessingParameters({
        parameters: [
          { name: "field", value: "a" },
          { name: "field", value: "b" },
        ],
        processor,
        t,
      }),
    ).toThrowError(
      expect.objectContaining({
        key: "@validate_processor_configuration_parameters/REPEATED_PARAMETER",
      }),
    );
  });

  it("should throw when a required parameter is missing", () => {
    const processor = buildProcessor([
      buildParameter({ name: "field", is_required: true }),
    ]);

    expect(() =>
      validateAndParseProcessingParameters({
        parameters: [],
        processor,
        t,
      }),
    ).toThrowError(
      expect.objectContaining({
        key: "@validate_processor_configuration_parameters/MISSING_PARAMETER",
      }),
    );
  });

  it("should throw when a required parameter is provided with an empty value", () => {
    const processor = buildProcessor([
      buildParameter({ name: "field", is_required: true }),
    ]);

    expect(() =>
      validateAndParseProcessingParameters({
        parameters: [{ name: "field", value: "" }],
        processor,
        t,
      }),
    ).toThrowError(
      expect.objectContaining({
        key: "@validate_processor_configuration_parameters/MISSING_PARAMETER",
      }),
    );
  });

  it("should throw when a provided value is invalid for its type", () => {
    const processor = buildProcessor([
      buildParameter({ name: "field", type: PROCESSOR_PARAMETER_TYPE.INTEGER }),
    ]);

    expect(() =>
      validateAndParseProcessingParameters({
        parameters: [{ name: "field", value: "not-a-number" }],
        processor,
        t,
      }),
    ).toThrowError(
      expect.objectContaining({
        key: "@validate_processor_configuration_parameters/INVALID_PARAMETER",
      }),
    );
  });

  it.each([5, 0, true, false, ["a"], { text: "a" }])(
    "should throw when the value is %j instead of text, as a REST request can send it",
    value => {
      const processor = buildProcessor([
        buildParameter({
          name: "field",
          is_required: true,
          default_value: "fallback",
        }),
      ]);

      expect(() =>
        validateAndParseProcessingParameters({
          parameters: [{ name: "field", value: value as unknown as string }],
          processor,
          t,
          shouldUseRequiredDefaults: true,
        }),
      ).toThrowError(
        expect.objectContaining({
          key: "@validate_processor_configuration_parameters/INVALID_PARAMETER",
        }),
      );
    },
  );

  it("should parse and sort provided parameters by sequence", () => {
    const processor = buildProcessor([
      buildParameter({
        sequence: 2,
        name: "flag",
        type: PROCESSOR_PARAMETER_TYPE.BOOLEAN,
      }),
      buildParameter({
        sequence: 1,
        name: "count",
        type: PROCESSOR_PARAMETER_TYPE.INTEGER,
      }),
      buildParameter({
        sequence: 0,
        name: "label",
        type: PROCESSOR_PARAMETER_TYPE.STRING,
      }),
    ]);

    const result = validateAndParseProcessingParameters({
      parameters: [
        { name: "flag", value: "true" },
        { name: "count", value: "5" },
        { name: "label", value: "hello" },
      ],
      processor,
      t,
    });

    expect(result).toEqual([
      { key: "label", value: "hello" },
      { key: "count", value: "5" },
      { key: "flag", value: "true" },
    ]);
    expect(processor.configuration.parameters.map(p => p.name)).toEqual([
      "flag",
      "count",
      "label",
    ]);
  });

  it("should skip optional parameters that were not provided", () => {
    const processor = buildProcessor([
      buildParameter({ name: "optional", is_required: false }),
    ]);

    const result = validateAndParseProcessingParameters({
      parameters: [],
      processor,
      t,
    });

    expect(result).toEqual([]);
  });

  it.each(["", "   "])(
    "should skip an optional parameter provided with the blank value %j",
    value => {
      const processor = buildProcessor([
        buildParameter({
          name: "epochs",
          type: PROCESSOR_PARAMETER_TYPE.INTEGER,
        }),
        buildParameter({
          sequence: 1,
          name: "classifier",
          type: PROCESSOR_PARAMETER_TYPE.MULTI_SELECT,
          options: ["RandomForest", "KNN"],
        }),
      ]);

      const result = validateAndParseProcessingParameters({
        parameters: [
          { name: "epochs", value },
          { name: "classifier", value },
        ],
        processor,
        t,
      });

      expect(result).toEqual([]);
    },
  );

  it("should not fill an omitted optional parameter with its default value", () => {
    const processor = buildProcessor([
      buildParameter({
        name: "epochs",
        type: PROCESSOR_PARAMETER_TYPE.INTEGER,
        default_value: "20",
      }),
    ]);

    const result = validateAndParseProcessingParameters({
      parameters: [],
      processor,
      t,
    });

    expect(result).toEqual([]);
  });

  it.for([
    { given: "left out", parameters: [] },
    { given: "blank", parameters: [{ name: "samples", value: "  " }] },
  ])(
    "should use the default value of a required parameter that a new run gives $given, and never the one of an optional parameter",
    ({ parameters }) => {
      const processor = buildProcessor([
        buildParameter({
          sequence: 0,
          name: "samples",
          type: PROCESSOR_PARAMETER_TYPE.INTEGER,
          is_required: true,
          default_value: "2000",
        }),
        buildParameter({
          sequence: 1,
          name: "epochs",
          type: PROCESSOR_PARAMETER_TYPE.INTEGER,
          default_value: "20",
        }),
      ]);

      const result = validateAndParseProcessingParameters({
        parameters,
        processor,
        t,
        shouldUseRequiredDefaults: true,
      });

      expect(result).toEqual([{ key: "samples", value: "2000" }]);
    },
  );

  it.for([
    { type: PROCESSOR_PARAMETER_TYPE.STRING, value: "two words" },
    { type: PROCESSOR_PARAMETER_TYPE.INTEGER, value: "0" },
    { type: PROCESSOR_PARAMETER_TYPE.FLOAT, value: "-0.5" },
    { type: PROCESSOR_PARAMETER_TYPE.BOOLEAN, value: "false" },
    { type: PROCESSOR_PARAMETER_TYPE.FLAG, value: "false" },
    { type: PROCESSOR_PARAMETER_TYPE.SELECT, value: "KNN", options: ["KNN"] },
    {
      type: PROCESSOR_PARAMETER_TYPE.MULTI_SELECT,
      value: "RF,KNN",
      options: ["KNN", "RF"],
    },
    { type: PROCESSOR_PARAMETER_TYPE.INTEGER_LIST, value: "512,256,256" },
    { type: PROCESSOR_PARAMETER_TYPE.FLOAT_LIST, value: "0.5,-0.25" },
    { type: PROCESSOR_PARAMETER_TYPE.STRING_LIST, value: "accuracy,f1" },
  ])(
    "should use the $type default value $value of a required parameter and leave the processor unchanged",
    ({ type, value, options = null }) => {
      const processor = buildProcessor([
        buildParameter({
          name: "field",
          type,
          options,
          is_required: true,
          default_value: value,
        }),
      ]);
      const parametersBefore = structuredClone(
        processor.configuration.parameters,
      );

      const result = validateAndParseProcessingParameters({
        parameters: [],
        processor,
        t,
        shouldUseRequiredDefaults: true,
      });

      expect(result).toEqual([{ key: "field", value }]);
      expect(processor.configuration.parameters).toEqual(parametersBefore);
    },
  );

  it("should leave out an optional parameter whose stored value is null", () => {
    const processor = buildProcessor([buildParameter({ name: "field" })]);

    const result = validateAndParseProcessingParameters({
      parameters: [{ name: "field", value: null as unknown as string }],
      processor,
      t,
    });

    expect(result).toEqual([]);
  });

  it("should use the default value of a required parameter without its outer spaces", () => {
    const processor = buildProcessor([
      buildParameter({
        name: "samples",
        type: PROCESSOR_PARAMETER_TYPE.INTEGER,
        is_required: true,
        default_value: " 2000 ",
      }),
    ]);

    const result = validateAndParseProcessingParameters({
      parameters: [],
      processor,
      t,
      shouldUseRequiredDefaults: true,
    });

    expect(result).toEqual([{ key: "samples", value: "2000" }]);
  });

  it("should prefer the given value of a required parameter over its default value", () => {
    const processor = buildProcessor([
      buildParameter({
        name: "samples",
        type: PROCESSOR_PARAMETER_TYPE.INTEGER,
        is_required: true,
        default_value: "2000",
      }),
    ]);

    const result = validateAndParseProcessingParameters({
      parameters: [{ name: "samples", value: "500" }],
      processor,
      t,
      shouldUseRequiredDefaults: true,
    });

    expect(result).toEqual([{ key: "samples", value: "500" }]);
  });

  it.for([
    {
      problem: "has no default value",
      default_value: null,
      key: "@validate_processor_configuration_parameters/MISSING_PARAMETER",
    },
    {
      problem: "has a blank default value",
      default_value: "   ",
      key: "@validate_processor_configuration_parameters/MISSING_PARAMETER",
    },
    {
      problem: "has a default value of another type",
      default_value: "many",
      key: "@validate_processor_configuration_parameters/INVALID_PARAMETER",
    },
  ])(
    "should throw when a new run leaves out a required parameter that $problem",
    ({ default_value, key }) => {
      const processor = buildProcessor([
        buildParameter({
          name: "samples",
          type: PROCESSOR_PARAMETER_TYPE.INTEGER,
          is_required: true,
          default_value,
        }),
      ]);

      expect(() =>
        validateAndParseProcessingParameters({
          parameters: [],
          processor,
          t,
          shouldUseRequiredDefaults: true,
        }),
      ).toThrowError(expect.objectContaining({ key }));
    },
  );

  it("should not add the default value of a required parameter to the stored values of an existing run", () => {
    const processor = buildProcessor([
      buildParameter({
        name: "samples",
        type: PROCESSOR_PARAMETER_TYPE.INTEGER,
        is_required: true,
        default_value: "2000",
      }),
    ]);

    expect(() =>
      validateAndParseProcessingParameters({ parameters: [], processor, t }),
    ).toThrowError(
      expect.objectContaining({
        key: "@validate_processor_configuration_parameters/MISSING_PARAMETER",
      }),
    );
  });

  it("should throw when a required parameter is provided with only spaces", () => {
    const processor = buildProcessor([
      buildParameter({ name: "field", is_required: true }),
    ]);

    expect(() =>
      validateAndParseProcessingParameters({
        parameters: [{ name: "field", value: "   " }],
        processor,
        t,
      }),
    ).toThrowError(
      expect.objectContaining({
        key: "@validate_processor_configuration_parameters/MISSING_PARAMETER",
      }),
    );
  });

  it("should normalize every parameter type into the value sent to the processor", () => {
    const processor = buildProcessor([
      buildParameter({
        sequence: 0,
        name: "label",
        type: PROCESSOR_PARAMETER_TYPE.STRING,
      }),
      buildParameter({
        sequence: 1,
        name: "epochs",
        type: PROCESSOR_PARAMETER_TYPE.INTEGER,
      }),
      buildParameter({
        sequence: 2,
        name: "learning_rate",
        type: PROCESSOR_PARAMETER_TYPE.FLOAT,
      }),
      buildParameter({
        sequence: 3,
        name: "shuffle",
        type: PROCESSOR_PARAMETER_TYPE.BOOLEAN,
      }),
      buildParameter({
        sequence: 4,
        name: "use_gpu",
        type: PROCESSOR_PARAMETER_TYPE.FLAG,
      }),
      buildParameter({
        sequence: 5,
        name: "model_type",
        type: PROCESSOR_PARAMETER_TYPE.SELECT,
        options: ["adversarial", "smote"],
      }),
      buildParameter({
        sequence: 6,
        name: "classifier",
        type: PROCESSOR_PARAMETER_TYPE.MULTI_SELECT,
        options: ["RandomForest", "KNN", "DecisionTree"],
      }),
    ]);

    const result = validateAndParseProcessingParameters({
      parameters: [
        { name: "classifier", value: " DecisionTree , RandomForest " },
        { name: "model_type", value: " smote " },
        { name: "use_gpu", value: "true" },
        { name: "shuffle", value: "false" },
        { name: "learning_rate", value: " 1e-07 " },
        { name: "epochs", value: "007" },
        { name: "label", value: " hello world " },
      ],
      processor,
      t,
    });

    expect(result).toEqual([
      { key: "label", value: "hello world" },
      { key: "epochs", value: "007" },
      { key: "learning_rate", value: "1e-07" },
      { key: "shuffle", value: "false" },
      { key: "use_gpu", value: "true" },
      { key: "model_type", value: "smote" },
      { key: "classifier", value: "DecisionTree,RandomForest" },
    ]);
  });

  it.each([
    [PROCESSOR_PARAMETER_TYPE.INTEGER, null, "1.5"],
    [PROCESSOR_PARAMETER_TYPE.INTEGER, null, "x"],
    [PROCESSOR_PARAMETER_TYPE.INTEGER, null, "+5"],
    [PROCESSOR_PARAMETER_TYPE.FLOAT, null, "abc"],
    [PROCESSOR_PARAMETER_TYPE.FLOAT, null, "+1.5"],
    [PROCESSOR_PARAMETER_TYPE.FLOAT, null, "e5"],
    [PROCESSOR_PARAMETER_TYPE.FLOAT, null, ".e5"],
    [PROCESSOR_PARAMETER_TYPE.FLOAT, null, "-e5"],
    [PROCESSOR_PARAMETER_TYPE.FLOAT, null, "-."],
    [PROCESSOR_PARAMETER_TYPE.FLOAT, null, "1."],
    [PROCESSOR_PARAMETER_TYPE.FLOAT, null, "1,5"],
    [PROCESSOR_PARAMETER_TYPE.FLOAT, null, "Infinity"],
    [PROCESSOR_PARAMETER_TYPE.BOOLEAN, null, "2"],
    [PROCESSOR_PARAMETER_TYPE.BOOLEAN, null, "-1"],
    [PROCESSOR_PARAMETER_TYPE.BOOLEAN, null, "1.0"],
    [PROCESSOR_PARAMETER_TYPE.BOOLEAN, null, "truee"],
    [PROCESSOR_PARAMETER_TYPE.BOOLEAN, null, "verdadeiro"],
    [PROCESSOR_PARAMETER_TYPE.BOOLEAN, null, "constructor"],
    [PROCESSOR_PARAMETER_TYPE.BOOLEAN, null, "__proto__"],
    [PROCESSOR_PARAMETER_TYPE.FLAG, null, "2"],
    [PROCESSOR_PARAMETER_TYPE.FLAG, null, "toString"],
    [PROCESSOR_PARAMETER_TYPE.SELECT, ["adversarial", "smote"], "Smote"],
    [
      PROCESSOR_PARAMETER_TYPE.SELECT,
      ["adversarial", "smote"],
      "smote,adversarial",
    ],
    [PROCESSOR_PARAMETER_TYPE.MULTI_SELECT, ["RandomForest", "KNN"], "SVM"],
    [PROCESSOR_PARAMETER_TYPE.MULTI_SELECT, ["RandomForest", "KNN"], "KNN,SVM"],
    [PROCESSOR_PARAMETER_TYPE.MULTI_SELECT, ["RandomForest", "KNN"], "KNN,KNN"],
    [
      PROCESSOR_PARAMETER_TYPE.MULTI_SELECT,
      ["RandomForest", "KNN"],
      "KNN,,RandomForest",
    ],
    [PROCESSOR_PARAMETER_TYPE.MULTI_SELECT, ["RandomForest", "KNN"], "KNN,"],
    [PROCESSOR_PARAMETER_TYPE.INTEGER_LIST, null, "512,1.5"],
    [PROCESSOR_PARAMETER_TYPE.INTEGER_LIST, null, "512,,256"],
    [PROCESSOR_PARAMETER_TYPE.INTEGER_LIST, null, "512,"],
    [PROCESSOR_PARAMETER_TYPE.INTEGER_LIST, null, "+512"],
    [PROCESSOR_PARAMETER_TYPE.FLOAT_LIST, null, "0.5,fast"],
    [PROCESSOR_PARAMETER_TYPE.FLOAT_LIST, null, "0.5,1."],
    [PROCESSOR_PARAMETER_TYPE.FLOAT_LIST, null, "-1e-5,2"],
    [PROCESSOR_PARAMETER_TYPE.STRING_LIST, null, "accuracy,-f1"],
    [PROCESSOR_PARAMETER_TYPE.STRING_LIST, null, "accuracy,,f1"],
    [PROCESSOR_PARAMETER_TYPE.BOOLEAN_LIST, null, "true,maybe"],
    [PROCESSOR_PARAMETER_TYPE.BOOLEAN_LIST, null, "true,,false"],
    [PROCESSOR_PARAMETER_TYPE.BOOLEAN_LIST, null, "1.0"],
  ])(
    "should throw when a %s parameter with the options %j receives %j",
    (type, options, value) => {
      const processor = buildProcessor([
        buildParameter({ name: "field", type, options }),
      ]);

      expect(() =>
        validateAndParseProcessingParameters({
          parameters: [{ name: "field", value }],
          processor,
          t,
        }),
      ).toThrowError(
        expect.objectContaining({
          key: "@validate_processor_configuration_parameters/INVALID_PARAMETER",
        }),
      );
    },
  );

  it.for(
    [PROCESSOR_PARAMETER_TYPE.BOOLEAN, PROCESSOR_PARAMETER_TYPE.FLAG].flatMap(
      type => [
        ...["true", "True", "TRUE", "tRuE", "1", "yes", "Y", "on", "T"].map(
          value => ({ type, value, expected: "true" }),
        ),
        ...["false", "False", "FALSE", "0", "no", "N", "OFF", "f"].map(
          value => ({ type, value, expected: "false" }),
        ),
      ],
    ),
  )(
    "should store the $type value $value as $expected",
    ({ type, value, expected }) => {
      const processor = buildProcessor([
        buildParameter({ name: "field", type }),
      ]);

      const result = validateAndParseProcessingParameters({
        parameters: [{ name: "field", value: ` ${value} ` }],
        processor,
        t,
      });

      expect(result).toEqual([{ key: "field", value: expected }]);
    },
  );

  it.for([
    {
      type: PROCESSOR_PARAMETER_TYPE.INTEGER_LIST,
      value: " 512 , 256,256 ",
      expected: "512,256,256",
    },
    {
      type: PROCESSOR_PARAMETER_TYPE.INTEGER_LIST,
      value: "-1,2",
      expected: "-1,2",
    },
    {
      type: PROCESSOR_PARAMETER_TYPE.FLOAT_LIST,
      value: "0.5, -0.25,1e-3,-.5",
      expected: "0.5,-0.25,1e-3,-.5",
    },
    {
      type: PROCESSOR_PARAMETER_TYPE.STRING_LIST,
      value: " accuracy , f1,accuracy ",
      expected: "accuracy,f1,accuracy",
    },
    {
      type: PROCESSOR_PARAMETER_TYPE.STRING_LIST,
      value: "loss",
      expected: "loss",
    },
  ])(
    "should store the $type value $value in order, repeats included, as $expected",
    ({ type, value, expected }) => {
      const processor = buildProcessor([
        buildParameter({ name: "field", type }),
      ]);

      const result = validateAndParseProcessingParameters({
        parameters: [{ name: "field", value }],
        processor,
        t,
      });

      expect(result).toEqual([{ key: "field", value: expected }]);
    },
  );

  it("should accept a negative integer and a single multi-select option", () => {
    const processor = buildProcessor([
      buildParameter({
        sequence: 0,
        name: "label_column",
        type: PROCESSOR_PARAMETER_TYPE.INTEGER,
      }),
      buildParameter({
        sequence: 1,
        name: "classifier",
        type: PROCESSOR_PARAMETER_TYPE.MULTI_SELECT,
        options: ["RandomForest", "KNN"],
      }),
      buildParameter({
        sequence: 2,
        name: "rate",
        type: PROCESSOR_PARAMETER_TYPE.FLOAT,
      }),
    ]);

    const result = validateAndParseProcessingParameters({
      parameters: [
        { name: "label_column", value: "-1" },
        { name: "classifier", value: "KNN" },
        { name: "rate", value: "-0.5" },
      ],
      processor,
      t,
    });

    expect(result).toEqual([
      { key: "label_column", value: "-1" },
      { key: "classifier", value: "KNN" },
      { key: "rate", value: "-0.5" },
    ]);
  });

  it("should pass numbers exactly as typed, so a small negative decimal never turns into an exponent the processor reads as an option and a long integer keeps every digit", () => {
    const processor = buildProcessor([
      buildParameter({
        sequence: 0,
        name: "rate",
        type: PROCESSOR_PARAMETER_TYPE.FLOAT,
      }),
      buildParameter({
        sequence: 1,
        name: "seed",
        type: PROCESSOR_PARAMETER_TYPE.INTEGER,
      }),
    ]);

    const result = validateAndParseProcessingParameters({
      parameters: [
        { name: "rate", value: "-0.0000001" },
        { name: "seed", value: "12345678901234567890" },
      ],
      processor,
      t,
    });

    expect(result).toEqual([
      { key: "rate", value: "-0.0000001" },
      { key: "seed", value: "12345678901234567890" },
    ]);
  });

  it("should reject a choice value when the parameter has no options", () => {
    const processor = buildProcessor([
      buildParameter({
        name: "field",
        type: PROCESSOR_PARAMETER_TYPE.SELECT,
        options: null,
      }),
    ]);

    expect(() =>
      validateAndParseProcessingParameters({
        parameters: [{ name: "field", value: "anything" }],
        processor,
        t,
      }),
    ).toThrowError(
      expect.objectContaining({
        key: "@validate_processor_configuration_parameters/INVALID_PARAMETER",
      }),
    );
  });

  it("should validate values through the parameter validator map", () => {
    const validateString =
      processingParameterValidatorMap[PROCESSOR_PARAMETER_TYPE.STRING];

    expect(validateString("value", [])).toBe(true);
    expect(validateString("", [])).toBe(false);
    expect(validateString(123 as unknown as string, [])).toBe(false);
    expect(
      processingParameterValidatorMap[PROCESSOR_PARAMETER_TYPE.FLOAT]("0", []),
    ).toBe(true);
  });

  it("should parse values through the parameter type map", () => {
    expect(
      processingParameterTypeMap[PROCESSOR_PARAMETER_TYPE.FLAG]("false"),
    ).toBe("false");
    expect(
      processingParameterTypeMap[PROCESSOR_PARAMETER_TYPE.FLOAT]("2.50"),
    ).toBe("2.50");
  });

  it("should store every BOOLEAN_LIST item as true or false, in order and repeats included", () => {
    const processor = buildProcessor([
      buildParameter({
        name: "attention_mode",
        type: PROCESSOR_PARAMETER_TYPE.BOOLEAN_LIST,
      }),
    ]);

    const result = validateAndParseProcessingParameters({
      parameters: [{ name: "attention_mode", value: " False, yes ,1,OFF,t " }],
      processor,
      t,
    });

    expect(result).toEqual([
      { key: "attention_mode", value: "false,true,true,false,true" },
    ]);
  });

  it.for([
    {
      type: PROCESSOR_PARAMETER_TYPE.FLOAT_LIST,
      value: " -1e-5, 2 ",
      expected: "-1e-5,2",
    },
    {
      type: PROCESSOR_PARAMETER_TYPE.STRING_LIST,
      value: "-a, b",
      expected: "-a,b",
    },
  ])(
    "should accept items that start with a hyphen in a comma-joined $type, because the processor receives them as one value",
    ({ type, value, expected }) => {
      const processor = buildProcessor([
        buildParameter({ name: "field", type, is_comma_joined: true }),
      ]);

      const result = validateAndParseProcessingParameters({
        parameters: [{ name: "field", value }],
        processor,
        t,
      });

      expect(result).toEqual([{ key: "field", value: expected }]);
    },
  );

  it.for([
    [PROCESSOR_PARAMETER_TYPE.STRING_LIST, "a,,b"],
    [PROCESSOR_PARAMETER_TYPE.INTEGER_LIST, "512,1.5"],
    [PROCESSOR_PARAMETER_TYPE.FLOAT_LIST, "0.5,"],
  ] as const)(
    "should still throw when a comma-joined %s receives %j",
    ([type, value]) => {
      const processor = buildProcessor([
        buildParameter({ name: "field", type, is_comma_joined: true }),
      ]);

      expect(() =>
        validateAndParseProcessingParameters({
          parameters: [{ name: "field", value }],
          processor,
          t,
        }),
      ).toThrowError(
        expect.objectContaining({
          key: "@validate_processor_configuration_parameters/INVALID_PARAMETER",
        }),
      );
    },
  );
});
