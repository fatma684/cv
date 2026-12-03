import { execSync } from 'child_process';

/** Brings the test database up to the current migrations (non-destructive). Refuses anything that is not clearly a test DB. */
export default function globalSetup() {
  const url = process.env.TEST_DATABASE_URL;
  if (!url) throw new Error('Set TEST_DATABASE_URL (a disposable database whose name contains "test") to run e2e tests.');
  const dbName = new URL(url).pathname.slice(1);
  if (!/test/i.test(dbName)) throw new Error(`Refusing to reset "${dbName}": the e2e database name must contain "test".`);
  execSync('npx prisma migrate deploy', {
    env: { ...process.env, DATABASE_URL: url },
    stdio: 'inherit',
  });
  // Reference data (countries incl. TN/MA/DZ, training types, languages) the app needs.
  execSync('npx prisma db seed', { env: { ...process.env, DATABASE_URL: url }, stdio: 'inherit' });
}
