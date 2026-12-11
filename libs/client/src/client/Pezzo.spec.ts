import "reflect-metadata";
import fetch from "cross-fetch";
import { Pezzo } from "./Pezzo";
import { PezzoOpenAI } from "./PezzoOpenAI";

jest.mock("cross-fetch", () => ({
  __esModule: true,
  default: jest.fn(),
}));

const fetchMock = fetch as unknown as jest.Mock;

const jsonResponse = (body: unknown, status: number) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });

describe("Pezzo.fetchCachedRequest", () => {
  const pezzo = new Pezzo({
    apiKey: "pez_test",
    projectId: "project-id",
    environment: "Production",
    serverUrl: "http://localhost:3000",
  });

  beforeEach(() => {
    fetchMock.mockReset();
    jest.spyOn(console, "warn").mockImplementation(() => undefined);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("returns the cache lookup result when the request succeeds", async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({ hit: true, data: { id: "cached" } }, 200)
    );

    await expect(
      pezzo.fetchCachedRequest({ model: "gpt-4o" })
    ).resolves.toEqual({ hit: true, data: { id: "cached" } });
  });

  it("returns null instead of throwing when the cache lookup fails", async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({ statusCode: 401, message: "Unauthorized" }, 401)
    );

    await expect(
      pezzo.fetchCachedRequest({ model: "gpt-4o" })
    ).resolves.toBeNull();
    expect(console.warn).toHaveBeenCalledWith(
      "Could not fetch request from cache",
      { statusCode: 401, message: "Unauthorized" }
    );
  });
});

describe("PezzoOpenAI chat completions with cache enabled", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("calls OpenAI when the cache lookup fails", async () => {
    const pezzo = new Pezzo({
      apiKey: "pez_test",
      projectId: "project-id",
      environment: "Production",
      serverUrl: "http://localhost:3000",
    });
    jest.spyOn(pezzo, "fetchCachedRequest").mockResolvedValue(null);
    jest.spyOn(pezzo, "reportPromptExecution").mockResolvedValue(undefined);
    jest.spyOn(pezzo, "cacheRequest").mockResolvedValue(undefined);

    const openai = new PezzoOpenAI(pezzo, { apiKey: "sk-test" });
    const completion = { id: "chatcmpl-1", choices: [] };
    const create = jest.fn().mockResolvedValue(completion);
    (openai as any).openai.chat.completions.create = create;

    const result = await openai.chat.completions.create(
      { model: "gpt-4o", messages: [{ role: "user", content: "Hi" }] },
      { cache: true }
    );

    expect(result).toBe(completion);
    expect(create).toHaveBeenCalledTimes(1);
  });
});
