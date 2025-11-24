import {
  Body,
  Controller,
  Get,
  Post,
  UseGuards,
  Req,
} from '@nestjs/common';
import { TimeEntriesService } from './time-entries.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

type RequestWithUser = {
  user: {
    userId: number;
    email: string;
  };
};

class StartTimeEntryDto {
  projectId: number;
  taskId?: number;
  subtaskId?: number;
}

@UseGuards(JwtAuthGuard)
@Controller('time-entries')
export class TimeEntriesController {
  constructor(private readonly timeEntriesService: TimeEntriesService) {}

  @Get()
  async findAll(@Req() req: RequestWithUser) {
    const userId = req.user.userId;
    return this.timeEntriesService.findAllForUser(userId);
  }

  @Get('current')
  async getCurrent(@Req() req: RequestWithUser) {
    const userId = req.user.userId;
    return this.timeEntriesService.getCurrentForUser(userId);
  }

  @Post('start')
  async start(
    @Req() req: RequestWithUser,
    @Body() body: StartTimeEntryDto,
  ) {
    const userId = req.user.userId;
    return this.timeEntriesService.startTimerForUser(
      userId,
      body.projectId,
      body.taskId,
      body.subtaskId,
    );
  }

  @Post('stop')
  async stop(@Req() req: RequestWithUser) {
    const userId = req.user.userId;
    return this.timeEntriesService.stopCurrentForUser(userId);
  }
}
