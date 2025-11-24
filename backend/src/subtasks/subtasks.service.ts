import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Subtask } from '@prisma/client';

@Injectable()
export class SubtasksService {
  constructor(private readonly prisma: PrismaService) {}

  create(name: string, taskId: number): Promise<Subtask> {
    return this.prisma.subtask.create({
      data: {
        name,
        taskId,
      },
    });
  }

  findByTask(taskId: number): Promise<Subtask[]> {
    return this.prisma.subtask.findMany({
      where: { taskId },
      orderBy: { id: 'asc' },
    });
  }
}
