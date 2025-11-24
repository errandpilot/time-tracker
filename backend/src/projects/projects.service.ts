import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class ProjectsService {
  constructor(private readonly prisma: PrismaService) {}

  // Return only projects that belong to this user
  async findAllForUser(userId: number) {
    return this.prisma.project.findMany({
      where: { ownerId: userId },
      orderBy: { createdAt: 'asc' },
    });
  }

  // Create a project owned by this user
  async createForUser(userId: number, name: string) {
    return this.prisma.project.create({
      data: {
        name,
        ownerId: userId,
      },
    });
  }
}
