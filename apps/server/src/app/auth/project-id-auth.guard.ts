import {
  CanActivate,
  ExecutionContext,
  Injectable,
  Scope,
  UnauthorizedException,
} from "@nestjs/common";
import { PinoLogger } from "../logger/pino-logger";
import { ProjectsService } from "../identity/projects.service";
import { updateRequestContext } from "../cls.utils";

@Injectable({ scope: Scope.REQUEST })
export class ProjectIdAuthGuard implements CanActivate {
  constructor(
    private readonly projectsService: ProjectsService,
    private readonly logger: PinoLogger
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest();

    if (!req.headers["x-pezzo-project-id"]) {
      throw new UnauthorizedException("Invalid Pezzo Project ID");
    }

    return this.authorizeProjectId(req);
  }

  private async authorizeProjectId(req) {
    const projectId = req.headers["x-pezzo-project-id"];
    const project = await this.projectsService.getProjectById(projectId);

    // Same error as a missing project, so other orgs' ids are not revealed.
    if (
      !project ||
      !req.organizationId ||
      project.organizationId !== req.organizationId
    ) {
      throw new UnauthorizedException("Invalid Pezzo Project ID");
    }

    req.projectId = projectId;
    updateRequestContext({ projectId });

    this.logger.assign({
      projectId,
    });

    return true;
  }
}
