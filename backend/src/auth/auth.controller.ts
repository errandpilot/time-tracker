import { Body, Controller, Post } from '@nestjs/common';
import { AuthService } from './auth.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  register(@Body() body: RegisterDto) {
    // body has: name, email, password, age?, dateOfBirth?, mobile?
    return this.authService.register(body);
  }

  @Post('login')
  login(@Body() body: LoginDto) {
    // body has: email, password
    return this.authService.login(body);
  }
}
