import { seedDefaults } from '../src/lib/seed';

async function main() {
  const email = process.env.ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password) console.warn('ADMIN_EMAIL / ADMIN_PASSWORD not set: skipping admin creation.');
  const result = await seedDefaults({
    admin: email && password ? { email, password } : undefined,
    demo: process.argv.includes('--demo'),
  });
  console.log('Seed complete:', result);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
