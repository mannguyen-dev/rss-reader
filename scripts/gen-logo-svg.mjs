// Sinh public/icons/favicon.svg và scripts/icon-maskable.svg từ src/core/ui/logo.ts (nguồn duy nhất của logo).
// Chạy: node --experimental-strip-types scripts/gen-logo-svg.mjs
import { writeFile } from 'node:fs/promises';
import { logoSvg } from '../src/core/ui/logo.ts';

await writeFile('public/icons/favicon.svg', `${logoSvg()}\n`);
await writeFile('scripts/icon-maskable.svg', `${logoSvg({ maskable: true })}\n`);
