import 'reflect-metadata';
import './env';
import { DataSource } from 'typeorm';
import { Permission } from '../entities/Permission';
import { Role } from '../entities/Role';
import { User } from '../entities/User';
import { InitialSchema1710000000000 } from '../migrations/1710000000000-InitialSchema';

export const AppDataSource = new DataSource({
  type: 'postgres',
  url: process.env.DATABASE_URL,
  entities: [User, Role, Permission],
  migrations: [InitialSchema1710000000000],
  synchronize: false,
  logging: false,
  extra: { connectionTimeoutMillis: 5000 },
  ssl: process.env.DATABASE_SSL === 'true' ? { rejectUnauthorized: true } : false,
});
