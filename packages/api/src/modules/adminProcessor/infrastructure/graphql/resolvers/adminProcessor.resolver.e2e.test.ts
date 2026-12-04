import { faker } from "@faker-js/faker";
import { describe, expect, it } from "vitest";

// Util import
import { gql } from "@/test/utils/gql.util";

// Factory import
import { processingFactory } from "@modules/processing/entities/factories/processing.factory";
import { processorFactory } from "@modules/processor/entities/factories/processor.factory";

const makeProcessorInput = () => ({
  name: faker.system.fileName(),
  version: "1.0.0",
  image_tag: faker.string.alphanumeric(12),
  description: "A processor",
  tags: "one,two",
  allowed_mime_types: "image/png",
  visibility: "HIDDEN",
  configuration: {
    parameters: [
      {
        sequence: 1,
        name: "param",
        description: "A parameter",
        type: "STRING",
        is_required: false,
        default_value: null,
      },
    ],
    dataset_input_argument: "-i",
    dataset_input_value: "input",
    dataset_output_argument: "-o",
    dataset_output_value: "output",
    command: "run",
    output_result_file_glob_patterns: ["*"],
    output_metrics_file_glob_patterns: ["*"],
  },
});

describe("E2E: AdminProcessorResolver", () => {
  it("should list processors for an admin", async context => {
    const processor = await processorFactory.create();

    const response = await context
      .adminAuthorized(context.request.post("/graphql"))
      .send({
        query: gql`
          query AdminProcessors {
            adminProcessors {
              edges {
                node {
                  id
                }
              }
              totalCount
            }
          }
        `,
      });

    expect(response.status).toBe(200);
    expect(response.body.errors).toBeUndefined();
    expect(response.body.data.adminProcessors.edges).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          node: expect.objectContaining({ id: processor.id }),
        }),
      ]),
    );
  });

  it("should forbid listing processors for a non-admin", async context => {
    const response = await context
      .userAuthorized(context.request.post("/graphql"))
      .send({
        query: gql`
          query AdminProcessors {
            adminProcessors {
              totalCount
            }
          }
        `,
      });

    expect(response.body.errors).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ extensions: { code: "FORBIDDEN" } }),
      ]),
    );
    expect(response.body.data).toBeNull();
  });

  it("should show a processor for an admin", async context => {
    const processor = await processorFactory.create();

    const response = await context
      .adminAuthorized(context.request.post("/graphql"))
      .send({
        query: gql`
          query AdminProcessor($processor_id: String!) {
            adminProcessor(processor_id: $processor_id) {
              id
            }
          }
        `,
        variables: { processor_id: processor.id },
      });

    expect(response.status).toBe(200);
    expect(response.body.errors).toBeUndefined();
    expect(response.body.data.adminProcessor).toMatchObject({
      id: processor.id,
    });
  });

  it("should fail showing a processor that was not found", async context => {
    const response = await context
      .adminAuthorized(context.request.post("/graphql"))
      .send({
        query: gql`
          query AdminProcessor($processor_id: String!) {
            adminProcessor(processor_id: $processor_id) {
              id
            }
          }
        `,
        variables: { processor_id: faker.string.uuid() },
      });

    expect(response.body.errors).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          extensions: {
            code: "@admin_processor_show_service/PROCESSOR_NOT_FOUND",
          },
        }),
      ]),
    );
    expect(response.body.data).toBeNull();
  });

  it("should create a processor for an admin", async context => {
    const data = makeProcessorInput();

    const response = await context
      .adminAuthorized(context.request.post("/graphql"))
      .send({
        query: gql`
          mutation AdminProcessorCreate($data: ProcessorSchema!) {
            adminProcessorCreate(data: $data) {
              id
              name
              visibility
            }
          }
        `,
        variables: { data },
      });

    expect(response.status).toBe(200);
    expect(response.body.errors).toBeUndefined();
    expect(response.body.data.adminProcessorCreate).toMatchObject({
      name: data.name,
      visibility: "HIDDEN",
    });
  });

  it("should create a processor with every parameter type and return their options", async context => {
    const baseInput = makeProcessorInput();
    const parameters = [
      {
        sequence: 1,
        name: "learning_rate",
        description: "Learning rate",
        type: "FLOAT",
        is_required: false,
        default_value: "0.001",
        options: null,
      },
      {
        sequence: 2,
        name: "use_gpu",
        description: "Use the GPU",
        type: "FLAG",
        is_required: false,
        default_value: null,
        options: null,
      },
      {
        sequence: 3,
        name: "model_type",
        description: "Generative model",
        type: "SELECT",
        is_required: false,
        default_value: "adversarial",
        options: ["adversarial", "smote"],
      },
      {
        sequence: 4,
        name: "classifier",
        description: "Classifiers",
        type: "MULTI_SELECT",
        is_required: true,
        default_value: "RandomForest,KNN",
        options: ["RandomForest", "KNN", "DecisionTree"],
      },
      {
        sequence: 5,
        name: "save_data",
        description: "Save the generated data",
        type: "BOOLEAN",
        is_required: false,
        default_value: "false",
        options: null,
        true_value: "True",
        false_value: "",
      },
      {
        sequence: 6,
        name: "dense_layer_sizes_g",
        description: "Generator dense layer sizes",
        type: "INTEGER_LIST",
        is_required: false,
        default_value: "512,256,256",
        options: null,
        is_comma_joined: true,
      },
      {
        sequence: 7,
        name: "attention_mode",
        description: "Attention per level",
        type: "BOOLEAN_LIST",
        is_required: false,
        default_value: "false,true,true",
        options: null,
        true_value: "True",
        false_value: "",
      },
    ].map(parameter => ({
      true_value: null,
      false_value: null,
      is_comma_joined: null,
      ...parameter,
    }));
    const data = {
      ...baseInput,
      configuration: { ...baseInput.configuration, parameters },
    };

    const response = await context
      .adminAuthorized(context.request.post("/graphql"))
      .send({
        query: gql`
          mutation AdminProcessorCreate($data: ProcessorSchema!) {
            adminProcessorCreate(data: $data) {
              configuration {
                parameters {
                  sequence
                  name
                  description
                  type
                  is_required
                  default_value
                  options
                  true_value
                  false_value
                  is_comma_joined
                }
              }
            }
          }
        `,
        variables: { data },
      });

    expect(response.status).toBe(200);
    expect(response.body.errors).toBeUndefined();
    expect(
      response.body.data.adminProcessorCreate.configuration.parameters,
    ).toEqual(parameters);
  });

  it.for([
    ["SELECT", null, null, "INVALID_PARAMETER_OPTIONS", "options"],
    ["MULTI_SELECT", ["a,b"], null, "INVALID_PARAMETER_OPTIONS", "options"],
    ["STRING", ["a"], null, "INVALID_PARAMETER_OPTIONS", "options"],
    [
      "SELECT",
      ["a", "b"],
      "c",
      "INVALID_PARAMETER_DEFAULT_VALUE",
      "default value",
    ],
    [
      "MULTI_SELECT",
      ["a", "b"],
      "a,c",
      "INVALID_PARAMETER_DEFAULT_VALUE",
      "default value",
    ],
    [
      "BOOLEAN",
      null,
      "True",
      "INVALID_PARAMETER_DEFAULT_VALUE",
      "default value",
    ],
  ] as const)(
    "should fail creating a %s parameter with the options %j and the default value %j",
    async ([type, options, defaultValue, errorKey, errorSubject], context) => {
      const baseInput = makeProcessorInput();
      const data = {
        ...baseInput,
        configuration: {
          ...baseInput.configuration,
          parameters: [
            {
              sequence: 1,
              name: "field",
              description: "A parameter",
              type,
              is_required: false,
              default_value: defaultValue,
              options,
            },
          ],
        },
      };

      const response = await context
        .adminAuthorized(context.request.post("/graphql"))
        .send({
          query: gql`
            mutation AdminProcessorCreate($data: ProcessorSchema!) {
              adminProcessorCreate(data: $data) {
                id
              }
            }
          `,
          variables: { data },
        });

      expect(response.body.errors).toEqual([
        expect.objectContaining({
          message: `Invalid ${errorSubject} for parameter field.`,
          extensions: {
            code: `@validate_processor_configuration_parameters/${errorKey}`,
          },
        }),
      ]);
      expect(response.body.data).toBeNull();
    },
  );

  it.for([
    ["BOOLEAN", "True", "True"],
    ["BOOLEAN", "0", null],
    ["STRING", "True", null],
  ] as const)(
    "should fail creating a %s parameter that sends %j for true and %j for false",
    async ([type, trueValue, falseValue], context) => {
      const baseInput = makeProcessorInput();
      const data = {
        ...baseInput,
        configuration: {
          ...baseInput.configuration,
          parameters: [
            {
              sequence: 1,
              name: "field",
              description: "A parameter",
              type,
              is_required: false,
              default_value: null,
              options: null,
              true_value: trueValue,
              false_value: falseValue,
            },
          ],
        },
      };

      const response = await context
        .adminAuthorized(context.request.post("/graphql"))
        .send({
          query: gql`
            mutation AdminProcessorCreate($data: ProcessorSchema!) {
              adminProcessorCreate(data: $data) {
                id
              }
            }
          `,
          variables: { data },
        });

      expect(response.body.errors).toEqual([
        expect.objectContaining({
          message: "Invalid true or false text for parameter field.",
          extensions: {
            code: "@validate_processor_configuration_parameters/INVALID_PARAMETER_BOOLEAN_VALUES",
          },
        }),
      ]);
      expect(response.body.data).toBeNull();
    },
  );

  it("should fail creating a STRING parameter that is comma-joined", async context => {
    const baseInput = makeProcessorInput();
    const data = {
      ...baseInput,
      configuration: {
        ...baseInput.configuration,
        parameters: [
          {
            sequence: 1,
            name: "field",
            description: "A parameter",
            type: "STRING",
            is_required: false,
            default_value: null,
            options: null,
            is_comma_joined: true,
          },
        ],
      },
    };

    const response = await context
      .adminAuthorized(context.request.post("/graphql"))
      .send({
        query: gql`
          mutation AdminProcessorCreate($data: ProcessorSchema!) {
            adminProcessorCreate(data: $data) {
              id
            }
          }
        `,
        variables: { data },
      });

    expect(response.body.errors).toEqual([
      expect.objectContaining({
        message: "Parameter field is not a list and cannot be comma-joined.",
        extensions: {
          code: "@validate_processor_configuration_parameters/INVALID_PARAMETER_COMMA_JOINED",
        },
      }),
    ]);
    expect(response.body.data).toBeNull();
  });

  it("should fail creating a required FLAG parameter", async context => {
    const baseInput = makeProcessorInput();
    const data = {
      ...baseInput,
      configuration: {
        ...baseInput.configuration,
        parameters: [
          {
            sequence: 1,
            name: "use_gpu",
            description: "Use the GPU",
            type: "FLAG",
            is_required: true,
            default_value: null,
            options: null,
          },
        ],
      },
    };

    const response = await context
      .adminAuthorized(context.request.post("/graphql"))
      .send({
        query: gql`
          mutation AdminProcessorCreate($data: ProcessorSchema!) {
            adminProcessorCreate(data: $data) {
              id
            }
          }
        `,
        variables: { data },
      });

    expect(response.body.errors).toEqual([
      expect.objectContaining({
        message: "Parameter use_gpu is a FLAG and cannot be required.",
        extensions: {
          code: "@validate_processor_configuration_parameters/REQUIRED_FLAG_PARAMETER",
        },
      }),
    ]);
    expect(response.body.data).toBeNull();
  });

  it("should fail creating a processor for a non-admin", async context => {
    const response = await context
      .userAuthorized(context.request.post("/graphql"))
      .send({
        query: gql`
          mutation AdminProcessorCreate($data: ProcessorSchema!) {
            adminProcessorCreate(data: $data) {
              id
            }
          }
        `,
        variables: { data: makeProcessorInput() },
      });

    expect(response.body.errors).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ extensions: { code: "FORBIDDEN" } }),
      ]),
    );
    expect(response.body.data).toBeNull();
  });

  it("should fail creating a processor that already exists", async context => {
    const existing = await processorFactory.create();
    const data = { ...makeProcessorInput(), image_tag: existing.image_tag };

    const response = await context
      .adminAuthorized(context.request.post("/graphql"))
      .send({
        query: gql`
          mutation AdminProcessorCreate($data: ProcessorSchema!) {
            adminProcessorCreate(data: $data) {
              id
            }
          }
        `,
        variables: { data },
      });

    expect(response.body.errors).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          extensions: {
            code: "@admin_processor_create_service/PROCESSOR_ALREADY_EXISTS",
          },
        }),
      ]),
    );
    expect(response.body.data).toBeNull();
  });

  it("should update a processor for an admin", async context => {
    const processor = await processorFactory.create();
    const data = { ...makeProcessorInput(), name: "Updated Processor" };

    const response = await context
      .adminAuthorized(context.request.post("/graphql"))
      .send({
        query: gql`
          mutation AdminProcessorUpdate(
            $processor_id: String!
            $data: ProcessorSchema!
          ) {
            adminProcessorUpdate(processor_id: $processor_id, data: $data) {
              id
              name
            }
          }
        `,
        variables: { processor_id: processor.id, data },
      });

    expect(response.status).toBe(200);
    expect(response.body.errors).toBeUndefined();
    expect(response.body.data.adminProcessorUpdate).toMatchObject({
      id: processor.id,
      name: "Updated Processor",
    });
  });

  it("should fail updating a processor that was not found", async context => {
    const data = makeProcessorInput();

    const response = await context
      .adminAuthorized(context.request.post("/graphql"))
      .send({
        query: gql`
          mutation AdminProcessorUpdate(
            $processor_id: String!
            $data: ProcessorSchema!
          ) {
            adminProcessorUpdate(processor_id: $processor_id, data: $data) {
              id
            }
          }
        `,
        variables: { processor_id: faker.string.uuid(), data },
      });

    expect(response.body.errors).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          extensions: {
            code: "@admin_processor_update_service/PROCESSOR_NOT_FOUND",
          },
        }),
      ]),
    );
    expect(response.body.data).toBeNull();
  });

  it("should delete a processor for an admin", async context => {
    const processor = await processorFactory.create();

    const response = await context
      .adminAuthorized(context.request.post("/graphql"))
      .send({
        query: gql`
          mutation AdminProcessorDelete($processor_id: String!) {
            adminProcessorDelete(processor_id: $processor_id) {
              id
            }
          }
        `,
        variables: { processor_id: processor.id },
      });

    expect(response.status).toBe(200);
    expect(response.body.errors).toBeUndefined();
    expect(response.body.data.adminProcessorDelete).toMatchObject({
      id: processor.id,
    });
  });

  it("should fail deleting a processor that is in use", async context => {
    const processor = await processorFactory.create();
    await processingFactory.create({}, { associations: { processor } });

    const response = await context
      .adminAuthorized(context.request.post("/graphql"))
      .send({
        query: gql`
          mutation AdminProcessorDelete($processor_id: String!) {
            adminProcessorDelete(processor_id: $processor_id) {
              id
            }
          }
        `,
        variables: { processor_id: processor.id },
      });

    expect(response.body.errors).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          extensions: {
            code: "@admin_processor_delete_service/PROCESSOR_IN_USE",
          },
        }),
      ]),
    );
    expect(response.body.data).toBeNull();
  });

  it("should fail deleting a processor that was not found", async context => {
    const response = await context
      .adminAuthorized(context.request.post("/graphql"))
      .send({
        query: gql`
          mutation AdminProcessorDelete($processor_id: String!) {
            adminProcessorDelete(processor_id: $processor_id) {
              id
            }
          }
        `,
        variables: { processor_id: faker.string.uuid() },
      });

    expect(response.body.errors).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          extensions: {
            code: "@admin_processor_delete_service/PROCESSOR_NOT_FOUND",
          },
        }),
      ]),
    );
    expect(response.body.data).toBeNull();
  });
});
