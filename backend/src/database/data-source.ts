import 'dotenv/config';
import { DataSource } from 'typeorm';
import { join } from 'path';

const ext = __filename.endsWith('.js') ? 'js' : 'ts';
const srcRoot = join(__dirname, '..');

export const AppDataSource = new DataSource({
  type: 'mysql',
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT ?? 3306),
  username: process.env.DB_USERNAME,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_DATABASE,
  entities: [join(srcRoot, 'modules', '**', 'entities', `*.entity.${ext}`)],
  migrations: [join(__dirname, 'migrations', `*.${ext}`)],
  synchronize: false,
  logging: ['error', 'warn'],
});
