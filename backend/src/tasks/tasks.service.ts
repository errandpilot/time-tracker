import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Task } from '@prisma/client';

@Injectable()
export class TasksService {
  constructor(private readonly prisma: PrismaService) {}

  create(name: string, projectId: number): Promise<Task> {
    return this.prisma.task.create({
      data: {
        name,
        projectId,
      },
    });
  }

  findByProject(projectId: number): Promise<Task[]> {
    return this.prisma.task.findMany({
      where: { projectId },
      orderBy: { id: 'asc' },
    });
  }
}
