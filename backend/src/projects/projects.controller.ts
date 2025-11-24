import {
  Body,
  Controller,
  Get,
  Post,
  UseGuards,
  Req,
  UnauthorizedException,
} from '@nestjs/common';
import { ProjectsService } from './projects.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@UseGuards(JwtAuthGuard)
@Controller('projects')
export class ProjectsController {
  constructor(private readonly projectsService: ProjectsService) {}

  // Helper to get userId from the JWT payload
  private getUserIdFromReq(req: any): number {
    const user = req.user;
    if (!user) {
      throw new UnauthorizedException('No user in request');
    }

    // Our JWT strategy likely sets user.userId = payload.sub
    const userId = user.userId ?? user.sub;
    if (!userId) {
      throw new UnauthorizedException('Cannot determine user id from token');
    }

    return Number(userId);
  }

  @Get()
  async getProjects(@Req() req: any) {
    const userId = this.getUserIdFromReq(req);
    return this.projectsService.findAllForUser(userId);
  }

  @Post()
  async createProject(@Req() req: any, @Body('name') name: string) {
    const userId = this.getUserIdFromReq(req);
    return this.projectsService.createForUser(userId, name);
  }
}
