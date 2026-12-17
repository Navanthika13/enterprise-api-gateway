import { MigrationInterface, QueryRunner } from 'typeorm';

export class InitialSchema1710000000000 implements MigrationInterface {
  name = 'InitialSchema1710000000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('CREATE EXTENSION IF NOT EXISTS "uuid-ossp"');
    await queryRunner.query(`CREATE TABLE "users" (
      "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
      "email" character varying NOT NULL,
      "passwordHash" character varying NOT NULL,
      "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
      CONSTRAINT "PK_users_id" PRIMARY KEY ("id"),
      CONSTRAINT "UQ_users_email" UNIQUE ("email")
    )`);
    await queryRunner.query(`CREATE TABLE "roles" (
      "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
      "name" character varying NOT NULL,
      CONSTRAINT "PK_roles_id" PRIMARY KEY ("id"),
      CONSTRAINT "UQ_roles_name" UNIQUE ("name")
    )`);
    await queryRunner.query(`CREATE TABLE "permissions" (
      "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
      "name" character varying NOT NULL,
      "description" character varying NOT NULL,
      CONSTRAINT "PK_permissions_id" PRIMARY KEY ("id"),
      CONSTRAINT "UQ_permissions_name" UNIQUE ("name")
    )`);
    await queryRunner.query(`CREATE TABLE "user_roles" (
      "usersId" uuid NOT NULL,
      "rolesId" uuid NOT NULL,
      CONSTRAINT "PK_user_roles" PRIMARY KEY ("usersId", "rolesId"),
      CONSTRAINT "FK_user_roles_user" FOREIGN KEY ("usersId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE,
      CONSTRAINT "FK_user_roles_role" FOREIGN KEY ("rolesId") REFERENCES "roles"("id") ON DELETE CASCADE ON UPDATE CASCADE
    )`);
    await queryRunner.query(`CREATE TABLE "role_permissions" (
      "rolesId" uuid NOT NULL,
      "permissionsId" uuid NOT NULL,
      CONSTRAINT "PK_role_permissions" PRIMARY KEY ("rolesId", "permissionsId"),
      CONSTRAINT "FK_role_permissions_role" FOREIGN KEY ("rolesId") REFERENCES "roles"("id") ON DELETE CASCADE ON UPDATE CASCADE,
      CONSTRAINT "FK_role_permissions_permission" FOREIGN KEY ("permissionsId") REFERENCES "permissions"("id") ON DELETE CASCADE ON UPDATE CASCADE
    )`);
    await queryRunner.query('CREATE INDEX "IDX_user_roles_role" ON "user_roles" ("rolesId")');
    await queryRunner.query('CREATE INDEX "IDX_role_permissions_permission" ON "role_permissions" ("permissionsId")');
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE "role_permissions"');
    await queryRunner.query('DROP TABLE "user_roles"');
    await queryRunner.query('DROP TABLE "permissions"');
    await queryRunner.query('DROP TABLE "roles"');
    await queryRunner.query('DROP TABLE "users"');
  }
}
