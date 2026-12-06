import { ExecutionContext, UnauthorizedException } from "@nestjs/common";
import { ProjectIdAuthGuard } from "./project-id-auth.guard";
import { ProjectsService } from "../identity/projects.service";
import { PinoLogger } from "../logger/pino-logger";

jest.mock("../identity/projects.service");
jest.mock("../logger/pino-logger");

const PROJECT_ID = "project-1";
const ORG_ID = "org-1";
const NOT_FOUND = new UnauthorizedException("Invalid Pezzo Project ID");

type RequestStub = {
  headers: Record<string, string>;
  organizationId?: string;
  projectId?: string;
};

function httpContext(req: RequestStub): ExecutionContext {
  return {
    switchToHttp: () => ({
      getRequest: () => req,
    }),
  } as ExecutionContext;
}

describe("ProjectIdAuthGuard", () => {
  const getProjectById = jest.fn();
  const projectsService = { getProjectById } as unknown as ProjectsService;
  const logger = { assign: jest.fn() } as unknown as PinoLogger;
  const guard = new ProjectIdAuthGuard(projectsService, logger);

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("sets req.projectId when the project belongs to the caller org", async () => {
    getProjectById.mockResolvedValue({
      id: PROJECT_ID,
      organizationId: ORG_ID,
    });
    const req: RequestStub = {
      headers: { "x-pezzo-project-id": PROJECT_ID },
      organizationId: ORG_ID,
    };

    await expect(guard.canActivate(httpContext(req))).resolves.toBe(true);

    expect(req.projectId).toBe(PROJECT_ID);
    expect(getProjectById).toHaveBeenCalledWith(PROJECT_ID);
  });

  it("rejects another org's project with the same error as a missing project", async () => {
    getProjectById.mockResolvedValueOnce(null);
    const missingReq: RequestStub = {
      headers: { "x-pezzo-project-id": "missing-project" },
      organizationId: ORG_ID,
    };
    const missingError = await guard
      .canActivate(httpContext(missingReq))
      .catch((error) => error);

    getProjectById.mockResolvedValueOnce({
      id: PROJECT_ID,
      organizationId: "org-2",
    });
    const otherOrgReq: RequestStub = {
      headers: { "x-pezzo-project-id": PROJECT_ID },
      organizationId: ORG_ID,
    };
    const otherOrgError = await guard
      .canActivate(httpContext(otherOrgReq))
      .catch((error) => error);

    expect(missingError).toBeInstanceOf(UnauthorizedException);
    expect(otherOrgError).toBeInstanceOf(UnauthorizedException);
    expect((otherOrgError as UnauthorizedException).getResponse()).toEqual(
      (missingError as UnauthorizedException).getResponse()
    );
    expect((otherOrgError as UnauthorizedException).getResponse()).toEqual(
      NOT_FOUND.getResponse()
    );
    expect(otherOrgReq.projectId).toBeUndefined();
  });

  it("rejects a project that does not exist", async () => {
    getProjectById.mockResolvedValue(null);
    const req: RequestStub = {
      headers: { "x-pezzo-project-id": PROJECT_ID },
      organizationId: ORG_ID,
    };

    const error = await guard.canActivate(httpContext(req)).catch((err) => err);

    expect(error).toBeInstanceOf(UnauthorizedException);
    expect((error as UnauthorizedException).getResponse()).toEqual(
      NOT_FOUND.getResponse()
    );
    expect(req.projectId).toBeUndefined();
  });

  it("rejects a request with no organizationId", async () => {
    getProjectById.mockResolvedValue({
      id: PROJECT_ID,
      organizationId: ORG_ID,
    });
    const req: RequestStub = {
      headers: { "x-pezzo-project-id": PROJECT_ID },
    };

    const error = await guard.canActivate(httpContext(req)).catch((err) => err);

    expect(error).toBeInstanceOf(UnauthorizedException);
    expect((error as UnauthorizedException).getResponse()).toEqual(
      NOT_FOUND.getResponse()
    );
    expect(req.projectId).toBeUndefined();
  });
});
