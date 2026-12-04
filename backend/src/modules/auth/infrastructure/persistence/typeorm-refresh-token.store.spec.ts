import { jest } from '@jest/globals';
import { AuthenticationStorage, type RefreshTokenRecord } from '@nestjs/authentication';
import type { Repository } from 'typeorm';
import { RefreshTokenFamilyOrmEntity } from './entities/refresh-token-family.orm-entity';
import { RefreshTokenOrmEntity } from './entities/refresh-token.orm-entity';
import { TypeOrmRefreshTokenStore } from './typeorm-refresh-token.store';

function createQueryBuilderMock(executeResult: { affected?: number } = { affected: 1 }) {
  const qb = {
    insert: jest.fn().mockReturnThis(),
    into: jest.fn().mockReturnThis(),
    values: jest.fn().mockReturnThis(),
    orIgnore: jest.fn().mockReturnThis(),
    update: jest.fn().mockReturnThis(),
    set: jest.fn().mockReturnThis(),
    delete: jest.fn().mockReturnThis(),
    from: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    execute: jest.fn<() => Promise<{ affected?: number }>>().mockResolvedValue(executeResult),
  };
  return qb;
}

describe('TypeOrmRefreshTokenStore', () => {
  let tokenRepo: {
    findOneBy: jest.Mock;
    save: jest.Mock;
    createQueryBuilder: jest.Mock;
  };
  let familyRepo: {
    findOne: jest.Mock;
    createQueryBuilder: jest.Mock;
  };
  let storage: { registerSource: jest.Mock };
  let store: TypeOrmRefreshTokenStore;

  beforeEach(() => {
    tokenRepo = {
      findOneBy: jest.fn(),
      save: jest.fn(),
      createQueryBuilder: jest.fn(),
    };
    familyRepo = {
      findOne: jest.fn(),
      createQueryBuilder: jest.fn(),
    };
    storage = {
      registerSource: jest.fn(),
    };

    store = new TypeOrmRefreshTokenStore(
      tokenRepo as unknown as Repository<RefreshTokenOrmEntity>,
      familyRepo as unknown as Repository<RefreshTokenFamilyOrmEntity>,
      storage as unknown as AuthenticationStorage,
    );
  });

  it('registers itself with AuthenticationStorage on construction', () => {
    expect(storage.registerSource).toHaveBeenCalledWith({ refreshTokens: store });
  });

  describe('getRefreshToken', () => {
    it('returns undefined when token is not found', async () => {
      tokenRepo.findOneBy.mockResolvedValue(null);

      await expect(store.getRefreshToken('missing-id')).resolves.toBeUndefined();
      expect(tokenRepo.findOneBy).toHaveBeenCalledWith({ id: 'missing-id' });
    });

    it('maps entity to RefreshTokenRecord and omits null optional fields', async () => {
      const createdAt = new Date('2026-12-04T00:00:00.000Z');
      const expiresAt = new Date('2026-12-11T00:00:00.000Z');
      const familyExpiresAt = new Date('2027-03-04T00:00:00.000Z');

      tokenRepo.findOneBy.mockResolvedValue({
        id: 'hash-1',
        familyId: 'fam-1',
        userId: 42,
        createdAt,
        expiresAt,
        familyExpiresAt,
        usedAt: null,
        claims: null,
      });

      const result = await store.getRefreshToken('hash-1');

      expect(result).toEqual({
        id: 'hash-1',
        familyId: 'fam-1',
        userId: '42',
        createdAt,
        expiresAt,
        familyExpiresAt,
      });
      expect(result).not.toHaveProperty('usedAt');
      expect(result).not.toHaveProperty('claims');
    });

    it('includes usedAt and claims when present', async () => {
      const usedAt = new Date('2026-12-04T01:00:00.000Z');
      tokenRepo.findOneBy.mockResolvedValue({
        id: 'hash-2',
        familyId: 'fam-1',
        userId: 7,
        createdAt: new Date('2026-12-04T00:00:00.000Z'),
        expiresAt: new Date('2026-12-11T00:00:00.000Z'),
        familyExpiresAt: new Date('2027-03-04T00:00:00.000Z'),
        usedAt,
        claims: { email: 'user@example.com' },
      });

      const result = await store.getRefreshToken('hash-2');

      expect(result?.usedAt).toEqual(usedAt);
      expect(result?.claims).toEqual({ email: 'user@example.com' });
    });
  });

  describe('saveRefreshToken', () => {
    it('upserts family, inserts token, and sweeps expired families', async () => {
      const insertFamilyQb = createQueryBuilderMock();
      const deleteExpiredQb = createQueryBuilderMock();
      familyRepo.createQueryBuilder
        .mockReturnValueOnce(insertFamilyQb)
        .mockReturnValueOnce(deleteExpiredQb);
      tokenRepo.save.mockResolvedValue({});

      const record: RefreshTokenRecord = {
        id: 'hash-1',
        familyId: 'fam-1',
        userId: '15',
        createdAt: new Date('2026-12-04T00:00:00.000Z'),
        expiresAt: new Date('2026-12-11T00:00:00.000Z'),
        familyExpiresAt: new Date('2027-03-04T00:00:00.000Z'),
        claims: { email: 'a@b.com' },
      };

      await store.saveRefreshToken(record);

      expect(insertFamilyQb.orIgnore).toHaveBeenCalled();
      expect(insertFamilyQb.execute).toHaveBeenCalled();
      expect(tokenRepo.save).toHaveBeenCalledWith({
        id: 'hash-1',
        familyId: 'fam-1',
        userId: 15,
        createdAt: record.createdAt,
        expiresAt: record.expiresAt,
        familyExpiresAt: record.familyExpiresAt,
        usedAt: null,
        claims: { email: 'a@b.com' },
      });
      expect(deleteExpiredQb.delete).toHaveBeenCalled();
      expect(deleteExpiredQb.where).toHaveBeenCalledWith('expires_at <= :now', {
        now: record.createdAt,
      });
      expect(deleteExpiredQb.andWhere).toHaveBeenCalledWith('family_id != :familyId', {
        familyId: 'fam-1',
      });
      expect(deleteExpiredQb.execute).toHaveBeenCalled();
    });

    it('throws when userId is not a valid integer', async () => {
      const record: RefreshTokenRecord = {
        id: 'hash-1',
        familyId: 'fam-1',
        userId: 'not-a-number',
        createdAt: new Date(),
        expiresAt: new Date(),
        familyExpiresAt: new Date(),
      };

      await expect(store.saveRefreshToken(record)).rejects.toThrow(
        'Invalid userId for refresh token: not-a-number',
      );
    });
  });

  describe('markRefreshTokenUsed', () => {
    it('returns true when conditional update affects a row', async () => {
      const qb = createQueryBuilderMock({ affected: 1 });
      tokenRepo.createQueryBuilder.mockReturnValue(qb);
      const usedAt = new Date('2026-12-04T02:00:00.000Z');

      await expect(store.markRefreshTokenUsed('hash-1', usedAt)).resolves.toBe(true);
      expect(qb.set).toHaveBeenCalledWith({ usedAt });
      expect(qb.where).toHaveBeenCalledWith('id = :id', { id: 'hash-1' });
      expect(qb.andWhere).toHaveBeenCalledWith('used_at IS NULL');
    });

    it('returns false when token was already used or does not exist', async () => {
      const qb = createQueryBuilderMock({ affected: 0 });
      tokenRepo.createQueryBuilder.mockReturnValue(qb);

      await expect(store.markRefreshTokenUsed('hash-1', new Date())).resolves.toBe(false);
    });
  });

  describe('revokeRefreshTokenFamily & isRefreshTokenFamilyRevoked', () => {
    it('revokes family idempotently', async () => {
      const qb = createQueryBuilderMock({ affected: 1 });
      familyRepo.createQueryBuilder.mockReturnValue(qb);

      await store.revokeRefreshTokenFamily('fam-1');

      expect(qb.update).toHaveBeenCalledWith(RefreshTokenFamilyOrmEntity);
      expect(qb.where).toHaveBeenCalledWith('family_id = :familyId', { familyId: 'fam-1' });
      expect(qb.execute).toHaveBeenCalled();
    });

    it('returns true when family has revokedAt timestamp', async () => {
      familyRepo.findOne.mockResolvedValue({
        familyId: 'fam-1',
        revokedAt: new Date(),
      });

      await expect(store.isRefreshTokenFamilyRevoked('fam-1')).resolves.toBe(true);
    });

    it('returns false when family is not revoked or missing', async () => {
      familyRepo.findOne.mockResolvedValue({ familyId: 'fam-1', revokedAt: null });
      await expect(store.isRefreshTokenFamilyRevoked('fam-1')).resolves.toBe(false);

      familyRepo.findOne.mockResolvedValue(null);
      await expect(store.isRefreshTokenFamilyRevoked('fam-missing')).resolves.toBe(false);
    });
  });

  describe('revokeUserRefreshTokens', () => {
    it('revokes all active families for valid numeric userId', async () => {
      const qb = createQueryBuilderMock({ affected: 2 });
      familyRepo.createQueryBuilder.mockReturnValue(qb);

      await store.revokeUserRefreshTokens('15');

      expect(qb.where).toHaveBeenCalledWith('user_id = :userId', { userId: 15 });
      expect(qb.andWhere).toHaveBeenCalledWith('revoked_at IS NULL');
      expect(qb.execute).toHaveBeenCalled();
    });

    it('does nothing for non-integer userId', async () => {
      await store.revokeUserRefreshTokens('invalid');
      expect(familyRepo.createQueryBuilder).not.toHaveBeenCalled();
    });
  });
});
