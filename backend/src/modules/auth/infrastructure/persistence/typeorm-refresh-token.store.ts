import { Injectable, Optional } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  AuthenticationStorage,
  type RefreshTokenRecord,
  type RefreshTokenStore,
} from '@nestjs/authentication';
import { Repository } from 'typeorm';
import { RefreshTokenFamilyOrmEntity } from './entities/refresh-token-family.orm-entity';
import { RefreshTokenOrmEntity } from './entities/refresh-token.orm-entity';

/**
 * TypeORM implementation of {@link RefreshTokenStore} backed by PostgreSQL.
 *
 * Registers itself with {@link AuthenticationStorage} in the constructor so
 * `TokenService` persists refresh tokens and family revocations across restarts
 * and multiple application instances.
 */
@Injectable()
export class TypeOrmRefreshTokenStore implements RefreshTokenStore {
  constructor(
    @InjectRepository(RefreshTokenOrmEntity)
    private readonly tokenRepo: Repository<RefreshTokenOrmEntity>,
    @InjectRepository(RefreshTokenFamilyOrmEntity)
    private readonly familyRepo: Repository<RefreshTokenFamilyOrmEntity>,
    @Optional()
    private readonly storage?: AuthenticationStorage,
  ) {
    this.storage?.registerSource({ refreshTokens: this });
  }

  async getRefreshToken(id: string): Promise<RefreshTokenRecord | undefined> {
    const entity = await this.tokenRepo.findOneBy({ id });
    if (!entity) {
      return undefined;
    }

    return {
      id: entity.id,
      familyId: entity.familyId,
      userId: String(entity.userId),
      createdAt: entity.createdAt,
      expiresAt: entity.expiresAt,
      familyExpiresAt: entity.familyExpiresAt,
      ...(entity.usedAt ? { usedAt: entity.usedAt } : {}),
      ...(entity.claims ? { claims: entity.claims } : {}),
    };
  }

  async saveRefreshToken(record: RefreshTokenRecord): Promise<void> {
    const userId = Number(record.userId);
    if (!Number.isInteger(userId)) {
      throw new Error(`Invalid userId for refresh token: ${record.userId}`);
    }

    await this.familyRepo
      .createQueryBuilder()
      .insert()
      .into(RefreshTokenFamilyOrmEntity)
      .values({
        familyId: record.familyId,
        userId,
        expiresAt: record.familyExpiresAt,
        revokedAt: null,
        createdAt: record.createdAt,
      })
      .orIgnore()
      .execute();

    await this.tokenRepo.save({
      id: record.id,
      familyId: record.familyId,
      userId,
      createdAt: record.createdAt,
      expiresAt: record.expiresAt,
      familyExpiresAt: record.familyExpiresAt,
      usedAt: record.usedAt ?? null,
      claims: record.claims ?? null,
    });

    await this.familyRepo
      .createQueryBuilder()
      .delete()
      .from(RefreshTokenFamilyOrmEntity)
      .where('expires_at <= :now', { now: record.createdAt })
      .andWhere('family_id != :familyId', { familyId: record.familyId })
      .execute();
  }

  async markRefreshTokenUsed(id: string, at: Date): Promise<boolean> {
    const result = await this.tokenRepo
      .createQueryBuilder()
      .update(RefreshTokenOrmEntity)
      .set({ usedAt: at })
      .where('id = :id', { id })
      .andWhere('used_at IS NULL')
      .execute();

    return (result.affected ?? 0) > 0;
  }

  async revokeRefreshTokenFamily(familyId: string): Promise<void> {
    await this.familyRepo
      .createQueryBuilder()
      .update(RefreshTokenFamilyOrmEntity)
      .set({ revokedAt: () => 'COALESCE(revoked_at, CURRENT_TIMESTAMP)' })
      .where('family_id = :familyId', { familyId })
      .execute();
  }

  async isRefreshTokenFamilyRevoked(familyId: string): Promise<boolean> {
    const family = await this.familyRepo.findOne({
      where: { familyId },
      select: { familyId: true, revokedAt: true },
    });

    return family?.revokedAt != null;
  }

  async revokeUserRefreshTokens(userId: string): Promise<void> {
    const numericUserId = Number(userId);
    if (!Number.isInteger(numericUserId)) {
      return;
    }

    await this.familyRepo
      .createQueryBuilder()
      .update(RefreshTokenFamilyOrmEntity)
      .set({ revokedAt: () => 'COALESCE(revoked_at, CURRENT_TIMESTAMP)' })
      .where('user_id = :userId', { userId: numericUserId })
      .andWhere('revoked_at IS NULL')
      .execute();
  }
}
