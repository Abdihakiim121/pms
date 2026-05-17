import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModuleAsyncOptions } from '@nestjs/typeorm';

export default (): TypeOrmModuleAsyncOptions => ({
  imports: [ConfigModule],
  inject: [ConfigService],
  useFactory: (config: ConfigService) => {
    const synchronize =
      config.get<string>('DB_SYNCHRONIZE', 'false') === 'true';
    return {
      type: 'mysql',
      host: config.get<string>('DB_HOST'),
      port: Number(config.get<string>('DB_PORT', '3306')),
      username: config.get<string>('DB_USERNAME'),
      password: config.get<string>('DB_PASSWORD'),
      database: config.get<string>('DB_DATABASE'),
      autoLoadEntities: true,
      synchronize,
      migrations: ['dist/database/migrations/*.js'],
      migrationsRun: !synchronize,
      logging:
        config.get<string>('NODE_ENV') === 'development' ? ['error'] : false,
    };
  },
});
