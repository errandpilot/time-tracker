import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class TimeEntriesService {
  constructor(private readonly prisma: PrismaService) {}

  // Get all time entries for the current user
  async findAllForUser(userId: number) {
    return this.prisma.timeEntry.findMany({
      where: { userId },
      orderBy: { startTime: 'asc' },
    });
  }

  // Get currently running entry for the user (if any)
  async getCurrentForUser(userId: number) {
    return this.prisma.timeEntry.findFirst({
      where: {
        userId,
        endTime: null,
      },
      orderBy: {
        startTime: 'desc',
      },
    });
  }

  // Start a new timer: stop any existing open one, then create a new entry
  async startTimerForUser(
    userId: number,
    projectId: number,
    taskId?: number,
    subtaskId?: number,
  ) {
    const now = new Date();

    // Stop any currently running entries for this user
    await this.prisma.timeEntry.updateMany({
      where: {
        userId,
        endTime: null,
      },
      data: {
        endTime: now,
        updatedAt: now,
      },
    });

    // Create new running entry
    return this.prisma.timeEntry.create({
      data: {
        userId,
        projectId,
        taskId: taskId ?? null,
        subtaskId: subtaskId ?? null,
        startTime: now,
        endTime: null,
      },
    });
  }

  // Stop the current timer for this user
  async stopCurrentForUser(userId: number) {
    const now = new Date();

    const current = await this.prisma.timeEntry.findFirst({
      where: {
        userId,
        endTime: null,
      },
      orderBy: {
        startTime: 'desc',
      },
    });

    if (!current) {
      // Nothing to stop; return null or you could throw an error instead
      return null;
    }

    return this.prisma.timeEntry.update({
      where: { id: current.id },
      data: {
        endTime: now,
        updatedAt: now,
      },
    });
  }
}
