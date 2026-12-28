import * as fs from 'fs';
import { OUT_DIR } from './shot';

export default async function aiStudioGlobalSetup() {
  fs.rmSync(OUT_DIR, { recursive: true, force: true });
  fs.mkdirSync(OUT_DIR, { recursive: true });
}
