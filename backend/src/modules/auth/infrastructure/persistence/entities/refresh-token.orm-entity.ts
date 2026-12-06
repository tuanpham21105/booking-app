import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
} from 'typeorm';
import { RefreshTokenFamilyOrmEntity } from './refresh-token-family.orm-entity';

@Entity('refresh_tokens')
export class RefreshTokenOrmEntity {
  @PrimaryColumn({ name: 'id', type: 'varchar', length: 64 })
  id: string;

  @Index()
  @Column({ name: 'family_id', type: 'varchar', length: 64, nullable: false })
  familyId: string;

  @ManyToOne(() => RefreshTokenFamilyOrmEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'family_id', referencedColumnName: 'familyId' })
  family?: RefreshTokenFamilyOrmEntity;

  @Index()
  @Column({ name: 'user_id', type: 'integer', nullable: false })
  userId: number;

  @Column({ name: 'created_at', type: 'timestamptz', nullable: false })
  createdAt: Date;

  @Index()
  @Column({ name: 'expires_at', type: 'timestamptz', nullable: false })
  expiresAt: Date;

  @Index()
  @Column({ name: 'family_expires_at', type: 'timestamptz', nullable: false })
  familyExpiresAt: Date;

  @Column({ name: 'used_at', type: 'timestamptz', nullable: true })
  usedAt: Date | null;

  @Column({ name: 'claims', type: 'jsonb', nullable: true })
  claims: Record<string, unknown> | null;
}
