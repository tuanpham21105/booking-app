import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UsersModule } from '../users/users.module';
import { AuthService } from './application/services/auth.service';
import { AuthController } from './presentation/controllers/auth.controller';
import { JwtService } from './application/services/jwt.service';
import { RefreshTokenFamilyOrmEntity } from './infrastructure/persistence/entities/refresh-token-family.orm-entity';
import { RefreshTokenOrmEntity } from './infrastructure/persistence/entities/refresh-token.orm-entity';
import { TypeOrmRefreshTokenStore } from './infrastructure/persistence/typeorm-refresh-token.store';

@Module({
  imports: [
    UsersModule,
    TypeOrmModule.forFeature([
      RefreshTokenOrmEntity,
      RefreshTokenFamilyOrmEntity,
    ]),
  ],
  controllers: [AuthController],
  providers: [AuthService, JwtService, TypeOrmRefreshTokenStore],
  exports: [AuthService],
})
export class AuthModule {}
