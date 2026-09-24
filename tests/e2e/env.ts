export const E2E_PORT = 3100;
export const E2E_ENV = {
  DATABASE_PATH: './data/e2e.db',
  UPLOADS_DIR: './uploads-e2e',
  ADMIN_EMAIL: 'owner@example.com',
  ADMIN_PASSWORD: 'e2e-long-password-1',
  NEXT_DIST_DIR: '.next-e2e',
  SITE_URL: `http://localhost:${E2E_PORT}`,
};
