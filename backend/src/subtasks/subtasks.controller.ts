import { Controller, Get, Post, Body, Query, UseGuards } from '@nestjs/common';
import { SubtasksService } from './subtasks.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

class CreateSubtaskDto {
  name: string;
  taskId: number;
}

@UseGuards(JwtAuthGuard)
@Controller('subtasks')
export class SubtasksController {
  constructor(private readonly subtasksService: SubtasksService) {}

  @Post()
  create(@Body() body: CreateSubtaskDto) {
    return this.subtasksService.create(body.name, Number(body.taskId));
  }

  @Get()
  findByTask(@Query('taskId') taskId?: string) {
    if (!taskId) {
      return [];
    }
    return this.subtasksService.findByTask(Number(taskId));
  }
}
