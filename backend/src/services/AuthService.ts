import bcrypt from 'bcrypt';
import jwt, { SignOptions } from 'jsonwebtoken';
import { DataSource } from 'typeorm';
import { Role } from '../entities/Role';
import { User } from '../entities/User';
import { AppError } from '../utils/AppError';

const jwtSecret = process.env.JWT_SECRET || 'local-development-secret-change-before-deploy-32chars';

export class AuthService {
  constructor(private readonly dataSource: DataSource) {}

  async register(email: string, password: string) {
    const userRepository = this.dataSource.getRepository(User);
    const existing = await userRepository.findOneBy({ email: email.toLowerCase() });
    if (existing) throw new AppError('An account with this email already exists', 409);

    const role = await this.dataSource.getRepository(Role).findOneBy({ name: 'user' });
    if (!role) throw new AppError('User role is not configured', 500);
    const user = userRepository.create({
      email: email.toLowerCase(),
      passwordHash: await bcrypt.hash(password, 12),
      roles: [role],
    });
    await userRepository.save(user);
    return this.issueToken(user);
  }

  async login(email: string, password: string) {
    const userRepository = this.dataSource.getRepository(User);
    const user = await userRepository
      .createQueryBuilder('user')
      .addSelect('user.passwordHash')
      .leftJoinAndSelect('user.roles', 'role')
      .leftJoinAndSelect('role.permissions', 'permission')
      .where('LOWER(user.email) = LOWER(:email)', { email })
      .getOne();
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      throw new AppError('Invalid email or password', 401);
    }
    return this.issueToken(user);
  }

  private issueToken(user: User) {
    const payload = {
      sub: user.id,
      email: user.email,
      roles: (user.roles || []).map((role) => role.name),
      permissions: (user.roles || []).flatMap((role) => (role.permissions || []).map((p) => p.name)),
    };
    const options: SignOptions = {
      expiresIn: (process.env.JWT_EXPIRES_IN || '1h') as SignOptions['expiresIn'],
    };
    return { accessToken: jwt.sign(payload, jwtSecret, options), tokenType: 'Bearer' };
  }

  static get secret(): string {
    return jwtSecret;
  }
}
