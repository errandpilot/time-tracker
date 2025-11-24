import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { User } from '@prisma/client';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  // This still returns hardcoded data for /users
  findAllDummy() {
    return [
      { id: 1, name: 'Test User 1', email: 'test1@example.com' },
      { id: 2, name: 'Test User 2', email: 'test2@example.com' },
    ];
  }

  // New: fetch all users from the real database
  findAllFromDb(): Promise<User[]> {
    return this.prisma.user.findMany();
  }
}
