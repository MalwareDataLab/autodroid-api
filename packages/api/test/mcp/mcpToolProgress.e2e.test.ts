import { describe, expect, it, TestContext } from "vitest";

// Util import
import { completeAuthorization } from "@/test/utils/mcpOAuthFlow.util";

// Enum import
import { DATASET_VISIBILITY } from "@modules/dataset/types/datasetVisibility.enum";
import { PROCESSING_STATUS } from "@modules/processing/types/processingStatus.enum";
import { PROCESSOR_VISIBILITY } from "@modules/processor/types/processorVisibility.enum";

// Factory import
import { datasetFactory } from "@modules/dataset/entities/factories/dataset.factory";
import { processingFactory } from "@modules/processing/entities/factories/processing.factory";
import { processorFactory } from "@modules/processor/entities/factories/processor.factory";
import { userFactory } from "@modules/user/entities/factories/user.factory";

describe("E2E: remote MCP tool progress", () => {
  const seedPendingProcessing = async (context: TestContext) => {
    const owner = await userFactory.create({
      email: context.userSession.email,
    });
    const dataset = await datasetFactory.create({
      visibility: DATASET_VISIBILITY.PUBLIC,
    });
    const processor = await processorFactory.create({
      visibility: PROCESSOR_VISIBILITY.PUBLIC,
    });

    return processingFactory.create(
      {
        status: PROCESSING_STATUS.PENDING,
        started_at: null,
        finished_at: null,
      },
      { associations: { user: owner, dataset, processor } },
    );
  };

  const waitForProcessing = async (
    context: TestContext,
    params: {
      processing_id: string;
      timeout_seconds: number;
      _meta?: { progressToken: string };
    },
  ) => {
    const { access_token } = await completeAuthorization(context);
    const { _meta, ...toolArguments } = params;

    return context.request
      .post("/mcp")
      .set("Authorization", `Bearer ${access_token}`)
      .set("Accept", "application/json, text/event-stream")
      .send({
        jsonrpc: "2.0",
        id: 10,
        method: "tools/call",
        params: {
          name: "autodroid_wait_processing",
          arguments: toolArguments,
          ...(_meta && { _meta }),
        },
      })
      .buffer(true)
      .parse((response, callback) => {
        let text = "";
        response.on("data", (chunk: Buffer) => {
          text += chunk.toString();
        });
        response.on("end", () => callback(null, text));
      });
  };

  const messagesOfEventStream = (text: string) =>
    text
      .split("\n")
      .filter(line => line.startsWith("data: "))
      .map(line => JSON.parse(line.slice("data: ".length)));

  it("should stream a progress notification every 5 seconds to a client that asked for progress, then the run", async context => {
    const processing = await seedPendingProcessing(context);

    const response = await waitForProcessing(context, {
      processing_id: processing.id,
      timeout_seconds: 7,
      _meta: { progressToken: "wait-1" },
    });

    expect(response.status).toBe(200);
    expect(response.headers["content-type"]).toBe("text/event-stream");
    expect(messagesOfEventStream(response.body)).toEqual([
      {
        jsonrpc: "2.0",
        method: "notifications/progress",
        params: { progressToken: "wait-1", progress: 1 },
      },
      {
        jsonrpc: "2.0",
        id: 10,
        result: {
          content: [{ type: "text", text: expect.any(String) }],
          structuredContent: expect.objectContaining({
            id: processing.id,
            status: PROCESSING_STATUS.PENDING,
          }),
        },
      },
    ]);
  });

  it("should answer with one JSON reply and no progress when the client did not ask for progress", async context => {
    const processing = await seedPendingProcessing(context);

    const response = await waitForProcessing(context, {
      processing_id: processing.id,
      timeout_seconds: 6,
    });

    expect(response.status).toBe(200);
    expect(response.headers["content-type"]).toMatch(/^application\/json/);
    expect(JSON.parse(response.body)).toEqual({
      jsonrpc: "2.0",
      id: 10,
      result: {
        content: [{ type: "text", text: expect.any(String) }],
        structuredContent: expect.objectContaining({
          id: processing.id,
          status: PROCESSING_STATUS.PENDING,
        }),
      },
    });
  });
});
