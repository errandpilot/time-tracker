import {
  IsString,
  IsEmail,
  MinLength,
  IsOptional,
  IsInt,
  IsDateString,
} from 'class-validator';

export class RegisterDto {
  @IsString()
  name: string;

  @IsEmail()
  email: string;

  @IsString()
  @MinLength(6)
  password: string;

  // Optional: age
  @IsOptional()
  @IsInt()
  age?: number;

  // Optional: date of birth (YYYY-MM-DD or ISO string)
  @IsOptional()
  @IsDateString()
  dateOfBirth?: string;

  // Optional: mobile phone number
  @IsOptional()
  @IsString()
  mobile?: string;
}
