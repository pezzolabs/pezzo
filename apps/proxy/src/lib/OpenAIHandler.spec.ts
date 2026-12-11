import "reflect-metadata";
import axios from "axios";
import { Response } from "express";
import { OpenAIV1Handler } from "./OpenAIHandler";
import { RequestWithPezzoClient } from "../types/common.types";

jest.mock("axios");

const axiosMock = axios as unknown as jest.Mock;

const createRequest = (headers: Record<string, string>) => {
  const pezzo = {
    options: { environment: "Production" },
    fetchCachedRequest: jest.fn(),
    reportPromptExecution: jest.fn().mockResolvedValue(undefined),
    cacheRequest: jest.fn().mockResolvedValue(undefined),
  };

  const req = {
    method: "POST",
    originalUrl: "/openai/v1/chat/completions",
    headers: { authorization: "Bearer sk-test", ...headers },
    body: { model: "gpt-4o", messages: [{ role: "user", content: "Hi" }] },
    pezzo,
  } as unknown as RequestWithPezzoClient;

  return { req, pezzo };
};

const createResponse = () => {
  const res = {
    status: jest.fn(),
    send: jest.fn(),
    json: jest.fn(),
  };
  res.status.mockReturnValue(res);
  res.send.mockReturnValue(res);
  res.json.mockReturnValue(res);
  return res;
};

describe("OpenAIV1Handler chat completions", () => {
  beforeEach(() => {
    axiosMock.mockReset();
    jest.spyOn(console, "log").mockImplementation(() => undefined);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("reports the parsed x-pezzo-properties header", async () => {
    axiosMock.mockResolvedValueOnce({ status: 200, data: { id: "chatcmpl" } });
    const { req, pezzo } = createRequest({
      "x-pezzo-properties": JSON.stringify({ userId: "user-1" }),
    });
    const res = createResponse();

    await new OpenAIV1Handler(req, res as unknown as Response).handleRequest();

    expect(res.status).toHaveBeenCalledWith(200);
    expect(pezzo.reportPromptExecution).toHaveBeenCalledWith(
      expect.objectContaining({ properties: { userId: "user-1" } })
    );
  });

  it("responds with 400 for a malformed x-pezzo-properties header", async () => {
    const { req, pezzo } = createRequest({ "x-pezzo-properties": "{invalid" });
    const res = createResponse();

    await expect(
      new OpenAIV1Handler(req, res as unknown as Response).handleRequest()
    ).resolves.toBeUndefined();

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.send).toHaveBeenCalledWith(
      "Invalid x-pezzo-properties header: expected a JSON object"
    );
    expect(axiosMock).not.toHaveBeenCalled();
    expect(pezzo.reportPromptExecution).not.toHaveBeenCalled();
  });
});
