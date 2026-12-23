import * as F from './felles.ts'; import * as M from './modeller.ts'; import { writeFileSync } from 'node:fs';
const o = await F.lagOppsett(); const eier = o.datalag.base.pool; const biter: string[] = [];
const p = { request: () => { const r = eier.request(); const b = r.batch.bind(r); (r as any).batch = (s: string) => { biter.push(s); return b(s); }; return r; } };
try { await M.skalar(p); writeFileSync(new URL('../../database/migrasjoner/20261223130000_proeve_skalar.sql', import.meta.url), '-- Prøve, ikke for merge\n' + biter.join('\nGO\n') + '\nGO\n'); console.log(biter.length, 'satser'); } finally { await F.rydd(o); } process.exit(0);
