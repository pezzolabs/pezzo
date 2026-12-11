import { Pezzo } from "./Pezzo";

describe("Pezzo options", () => {
  const originalEnv = process.env;

  beforeEach(() => {
    process.env = { ...originalEnv };
    delete process.env["PEZZO_SERVER_URL"];
    delete process.env["PEZZO_API_KEY"];
    delete process.env["PEZZO_PROJECT_ID"];
    delete process.env["PEZZO_ENVIRONMENT"];
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  it("uses explicitly provided options over environment variables", () => {
    process.env["PEZZO_SERVER_URL"] = "http://env-server";
    process.env["PEZZO_API_KEY"] = "pez_env";

    const pezzo = new Pezzo({
      serverUrl: "http://option-server",
      apiKey: "pez_option",
      projectId: "option-project",
      environment: "Staging",
    });

    expect(pezzo.options).toEqual({
      serverUrl: "http://option-server",
      apiKey: "pez_option",
      projectId: "option-project",
      environment: "Staging",
    });
  });

  it("falls back to environment variables for options passed as undefined", () => {
    process.env["PEZZO_SERVER_URL"] = "http://env-server";
    process.env["PEZZO_API_KEY"] = "pez_env";
    process.env["PEZZO_PROJECT_ID"] = "env-project";
    process.env["PEZZO_ENVIRONMENT"] = "Production";

    const pezzo = new Pezzo({
      serverUrl: undefined,
      apiKey: undefined,
      projectId: undefined,
      environment: undefined,
    });

    expect(pezzo.options).toEqual({
      serverUrl: "http://env-server",
      apiKey: "pez_env",
      projectId: "env-project",
      environment: "Production",
    });
  });

  it("falls back to the default server URL when serverUrl is undefined", () => {
    const pezzo = new Pezzo({ apiKey: "pez_option", serverUrl: undefined });

    expect(pezzo.options.serverUrl).toBe("https://api.pezzo.ai");
  });
});
