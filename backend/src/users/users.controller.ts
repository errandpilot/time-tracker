import { Controller, Get, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { UsersService } from './users.service';

@UseGuards(JwtAuthGuard)
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  // Old dummy endpoint
  @Get()
  findAllDummy() {
    return this.usersService.findAllDummy();
  }

  // New DB-backed endpoint
  @Get('db')
  findAllFromDb() {
    return this.usersService.findAllFromDb();
  }
}
