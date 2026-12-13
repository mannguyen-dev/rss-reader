// @vitest-environment node
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import headers from '../security-headers.json' with { type: 'json' };

describe('deploy/nginx.conf', () => {
  const conf = readFileSync(new URL('./nginx.conf', import.meta.url), 'utf8');
  it.each(Object.entries(headers))('có header %s giống security-headers.json', (name, value) => {
    expect(conf).toContain(`add_header ${name} "${value}" always;`);
  });
  it('có SPA fallback về index.html', () => {
    expect(conf).toContain('try_files $uri $uri/ /index.html;');
  });
});
