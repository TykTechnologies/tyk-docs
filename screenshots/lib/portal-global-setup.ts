import * as fs from 'fs';
import { OUT_DIR } from './shot';
import { seedPortal } from './portal-seed';

export default async function portalGlobalSetup() {
  process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';
  fs.rmSync(OUT_DIR, { recursive: true, force: true });
  fs.mkdirSync(OUT_DIR, { recursive: true });
  await seedPortal();
}
