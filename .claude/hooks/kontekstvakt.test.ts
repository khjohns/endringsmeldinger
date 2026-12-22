import { spawnSync } from 'node:child_process';
import { appendFileSync, cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

let mappe: string;
let skript: string;
let transkript: string;

beforeEach(() => {
  mappe = mkdtempSync(path.join(tmpdir(), 'kontekstvakt-test-'));
  mkdirSync(path.join(mappe, '.claude/hooks'), { recursive: true });
  skript = path.join(mappe, '.claude/hooks/kontekstvakt.mjs');
  cpSync(path.resolve(__dirname, 'kontekstvakt.mjs'), skript);
  writeFileSync(
    path.join(mappe, '.claude/settings.json'),
    JSON.stringify({ modelSettings: { 'modell-stor': { autoCompactWindow: 700_000 } } })
  );
  transkript = path.join(mappe, 'transkript.jsonl');
  writeFileSync(transkript, '');
});

afterEach(() => rmSync(mappe, { recursive: true, force: true }));

const skrivLinje = (linje: object) => appendFileSync(transkript, `${JSON.stringify(linje)}\n`);

const skrivSvar = (tokens: number, ekstra: object = {}) =>
  skrivLinje({
    type: 'assistant',
    isSidechain: false,
    message: {
      model: 'modell-stor',
      usage: {
        input_tokens: 2,
        cache_creation_input_tokens: 1_000,
        cache_read_input_tokens: tokens - 1_502,
        output_tokens: 500,
      },
    },
    ...ekstra,
  });

const kjor = (inn: object | string = {}) => {
  const svar = spawnSync('node', [skript], {
    input:
      typeof inn === 'string'
        ? inn
        : JSON.stringify({
            hook_event_name: 'PostToolBatch',
            session_id: 'okt-1',
            transcript_path: transkript,
            model: 'modell-stor',
            context_window: { context_window_size: 1_000_000 },
            ...inn,
          }),
    encoding: 'utf8',
    env: { ...process.env, TMPDIR: mappe },
  });
  return { ...svar, tekst: svar.stdout && JSON.parse(svar.stdout).hookSpecificOutput };
};

const varselVed = (tokens: number, inn: object = {}): string => {
  skrivSvar(tokens);
  const { status, tekst } = kjor(inn);
  expect(status).toBe(0);
  return tekst ? tekst.additionalContext : '';
};

describe('kontekstvakt', () => {
  it('skriver ingenting under den nedre grensen', () => {
    skrivSvar(499_999);
    const svar = kjor();
    expect(svar.stdout + svar.stderr).toBe('');
  });

  it('sier fra én gang ved 500 000 og én gang ved 550 000 når vinduet er 700 000', () => {
    expect(varselVed(500_000)).toContain('over 500000. Vurder');
    expect(varselVed(530_000)).toBe('');
    expect(varselVed(550_000)).toContain('stoppgrensen 550000. Push');
    expect(varselVed(574_999)).toBe('');
  });

  it('gjentar stoppvarselet for hver 25 000 tokens', () => {
    varselVed(550_000);
    expect(varselVed(575_000)).toContain('stoppgrensen');
    expect(varselVed(599_999)).toBe('');
    expect(varselVed(600_000)).toContain('stoppgrensen');
  });

  it('teller på nytt etter en komprimering, også når konteksten fortsatt er over grensen', () => {
    varselVed(500_000);
    varselVed(550_000);
    expect(varselVed(500_000)).toBe('');
    kjor({ hook_event_name: 'SessionStart', source: 'compact' });
    expect(varselVed(500_000)).toContain('Vurder');
    expect(varselVed(550_000)).toContain('stoppgrensen');
  });

  it('regner ikke et svar fra før komprimeringen', () => {
    skrivSvar(560_000);
    skrivLinje({ type: 'system', subtype: 'compact_boundary' });
    expect(kjor().stdout).toBe('');
  });

  it('holder øktene fra hverandre', () => {
    varselVed(500_000);
    expect(varselVed(500_000, { session_id: 'okt-2' })).toContain('Vurder');
  });

  it('senker grensene for en modell uten egen linje og for et mindre modellvindu', () => {
    expect(varselVed(285_713, { model: 'modell-ukjent' })).toBe('');
    expect(varselVed(285_714, { model: 'modell-ukjent' })).toContain('over 285714');
    expect(varselVed(314_286, { model: 'modell-ukjent' })).toContain('stoppgrensen 314286');
    const liten = { session_id: 'okt-2', context_window: { context_window_size: 200_000 } };
    expect(varselVed(142_856, liten)).toBe('');
    expect(varselVed(142_857, liten)).toContain('over 142857');
    expect(varselVed(157_143, liten)).toContain('stoppgrensen 157143');
  });

  it('finner linja i innstillingene når modellnavnet har et tillegg i klammer', () => {
    expect(varselVed(499_999, { model: 'modell-stor[1m]' })).toBe('');
  });

  it('skriver ingenting for et kall i en subagent, og regner ikke svarene derfra', () => {
    skrivSvar(560_000);
    expect(kjor({ agent_id: 'a1', agent_type: 'Explore' }).stdout).toBe('');
    skrivSvar(100_000);
    skrivSvar(560_000, { isSidechain: true });
    expect(kjor().stdout).toBe('');
  });

  it('måler hovedtråden når økta er startet med --agent', () => {
    expect(varselVed(500_000, { agent_type: 'orkestrator' })).toContain('Vurder');
  });

  it('finner svaret bak store verktøysvar og hopper over et syntetisk svar', () => {
    skrivSvar(500_000);
    skrivLinje({
      type: 'assistant',
      message: { model: '<synthetic>', usage: { input_tokens: 0 } },
    });
    skrivLinje({ type: 'user', message: { content: 'æ'.repeat(1_000_000) } });
    expect(kjor().tekst.additionalContext).toContain('Vurder');
  });

  it('sier fra etter en komprimering, og bare da, når økta starter', () => {
    const start = { hook_event_name: 'SessionStart' };
    const { tekst } = kjor({ ...start, source: 'compact' });
    expect(tekst.hookEventName).toBe('SessionStart');
    expect(tekst.additionalContext).toContain('økta er komprimert');
    expect(kjor({ ...start, source: 'startup' }).stdout).toBe('');
  });

  it('stopper ikke kallet når den ikke kan måle', () => {
    for (const inn of ['ikke json', { transcript_path: '/finnes/ikke' }]) {
      const svar = kjor(inn);
      expect(svar.status).toBe(0);
      expect(svar.stdout).toBe('');
      expect(svar.stderr).toContain('kunne ikke måle');
    }
    expect(kjor().status).toBe(0);
  });
});
