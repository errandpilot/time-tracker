import { Controller, Get, Post, Body, Query, UseGuards } from '@nestjs/common';
import { TasksService } from './tasks.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

class CreateTaskDto {
  name: string;
  projectId: number;
}
@UseGuards(JwtAuthGuard)
@Controller('tasks')
export class TasksController {
  constructor(private readonly tasksService: TasksService) {}

  @Post()
  create(@Body() body: CreateTaskDto) {
    // projectId comes in as number (Nest will try to coerce, but we ensure with Number())
    return this.tasksService.create(body.name, Number(body.projectId));
  }

  @Get()
  findByProject(@Query('projectId') projectId?: string) {
    if (!projectId) {
      // later we can support listing all, but for now require projectId
      return [];
    }
    return this.tasksService.findByProject(Number(projectId));
  }
}
