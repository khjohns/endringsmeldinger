import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const SKRIPT = path.resolve(__dirname, 'lesevakt.mjs');

const kjor = (input: object) =>
  spawnSync('node', [SKRIPT], { input: JSON.stringify(input), encoding: 'utf8' });

const lagretSvar = {
  tool_name: 'Read',
  tool_input: { file_path: '/root/.claude/projects/-home-user-x/abc/tool-results/b1.txt' },
};

describe('lesevakt', () => {
  it('avviser et lagret verktøysvar uten begrenset limit i hovedtråden og viser til grep og subagent', () => {
    for (const tool_input of [
      lagretSvar.tool_input,
      { ...lagretSvar.tool_input, offset: 40 },
      { ...lagretSvar.tool_input, limit: 0 },
      { ...lagretSvar.tool_input, limit: null },
      { ...lagretSvar.tool_input, limit: 40, allow_large: true },
      { file_path: 'C:\\Users\\x\\.claude\\projects\\p\\tool-results\\b1.txt' },
    ]) {
      const svar = kjor({ ...lagretSvar, tool_input });
      expect(svar.status, tool_input.file_path).toBe(2);
      expect(svar.stderr).toContain('grep');
      expect(svar.stderr).toContain('subagent');
    }
  });

  it('slipper et lagret verktøysvar gjennom med limit', () => {
    const tool_input = { ...lagretSvar.tool_input, offset: 1, limit: 40 };
    expect(kjor({ ...lagretSvar, tool_input }).status).toBe(0);
  });

  it('slipper det samme kallet gjennom fra en agent', () => {
    for (const agent_type of ['general-purpose', 'Explore', 'ci-logg'])
      expect(kjor({ ...lagretSvar, agent_type }).status, agent_type).toBe(0);
  });

  it('slipper en fil utenfor tool-results og andre verktøy gjennom', () => {
    expect(
      kjor({ tool_name: 'Read', tool_input: { file_path: '/home/user/repo/CLAUDE.md' } }).status
    ).toBe(0);
    expect(
      kjor({ tool_name: 'Read', tool_input: { file_path: '/home/user/tool-results-notat.md' } })
        .status
    ).toBe(0);
    expect(kjor({ tool_name: 'Grep', tool_input: lagretSvar.tool_input }).status).toBe(0);
  });

  it('slipper en Read uten tool_input gjennom', () => {
    expect(kjor({ tool_name: 'Read', tool_input: null }).status).toBe(0);
  });

  it('avviser et kall den ikke kan lese', () => {
    const svar = spawnSync('node', [SKRIPT], { input: 'ikke json', encoding: 'utf8' });
    expect(svar.status).toBe(2);
  });
});
