import { faker } from "@faker-js/faker";
import { describe, expect, it } from "vitest";

// Util import
import { gql } from "@/test/utils/gql.util";

// Enum import
import { DATASET_VISIBILITY } from "@modules/dataset/types/datasetVisibility.enum";
import { FILE_PROVIDER_STATUS } from "@modules/file/types/fileProviderStatus.enum";
import { PROCESSING_STATUS } from "@modules/processing/types/processingStatus.enum";
import { PROCESSING_VISIBILITY } from "@modules/processing/types/processingVisibility.enum";
import { PROCESSOR_PARAMETER_TYPE } from "@modules/processor/types/processorParameterType.enum";
import { PROCESSOR_VISIBILITY } from "@modules/processor/types/processorVisibility.enum";

// Factory import
import { datasetFactory } from "@modules/dataset/entities/factories/dataset.factory";
import { fileFactory } from "@modules/file/entities/factories/file.factory";
import { processingFactory } from "@modules/processing/entities/factories/processing.factory";
import { processorFactory } from "@modules/processor/entities/factories/processor.factory";
import { userFactory } from "@modules/user/entities/factories/user.factory";

const validProcessorConfiguration = {
  parameters: [
    {
      sequence: 1,
      name: "alpha",
      description: "alpha description",
      type: PROCESSOR_PARAMETER_TYPE.STRING,
      is_required: false,
      default_value: null,
    },
  ],
  dataset_input_argument: "--input",
  dataset_input_value: "input.csv",
  dataset_output_argument: "--output",
  dataset_output_value: "output",
  command: "run",
  output_result_file_glob_patterns: ["*"],
  output_metrics_file_glob_patterns: ["*"],
};

describe("E2E: UserProcessingResolver", () => {
  const seedOwnedProcessing = async (params: {
    email: string;
    owned?: boolean;
    visibility?: PROCESSING_VISIBILITY;
    status?: PROCESSING_STATUS;
    started_at?: Date | null;
    finished_at?: Date | null;
  }) => {
    const user = await userFactory.create({ email: params.email });
    const owner = params.owned === false ? await userFactory.create() : user;
    const dataset = await datasetFactory.create({
      visibility: DATASET_VISIBILITY.PUBLIC,
    });
    const processor = await processorFactory.create({
      visibility: PROCESSOR_VISIBILITY.PUBLIC,
    });
    const processing = await processingFactory.create(
      {
        visibility: params.visibility ?? PROCESSING_VISIBILITY.PRIVATE,
        status: params.status ?? PROCESSING_STATUS.PENDING,
        started_at: params.started_at ?? null,
        finished_at: params.finished_at ?? null,
      },
      { associations: { user: owner, dataset, processor } },
    );

    return { user, dataset, processor, processing };
  };

  it("should return an error listing processes filtered by a dataset that was not found", async context => {
    await userFactory.create({ email: context.userSession.email });

    const response = await context
      .userAuthorized(context.request.post("/graphql"))
      .send({
        query: gql`
          query UserProcesses($dataset_id: String) {
            userProcesses(dataset_id: $dataset_id) {
              edges {
                node {
                  id
                }
              }
            }
          }
        `,
        variables: { dataset_id: faker.string.uuid() },
      });

    expect(response.body.errors).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          extensions: { code: "@processing_guard/DATASET_NOT_FOUND" },
        }),
      ]),
    );
    expect(response.body.data).toBeNull();
  });

  it("should return an error listing processes when unauthorized", async context => {
    const response = await context
      .userAuthorized(context.request.post("/graphql"))
      .set("Authorization", `Bearer someToken`)
      .send({
        query: gql`
          query UserProcesses {
            userProcesses {
              edges {
                node {
                  id
                }
              }
            }
          }
        `,
      });

    expect(response.body.errors).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ extensions: { code: "UNAUTHORIZED" } }),
      ]),
    );
    expect(response.body.data).toBeNull();
  });

  it("should return an error showing a processing that was not found", async context => {
    await userFactory.create({ email: context.userSession.email });

    const response = await context
      .userAuthorized(context.request.post("/graphql"))
      .send({
        query: gql`
          query UserProcessing($processing_id: String!) {
            userProcessing(processing_id: $processing_id) {
              id
            }
          }
        `,
        variables: { processing_id: faker.string.uuid() },
      });

    expect(response.body.errors).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          extensions: { code: "@processing_guard/PROCESSING_NOT_FOUND" },
        }),
      ]),
    );
    expect(response.body.data).toBeNull();
  });

  it("should return an error requesting a dataset processing when unauthorized", async context => {
    const response = await context
      .userAuthorized(context.request.post("/graphql"))
      .set("Authorization", `Bearer someToken`)
      .send({
        query: gql`
          mutation UserRequestDatasetProcessing(
            $data: RequestDatasetProcessingSchema!
          ) {
            userRequestDatasetProcessing(data: $data) {
              id
            }
          }
        `,
        variables: {
          data: {
            processor_id: faker.string.uuid(),
            dataset_id: faker.string.uuid(),
            parameters: [],
          },
        },
      });

    expect(response.body.errors).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ extensions: { code: "UNAUTHORIZED" } }),
      ]),
    );
    expect(response.body.data).toBeNull();
  });

  it("should return an error getting the time estimation for a dataset that was not found", async context => {
    const user = await userFactory.create({
      email: context.userSession.email,
    });
    const processor = await processorFactory.create({
      visibility: PROCESSOR_VISIBILITY.PUBLIC,
    });

    const response = await context
      .userAuthorized(context.request.post("/graphql"))
      .send({
        query: gql`
          query UserProcessingTimeEstimation(
            $dataset_id: String!
            $processor_id: String!
          ) {
            userProcessingTimeEstimation(
              dataset_id: $dataset_id
              processor_id: $processor_id
            ) {
              dataset_id
            }
          }
        `,
        variables: {
          dataset_id: faker.string.uuid(),
          processor_id: processor.id,
        },
      });

    expect(response.body.errors).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          extensions: { code: "@processing_guard/DATASET_NOT_FOUND" },
        }),
      ]),
    );
    expect(response.body.data).toBeNull();
    expect(user).toBeDefined();
  });

  it("should return an error getting the estimated finish for a processing that was not found", async context => {
    await userFactory.create({ email: context.userSession.email });

    const response = await context
      .userAuthorized(context.request.post("/graphql"))
      .send({
        query: gql`
          query UserProcessingEstimatedFinish($processing_id: String!) {
            userProcessingEstimatedFinish(processing_id: $processing_id) {
              processing_id
            }
          }
        `,
        variables: { processing_id: faker.string.uuid() },
      });

    expect(response.body.errors).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          extensions: { code: "@processing_guard/PROCESSING_NOT_FOUND" },
        }),
      ]),
    );
    expect(response.body.data).toBeNull();
  });

  it("should list user processes", async context => {
    const { processing } = await seedOwnedProcessing({
      email: context.userSession.email,
    });

    const response = await context
      .userAuthorized(context.request.post("/graphql"))
      .send({
        query: gql`
          query UserProcesses {
            userProcesses {
              edges {
                node {
                  id
                }
              }
            }
          }
        `,
      });

    expect(response.status).toBe(200);
    expect(response.body.errors).toBeUndefined();
    expect(response.body.data.userProcesses.edges).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          node: expect.objectContaining({ id: processing.id }),
        }),
      ]),
    );
  });

  it("should exclude a private processing owned by another user from the list", async context => {
    await userFactory.create({ email: context.userSession.email });
    const { processing: otherPrivateProcessing } = await seedOwnedProcessing({
      email: faker.internet.email(),
      owned: false,
      visibility: PROCESSING_VISIBILITY.PRIVATE,
    });

    const response = await context
      .userAuthorized(context.request.post("/graphql"))
      .send({
        query: gql`
          query UserProcesses {
            userProcesses {
              edges {
                node {
                  id
                }
              }
            }
          }
        `,
      });

    expect(response.status).toBe(200);
    expect(response.body.errors).toBeUndefined();
    expect(
      response.body.data.userProcesses.edges.map((edge: any) => edge.node.id),
    ).not.toContain(otherPrivateProcessing.id);
  });

  it("should show a user processing", async context => {
    const { processing } = await seedOwnedProcessing({
      email: context.userSession.email,
    });

    const response = await context
      .userAuthorized(context.request.post("/graphql"))
      .send({
        query: gql`
          query UserProcessing($processing_id: String!) {
            userProcessing(processing_id: $processing_id) {
              id
              status
              visibility
            }
          }
        `,
        variables: { processing_id: processing.id },
      });

    expect(response.status).toBe(200);
    expect(response.body.errors).toBeUndefined();
    expect(response.body.data.userProcessing).toMatchObject({
      id: processing.id,
    });
  });

  it("should return an error showing a private processing owned by another user", async context => {
    const { processing } = await seedOwnedProcessing({
      email: context.userSession.email,
      owned: false,
      visibility: PROCESSING_VISIBILITY.PRIVATE,
    });

    const response = await context
      .userAuthorized(context.request.post("/graphql"))
      .send({
        query: gql`
          query UserProcessing($processing_id: String!) {
            userProcessing(processing_id: $processing_id) {
              id
            }
          }
        `,
        variables: { processing_id: processing.id },
      });

    expect(response.body.errors).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          extensions: { code: "@processing_guard/PROCESSOR_NOT_PUBLIC" },
        }),
      ]),
    );
    expect(response.body.data).toBeNull();
  });

  describe("waiting for a processing", () => {
    const USER_PROCESSING_WAIT_QUERY = gql`
      query UserProcessingWait($processing_id: String!, $timeout_seconds: Int) {
        userProcessingWait(
          processing_id: $processing_id
          timeout_seconds: $timeout_seconds
        ) {
          id
          status
          visibility
          user_id
        }
      }
    `;

    it("should return a processing that already finished at once", async context => {
      const { user, processing } = await seedOwnedProcessing({
        email: context.userSession.email,
        status: PROCESSING_STATUS.SUCCEEDED,
      });
      const startedAt = performance.now();

      const response = await context
        .userAuthorized(context.request.post("/graphql"))
        .send({
          query: USER_PROCESSING_WAIT_QUERY,
          variables: { processing_id: processing.id, timeout_seconds: 90 },
        });

      expect(performance.now() - startedAt).toBeLessThan(10000);
      expect(response.status).toBe(200);
      expect(response.body.errors).toBeUndefined();
      expect(response.body.data.userProcessingWait).toEqual({
        id: processing.id,
        status: PROCESSING_STATUS.SUCCEEDED,
        visibility: PROCESSING_VISIBILITY.PRIVATE,
        user_id: user.id,
      });
    });

    const ALIASED_WAITS_QUERY = (aliases: string[]) =>
      `query AliasedWaits($processing_id: String!) { ${aliases
        .map(
          alias =>
            `${alias}: userProcessingWait(processing_id: $processing_id, timeout_seconds: 1) { id status }`,
        )
        .join(" ")} }`;

    it("should answer five waits of a user sent in one request with aliases", async context => {
      const { processing } = await seedOwnedProcessing({
        email: context.userSession.email,
        status: PROCESSING_STATUS.RUNNING,
        started_at: new Date(),
      });
      const aliases = ["w1", "w2", "w3", "w4", "w5"];

      const response = await context
        .userAuthorized(context.request.post("/graphql"))
        .send({
          query: ALIASED_WAITS_QUERY(aliases),
          variables: { processing_id: processing.id },
        });

      expect(response.body.errors).toBeUndefined();
      expect(response.body.data).toEqual(
        Object.fromEntries(
          aliases.map(alias => [
            alias,
            { id: processing.id, status: PROCESSING_STATUS.RUNNING },
          ]),
        ),
      );
    });

    it("should refuse the sixth wait of a user sent in one request with aliases", async context => {
      const { processing } = await seedOwnedProcessing({
        email: context.userSession.email,
        status: PROCESSING_STATUS.RUNNING,
        started_at: new Date(),
      });

      const response = await context
        .userAuthorized(context.request.post("/graphql"))
        .send({
          query: ALIASED_WAITS_QUERY(["w1", "w2", "w3", "w4", "w5", "w6"]),
          variables: { processing_id: processing.id },
        });

      expect(response.body.data).toBeNull();
      expect(response.body.errors).toEqual([
        expect.objectContaining({
          message:
            "You are already waiting for 5 processing runs. Wait until one of them returns, then try again.",
          path: ["w6"],
          extensions: { code: "@user_processing_wait_service/TOO_MANY_WAITS" },
        }),
      ]);
    });

    it("should return a processing as soon as it finishes during the wait", async context => {
      const { user, processing } = await seedOwnedProcessing({
        email: context.userSession.email,
        status: PROCESSING_STATUS.RUNNING,
        started_at: new Date(),
      });
      const startedAt = performance.now();

      const waiting = context
        .userAuthorized(context.request.post("/graphql"))
        .send({
          query: USER_PROCESSING_WAIT_QUERY,
          variables: { processing_id: processing.id, timeout_seconds: 10 },
        })
        .then(response => response);
      await new Promise(resolve => {
        setTimeout(resolve, 1500);
      });
      await context.repositories.ProcessingRepository.updateOne(
        { id: processing.id },
        { status: PROCESSING_STATUS.SUCCEEDED, finished_at: new Date() },
      );
      const response = await waiting;

      expect(performance.now() - startedAt).toBeLessThan(4000);
      expect(response.status).toBe(200);
      expect(response.body.errors).toBeUndefined();
      expect(response.body.data.userProcessingWait).toEqual({
        id: processing.id,
        status: PROCESSING_STATUS.SUCCEEDED,
        visibility: PROCESSING_VISIBILITY.PRIVATE,
        user_id: user.id,
      });
    });

    it("should return the current state of a processing still running when the timeout ends", async context => {
      const { user, processing } = await seedOwnedProcessing({
        email: context.userSession.email,
        status: PROCESSING_STATUS.RUNNING,
        started_at: new Date(),
      });
      const startedAt = performance.now();

      const response = await context
        .userAuthorized(context.request.post("/graphql"))
        .send({
          query: USER_PROCESSING_WAIT_QUERY,
          variables: { processing_id: processing.id, timeout_seconds: 1 },
        });

      expect(performance.now() - startedAt).toBeGreaterThanOrEqual(1000);
      expect(performance.now() - startedAt).toBeLessThan(3000);
      expect(response.status).toBe(200);
      expect(response.body.errors).toBeUndefined();
      expect(response.body.data.userProcessingWait).toEqual({
        id: processing.id,
        status: PROCESSING_STATUS.RUNNING,
        visibility: PROCESSING_VISIBILITY.PRIVATE,
        user_id: user.id,
      });
    });

    it("should return a PUBLIC processing owned by another user", async context => {
      const { processing } = await seedOwnedProcessing({
        email: context.userSession.email,
        owned: false,
        visibility: PROCESSING_VISIBILITY.PUBLIC,
        status: PROCESSING_STATUS.FAILED,
      });

      const response = await context
        .userAuthorized(context.request.post("/graphql"))
        .send({
          query: USER_PROCESSING_WAIT_QUERY,
          variables: { processing_id: processing.id },
        });

      expect(response.body.errors).toBeUndefined();
      expect(response.body.data.userProcessingWait).toEqual({
        id: processing.id,
        status: PROCESSING_STATUS.FAILED,
        visibility: PROCESSING_VISIBILITY.PUBLIC,
        user_id: processing.user_id,
      });
    });

    it("should return an error waiting for a private processing owned by another user", async context => {
      const { processing } = await seedOwnedProcessing({
        email: context.userSession.email,
        owned: false,
        visibility: PROCESSING_VISIBILITY.PRIVATE,
        status: PROCESSING_STATUS.SUCCEEDED,
      });

      const response = await context
        .userAuthorized(context.request.post("/graphql"))
        .send({
          query: USER_PROCESSING_WAIT_QUERY,
          variables: { processing_id: processing.id },
        });

      expect(response.body.errors).toEqual([
        expect.objectContaining({
          extensions: { code: "@processing_guard/PROCESSOR_NOT_PUBLIC" },
        }),
      ]);
      expect(response.body.data).toBeNull();
    });

    it("should let an admin wait for a private processing owned by another user", async context => {
      await userFactory.create({ email: context.adminSession.email });
      const { processing } = await seedOwnedProcessing({
        email: faker.internet.email(),
        owned: false,
        visibility: PROCESSING_VISIBILITY.PRIVATE,
        status: PROCESSING_STATUS.CANCELLED,
      });

      const response = await context
        .adminAuthorized(context.request.post("/graphql"))
        .send({
          query: USER_PROCESSING_WAIT_QUERY,
          variables: { processing_id: processing.id, timeout_seconds: 90 },
        });

      expect(response.body.errors).toBeUndefined();
      expect(response.body.data.userProcessingWait).toEqual({
        id: processing.id,
        status: PROCESSING_STATUS.CANCELLED,
        visibility: PROCESSING_VISIBILITY.PRIVATE,
        user_id: processing.user_id,
      });
    });

    it("should return an error waiting for a processing that was not found", async context => {
      await userFactory.create({ email: context.userSession.email });

      const response = await context
        .userAuthorized(context.request.post("/graphql"))
        .send({
          query: USER_PROCESSING_WAIT_QUERY,
          variables: { processing_id: faker.string.uuid() },
        });

      expect(response.body.errors).toEqual([
        expect.objectContaining({
          extensions: { code: "@processing_guard/PROCESSING_NOT_FOUND" },
        }),
      ]);
      expect(response.body.data).toBeNull();
    });

    it("should return an error waiting for a processing when unauthorized", async context => {
      const response = await context
        .userAuthorized(context.request.post("/graphql"))
        .set("Authorization", `Bearer someToken`)
        .send({
          query: USER_PROCESSING_WAIT_QUERY,
          variables: { processing_id: faker.string.uuid() },
        });

      expect(response.body.errors).toEqual([
        expect.objectContaining({ extensions: { code: "UNAUTHORIZED" } }),
      ]);
      expect(response.body.data).toBeNull();
    });

    it.for([
      [0, { min: "timeout_seconds must not be less than 1" }],
      [91, { max: "timeout_seconds must not be greater than 90" }],
    ] as const)(
      "should return an error waiting for a processing with a timeout of %i seconds",
      async ([timeout_seconds, constraints], context) => {
        const { processing } = await seedOwnedProcessing({
          email: context.userSession.email,
          status: PROCESSING_STATUS.RUNNING,
        });

        const response = await context
          .userAuthorized(context.request.post("/graphql"))
          .send({
            query: USER_PROCESSING_WAIT_QUERY,
            variables: { processing_id: processing.id, timeout_seconds },
          });

        expect(response.body.errors).toEqual([
          expect.objectContaining({
            message: "Argument Validation Error",
            extensions: expect.objectContaining({
              code: "GRAPHQL_VALIDATION_FAILED",
              validationErrors: [
                expect.objectContaining({
                  property: "timeout_seconds",
                  value: timeout_seconds,
                  constraints,
                }),
              ],
            }),
          }),
        ]);
        expect(response.body.data).toBeNull();
      },
    );
  });

  it("should request a dataset processing", async context => {
    const user = await userFactory.create({
      email: context.userSession.email,
    });
    const processor = await processorFactory.create({
      visibility: PROCESSOR_VISIBILITY.PUBLIC,
      configuration: validProcessorConfiguration,
    });
    const file = await fileFactory.create({
      provider_status: FILE_PROVIDER_STATUS.READY,
      public_url: "https://example.com/file.csv",
      public_url_expires_at: faker.date.future(),
    });
    const dataset = await datasetFactory.create(
      {
        user_id: user.id,
        visibility: DATASET_VISIBILITY.PUBLIC,
      },
      { associations: { file } },
    );

    const response = await context
      .userAuthorized(context.request.post("/graphql"))
      .send({
        query: gql`
          mutation UserRequestDatasetProcessing(
            $data: RequestDatasetProcessingSchema!
          ) {
            userRequestDatasetProcessing(data: $data) {
              id
              status
              visibility
            }
          }
        `,
        variables: {
          data: {
            processor_id: processor.id,
            dataset_id: dataset.id,
            parameters: [],
          },
        },
      });

    expect(response.status).toBe(200);
    expect(response.body.errors).toBeUndefined();
    expect(response.body.data.userRequestDatasetProcessing).toMatchObject({
      status: PROCESSING_STATUS.PENDING,
      visibility: PROCESSING_VISIBILITY.PRIVATE,
    });
  });

  const typedProcessorConfiguration = {
    ...validProcessorConfiguration,
    parameters: [
      {
        sequence: 1,
        name: "epochs",
        description: "Training epochs",
        type: PROCESSOR_PARAMETER_TYPE.INTEGER,
        is_required: true,
        default_value: "20",
        options: null,
      },
      {
        sequence: 2,
        name: "learning_rate",
        description: "Learning rate",
        type: PROCESSOR_PARAMETER_TYPE.FLOAT,
        is_required: false,
        default_value: null,
        options: null,
      },
      {
        sequence: 3,
        name: "use_gpu",
        description: "Use the GPU",
        type: PROCESSOR_PARAMETER_TYPE.FLAG,
        is_required: false,
        default_value: null,
        options: null,
      },
      {
        sequence: 4,
        name: "model_type",
        description: "Generative model",
        type: PROCESSOR_PARAMETER_TYPE.SELECT,
        is_required: false,
        default_value: "adversarial",
        options: ["adversarial", "smote"],
      },
      {
        sequence: 5,
        name: "classifier",
        description: "Classifiers",
        type: PROCESSOR_PARAMETER_TYPE.MULTI_SELECT,
        is_required: false,
        default_value: null,
        options: ["RandomForest", "KNN", "DecisionTree"],
      },
      {
        sequence: 6,
        name: "save_data",
        description: "Save generated data",
        type: PROCESSOR_PARAMETER_TYPE.SELECT,
        is_required: false,
        default_value: null,
        options: ["True", "False"],
      },
      {
        sequence: 7,
        name: "label",
        description: "Run label",
        type: PROCESSOR_PARAMETER_TYPE.STRING,
        is_required: false,
        default_value: null,
        options: null,
      },
      {
        sequence: 8,
        name: "shuffle",
        description: "Shuffle the rows",
        type: PROCESSOR_PARAMETER_TYPE.BOOLEAN,
        is_required: false,
        default_value: null,
        options: null,
        true_value: "True",
        false_value: "",
      },
      {
        sequence: 9,
        name: "dropout",
        description: "Dropout rate",
        type: PROCESSOR_PARAMETER_TYPE.FLOAT,
        is_required: false,
        default_value: null,
        options: null,
      },
      {
        sequence: 10,
        name: "run_name",
        description: "Run name",
        type: PROCESSOR_PARAMETER_TYPE.STRING,
        is_required: false,
        default_value: null,
        options: null,
      },
      {
        sequence: 11,
        name: "dense_layer_sizes_g",
        description: "Generator dense layer sizes",
        type: PROCESSOR_PARAMETER_TYPE.INTEGER_LIST,
        is_required: false,
        default_value: null,
        options: null,
      },
      {
        sequence: 12,
        name: "dropout_rates",
        description: "Dropout rates",
        type: PROCESSOR_PARAMETER_TYPE.FLOAT_LIST,
        is_required: false,
        default_value: null,
        options: null,
      },
      {
        sequence: 13,
        name: "training_metric",
        description: "Training metrics",
        type: PROCESSOR_PARAMETER_TYPE.STRING_LIST,
        is_required: false,
        default_value: null,
        options: null,
      },
      {
        sequence: 14,
        name: "attention_mode",
        description: "Attention per level",
        type: PROCESSOR_PARAMETER_TYPE.BOOLEAN_LIST,
        is_required: false,
        default_value: null,
        options: null,
        true_value: "True",
        false_value: "",
      },
      {
        sequence: 15,
        name: "offsets",
        description: "Offsets passed as one comma-separated value",
        type: PROCESSOR_PARAMETER_TYPE.FLOAT_LIST,
        is_required: false,
        default_value: null,
        options: null,
        is_comma_joined: true,
      },
    ],
  };

  const seedTypedProcessorRequest = async (email: string) => {
    const user = await userFactory.create({ email });
    const processor = await processorFactory.create({
      visibility: PROCESSOR_VISIBILITY.PUBLIC,
      configuration: typedProcessorConfiguration,
    });
    const file = await fileFactory.create({
      provider_status: FILE_PROVIDER_STATUS.READY,
      public_url: "https://example.com/file.csv",
      public_url_expires_at: faker.date.future(),
    });
    const dataset = await datasetFactory.create(
      { user_id: user.id, visibility: DATASET_VISIBILITY.PUBLIC },
      { associations: { file } },
    );

    return { processor, dataset };
  };

  const requestProcessingMutation = gql`
    mutation UserRequestDatasetProcessing(
      $data: RequestDatasetProcessingSchema!
    ) {
      userRequestDatasetProcessing(data: $data) {
        id
      }
    }
  `;

  it("should store a value of every parameter type in the form sent to the processor and leave out optional parameters that are blank or omitted", async context => {
    const { processor, dataset } = await seedTypedProcessorRequest(
      context.userSession.email,
    );

    const response = await context
      .userAuthorized(context.request.post("/graphql"))
      .send({
        query: requestProcessingMutation,
        variables: {
          data: {
            processor_id: processor.id,
            dataset_id: dataset.id,
            parameters: [
              { name: "epochs", value: "050" },
              { name: "learning_rate", value: "" },
              { name: "use_gpu", value: "ON" },
              { name: "classifier", value: "KNN, RandomForest" },
              { name: "save_data", value: "False" },
              { name: "label", value: "   " },
              { name: "shuffle", value: "YES" },
              { name: "dropout", value: " 0.5 " },
              { name: "run_name", value: " run  one\tlast " },
              { name: "dense_layer_sizes_g", value: " 512, 256 ,256" },
              { name: "dropout_rates", value: "0.2,-0.5" },
              { name: "training_metric", value: "accuracy, accuracy" },
              { name: "attention_mode", value: "No, yes,1" },
              { name: "offsets", value: "-1e-5, 2" },
            ],
          },
        },
      });

    expect(response.status).toBe(200);
    expect(response.body.errors).toBeUndefined();
    const processing = await context.repositories.ProcessingRepository.findOne({
      id: response.body.data.userRequestDatasetProcessing.id,
    });
    expect(processing?.configuration).toEqual([
      { key: "epochs", value: "050" },
      { key: "use_gpu", value: "true" },
      { key: "classifier", value: "KNN,RandomForest" },
      { key: "save_data", value: "False" },
      { key: "shuffle", value: "true" },
      { key: "dropout", value: "0.5" },
      { key: "run_name", value: "run  one\tlast" },
      { key: "dense_layer_sizes_g", value: "512,256,256" },
      { key: "dropout_rates", value: "0.2,-0.5" },
      { key: "training_metric", value: "accuracy,accuracy" },
      { key: "attention_mode", value: "false,true,true" },
      { key: "offsets", value: "-1e-5,2" },
    ]);
  });

  it.for([
    ["classifier", "KNN,SVM"],
    ["classifier", "KNN,KNN"],
    ["model_type", "wasserstein"],
    ["learning_rate", "fast"],
    ["use_gpu", "maybe"],
    ["shuffle", "2"],
    ["dense_layer_sizes_g", "512,abc"],
    ["dropout_rates", "-1e-5"],
    ["training_metric", "accuracy,-f1"],
    ["attention_mode", "true,False,maybe"],
    ["offsets", "-1e-5,"],
  ] as const)(
    "should return an error requesting a processing when %s is %j",
    async ([name, value], context) => {
      const { processor, dataset } = await seedTypedProcessorRequest(
        context.userSession.email,
      );

      const response = await context
        .userAuthorized(context.request.post("/graphql"))
        .send({
          query: requestProcessingMutation,
          variables: {
            data: {
              processor_id: processor.id,
              dataset_id: dataset.id,
              parameters: [
                { name: "epochs", value: "5" },
                { name, value },
              ],
            },
          },
        });

      expect(response.body.errors).toEqual([
        expect.objectContaining({
          message: `Invalid value for parameter ${name}.`,
          extensions: {
            code: "@validate_processor_configuration_parameters/INVALID_PARAMETER",
          },
        }),
      ]);
      expect(response.body.data).toBeNull();
    },
  );

  it("should use the default value of a required parameter the request leaves out", async context => {
    const { processor, dataset } = await seedTypedProcessorRequest(
      context.userSession.email,
    );

    const response = await context
      .userAuthorized(context.request.post("/graphql"))
      .send({
        query: requestProcessingMutation,
        variables: {
          data: {
            processor_id: processor.id,
            dataset_id: dataset.id,
            parameters: [],
          },
        },
      });

    expect(response.body.errors).toBeUndefined();
    const processing = await context.repositories.ProcessingRepository.findOne({
      id: response.body.data.userRequestDatasetProcessing.id,
    });
    expect(processing?.configuration).toEqual([{ key: "epochs", value: "20" }]);
  });

  it("should return an error requesting a processing when a required parameter without a default value is blank", async context => {
    const { dataset } = await seedTypedProcessorRequest(
      context.userSession.email,
    );
    const processor = await processorFactory.create({
      visibility: PROCESSOR_VISIBILITY.PUBLIC,
      configuration: {
        ...typedProcessorConfiguration,
        parameters: typedProcessorConfiguration.parameters.map(parameter => ({
          ...parameter,
          default_value: null,
        })),
      },
    });

    const response = await context
      .userAuthorized(context.request.post("/graphql"))
      .send({
        query: requestProcessingMutation,
        variables: {
          data: {
            processor_id: processor.id,
            dataset_id: dataset.id,
            parameters: [{ name: "epochs", value: " " }],
          },
        },
      });

    expect(response.body.errors).toEqual([
      expect.objectContaining({
        message: "Missing required parameter epochs.",
        extensions: {
          code: "@validate_processor_configuration_parameters/MISSING_PARAMETER",
        },
      }),
    ]);
    expect(response.body.data).toBeNull();
  });

  it("should return an error requesting a dataset processing when the dataset is not available", async context => {
    const user = await userFactory.create({
      email: context.userSession.email,
    });
    const processor = await processorFactory.create({
      visibility: PROCESSOR_VISIBILITY.PUBLIC,
      configuration: validProcessorConfiguration,
    });
    const file = await fileFactory.create({
      provider_status: FILE_PROVIDER_STATUS.PENDING,
      public_url: null,
      public_url_expires_at: null,
    });
    const dataset = await datasetFactory.create(
      {
        user_id: user.id,
        visibility: DATASET_VISIBILITY.PUBLIC,
      },
      { associations: { file } },
    );

    const response = await context
      .userAuthorized(context.request.post("/graphql"))
      .send({
        query: gql`
          mutation UserRequestDatasetProcessing(
            $data: RequestDatasetProcessingSchema!
          ) {
            userRequestDatasetProcessing(data: $data) {
              id
            }
          }
        `,
        variables: {
          data: {
            processor_id: processor.id,
            dataset_id: dataset.id,
            parameters: [],
          },
        },
      });

    expect(response.body.errors).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          extensions: {
            code: "@user_request_dataset_processing/DATASET_NOT_AVAILABLE",
          },
        }),
      ]),
    );
    expect(response.body.data).toBeNull();
  });

  it("should update a processing visibility", async context => {
    const { processing } = await seedOwnedProcessing({
      email: context.userSession.email,
      visibility: PROCESSING_VISIBILITY.PRIVATE,
    });

    const response = await context
      .userAuthorized(context.request.post("/graphql"))
      .send({
        query: gql`
          mutation UserProcessingUpdateVisibility(
            $processing_id: String!
            $visibility: PROCESSING_VISIBILITY!
          ) {
            userProcessingUpdateVisibility(
              processing_id: $processing_id
              visibility: $visibility
            ) {
              id
              visibility
            }
          }
        `,
        variables: {
          processing_id: processing.id,
          visibility: "PUBLIC",
        },
      });

    expect(response.status).toBe(200);
    expect(response.body.errors).toBeUndefined();
    expect(response.body.data.userProcessingUpdateVisibility).toMatchObject({
      id: processing.id,
      visibility: PROCESSING_VISIBILITY.PUBLIC,
    });
  });

  it("should return an error updating the visibility of a processing owned by another user", async context => {
    const { processing } = await seedOwnedProcessing({
      email: context.userSession.email,
      owned: false,
      visibility: PROCESSING_VISIBILITY.PUBLIC,
    });

    const response = await context
      .userAuthorized(context.request.post("/graphql"))
      .send({
        query: gql`
          mutation UserProcessingUpdateVisibility(
            $processing_id: String!
            $visibility: PROCESSING_VISIBILITY!
          ) {
            userProcessingUpdateVisibility(
              processing_id: $processing_id
              visibility: $visibility
            ) {
              id
            }
          }
        `,
        variables: {
          processing_id: processing.id,
          visibility: "PRIVATE",
        },
      });

    expect(response.body.errors).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          extensions: {
            code: "@user_processing_update_visibility_service/CANNOT_UPDATE_PROCESSING_VISIBILITY",
          },
        }),
      ]),
    );
    expect(response.body.data).toBeNull();
  });

  it("should extend a processing keep until", async context => {
    const { processing } = await seedOwnedProcessing({
      email: context.userSession.email,
    });

    const keepUntil = faker.date.soon({ days: 10 });

    const response = await context
      .userAuthorized(context.request.post("/graphql"))
      .send({
        query: gql`
          mutation UserProcessingExtendKeepUntil(
            $processing_id: String!
            $keep_until: DateTimeISO!
          ) {
            userProcessingExtendKeepUntil(
              processing_id: $processing_id
              keep_until: $keep_until
            ) {
              id
            }
          }
        `,
        variables: {
          processing_id: processing.id,
          keep_until: keepUntil.toISOString(),
        },
      });

    expect(response.status).toBe(200);
    expect(response.body.errors).toBeUndefined();
    expect(response.body.data.userProcessingExtendKeepUntil).toMatchObject({
      id: processing.id,
    });
  });

  it("should return an error extending the keep until of a processing owned by another user", async context => {
    const { processing } = await seedOwnedProcessing({
      email: context.userSession.email,
      owned: false,
      visibility: PROCESSING_VISIBILITY.PUBLIC,
    });

    const keepUntil = faker.date.soon({ days: 10 });

    const response = await context
      .userAuthorized(context.request.post("/graphql"))
      .send({
        query: gql`
          mutation UserProcessingExtendKeepUntil(
            $processing_id: String!
            $keep_until: DateTimeISO!
          ) {
            userProcessingExtendKeepUntil(
              processing_id: $processing_id
              keep_until: $keep_until
            ) {
              id
            }
          }
        `,
        variables: {
          processing_id: processing.id,
          keep_until: keepUntil.toISOString(),
        },
      });

    expect(response.body.errors).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          extensions: {
            code: "@user_processing_extend_keep_until_service/CANNOT_EXTEND_PROCESSING_KEEP_UNTIL",
          },
        }),
      ]),
    );
    expect(response.body.data).toBeNull();
  });

  it("should delete a user processing that has no stored files", async context => {
    const { processing } = await seedOwnedProcessing({
      email: context.userSession.email,
    });
    await context.repositories.ProcessingRepository.updateOne(
      { id: processing.id },
      { result_file_id: null, metrics_file_id: null },
    );

    const response = await context
      .userAuthorized(context.request.post("/graphql"))
      .send({
        query: gql`
          mutation UserProcessingDelete($processing_id: String!) {
            userProcessingDelete(processing_id: $processing_id) {
              id
            }
          }
        `,
        variables: { processing_id: processing.id },
      });

    expect(response.status).toBe(200);
    expect(response.body.errors).toBeUndefined();
    expect(response.body.data.userProcessingDelete).toMatchObject({
      id: processing.id,
    });
    await expect(
      context.repositories.ProcessingRepository.findOne({ id: processing.id }),
    ).resolves.toBeNull();
  });

  it("should return an error deleting a processing owned by another user", async context => {
    const { processing } = await seedOwnedProcessing({
      email: context.userSession.email,
      owned: false,
      visibility: PROCESSING_VISIBILITY.PUBLIC,
    });

    const response = await context
      .userAuthorized(context.request.post("/graphql"))
      .send({
        query: gql`
          mutation UserProcessingDelete($processing_id: String!) {
            userProcessingDelete(processing_id: $processing_id) {
              id
            }
          }
        `,
        variables: { processing_id: processing.id },
      });

    expect(response.body.errors).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          extensions: {
            code: "@user_processing_delete_service/CANNOT_DELETE_PROCESSING",
          },
        }),
      ]),
    );
    expect(response.body.data).toBeNull();
  });

  it("should get the processing time estimation", async context => {
    const user = await userFactory.create({
      email: context.userSession.email,
    });
    const dataset = await datasetFactory.create({
      user_id: user.id,
      visibility: DATASET_VISIBILITY.PUBLIC,
    });
    const processor = await processorFactory.create({
      visibility: PROCESSOR_VISIBILITY.PUBLIC,
    });

    const response = await context
      .userAuthorized(context.request.post("/graphql"))
      .send({
        query: gql`
          query UserProcessingTimeEstimation(
            $dataset_id: String!
            $processor_id: String!
          ) {
            userProcessingTimeEstimation(
              dataset_id: $dataset_id
              processor_id: $processor_id
            ) {
              dataset_id
              processor_id
              estimated_execution_time
            }
          }
        `,
        variables: { dataset_id: dataset.id, processor_id: processor.id },
      });

    expect(response.status).toBe(200);
    expect(response.body.errors).toBeUndefined();
    expect(response.body.data.userProcessingTimeEstimation).toMatchObject({
      dataset_id: dataset.id,
      processor_id: processor.id,
    });
  });

  it("should get the processing estimated finish", async context => {
    const finished_at = faker.date.recent();
    const { processing, dataset, processor } = await seedOwnedProcessing({
      email: context.userSession.email,
      status: PROCESSING_STATUS.SUCCEEDED,
      started_at: faker.date.past({ refDate: finished_at }),
      finished_at,
    });

    const response = await context
      .userAuthorized(context.request.post("/graphql"))
      .send({
        query: gql`
          query UserProcessingEstimatedFinish($processing_id: String!) {
            userProcessingEstimatedFinish(processing_id: $processing_id) {
              dataset_id
              processor_id
              processing_id
              estimated_start_time
              estimated_finish_time
            }
          }
        `,
        variables: { processing_id: processing.id },
      });

    expect(response.status).toBe(200);
    expect(response.body.errors).toBeUndefined();
    expect(response.body.data.userProcessingEstimatedFinish).toMatchObject({
      dataset_id: dataset.id,
      processor_id: processor.id,
      processing_id: processing.id,
    });
  });
});
