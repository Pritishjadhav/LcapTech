import 'dotenv/config';
import { execSync } from 'child_process';

const rawUrl = process.env.DATABASE_URL;
if (!rawUrl) {
  throw new Error('DATABASE_URL is not configured.');
}

const testUrl = new URL(rawUrl);
testUrl.pathname = '/lcaptech_ems_test';

const testEnv = {
  ...process.env,
  NODE_ENV: 'test',
  DATABASE_URL: testUrl.toString(),
};

execSync('npx prisma db push --skip-generate', { stdio: 'inherit', env: testEnv });
execSync('npx tsx prisma/seed.ts', { stdio: 'inherit', env: testEnv });
execSync('npx vitest run --testTimeout 25000', { stdio: 'inherit', env: testEnv });
