import * as fs from 'fs';
import { OUT_DIR } from './shot';
import { seedPortal } from './portal-seed';
import { reloadGateway } from './portal-shot';

export default async function portalGlobalSetup() {
  process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';
  fs.rmSync(OUT_DIR, { recursive: true, force: true });
  fs.mkdirSync(OUT_DIR, { recursive: true });
  await seedPortal();
  // The Gateway may have started before the seed created the policies; make it load them now.
  await reloadGateway().catch(() => {});
}
