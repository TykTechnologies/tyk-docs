import * as fs from 'fs';
import { OUT_DIR } from './shot';
import { seedDashboard } from './seed';

export default async function globalSetup() {
  // The local stack uses a self-signed certificate.
  process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';
  fs.rmSync(OUT_DIR, { recursive: true, force: true });
  fs.mkdirSync(OUT_DIR, { recursive: true });
  await seedDashboard();
}
