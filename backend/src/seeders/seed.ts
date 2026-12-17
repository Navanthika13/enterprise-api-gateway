import '../config/env';
import bcrypt from 'bcrypt';
import { AppDataSource } from '../config/data-source';
import { Permission } from '../entities/Permission';
import { Role } from '../entities/Role';
import { User } from '../entities/User';

async function seed(): Promise<void> {
  await AppDataSource.initialize();
  try {
    const roleRepository = AppDataSource.getRepository(Role);
    const permissionRepository = AppDataSource.getRepository(Permission);
    const userRepository = AppDataSource.getRepository(User);
    const permissionNames = ['monitoring:read', 'cache:manage', 'security:admin'];
    const permissions: Permission[] = [];
    for (const name of permissionNames) {
      let permission = await permissionRepository.findOneBy({ name });
      if (!permission) {
        permission = permissionRepository.create({ name, description: `Allows ${name.replace(':', ' ')}` });
        await permissionRepository.save(permission);
      }
      permissions.push(permission);
    }

    let adminRole = await roleRepository.findOne({ where: { name: 'admin' }, relations: { permissions: true } });
    if (!adminRole) adminRole = roleRepository.create({ name: 'admin', permissions });
    else adminRole.permissions = permissions;
    await roleRepository.save(adminRole);

    let userRole = await roleRepository.findOne({ where: { name: 'user' }, relations: { permissions: true } });
    if (!userRole) userRole = roleRepository.create({ name: 'user', permissions: [] });
    await roleRepository.save(userRole);

    const email = process.env.SEED_ADMIN_EMAIL;
    const password = process.env.SEED_ADMIN_PASSWORD;
    if (!email || !password || password.length < 12) {
      throw new Error('Set SEED_ADMIN_EMAIL and a SEED_ADMIN_PASSWORD of at least 12 characters');
    }
    let admin = await userRepository.findOne({ where: { email: email.toLowerCase() }, relations: { roles: true } });
    if (!admin) {
  admin = userRepository.create({
    email: email.toLowerCase(),
    passwordHash: await bcrypt.hash(password, 12),
    roles: [adminRole],
  });
} else {
  admin.passwordHash = await bcrypt.hash(password, 12);
  admin.roles = [adminRole];
}

await userRepository.save(admin);
    console.log(`Seed complete. Admin account: ${email}`);
  } finally {
    await AppDataSource.destroy();
  }
}

void seed().catch((error: unknown) => {
  console.error('Seed failed', error);
  process.exitCode = 1;
});
