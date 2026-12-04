import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const SKRIPT = path.resolve(__dirname, 'ci-vakt.mjs');

const kjor = (input: object) =>
  spawnSync('node', [SKRIPT], { input: JSON.stringify(input), encoding: 'utf8' });

const sjekkene = {
  tool_name: 'mcp__github__pull_request_read',
  tool_input: { method: 'get_check_runs' },
};
const loggen = { tool_name: 'mcp__github__get_job_logs', tool_input: { job_id: 1 } };
const ghApiLoggen = {
  tool_name: 'Bash',
  tool_input: { command: 'gh api repos/khjohns/endringsmeldinger/actions/jobs/1/logs' },
};
const ghApiSjekkene = {
  tool_name: 'Bash',
  tool_input: {
    command: 'gh api repos/khjohns/endringsmeldinger/commits/abc123/check-runs --jq .check_runs',
  },
};

describe('ci-vakt', () => {
  it('avviser sjekkene, statusen og loggene i hovedtråden og viser til agentene', () => {
    for (const kall of [
      sjekkene,
      { ...sjekkene, tool_input: { method: 'get_status' } },
      loggen,
      { tool_name: 'mcp__github__actions_list', tool_input: {} },
      ghApiLoggen,
      ghApiSjekkene,
    ]) {
      const svar = kjor(kall);
      expect(svar.status, kall.tool_name).toBe(2);
      expect(svar.stderr).toContain('ci-status');
    }
  });

  it('slipper de samme kallene gjennom fra en agent', () => {
    for (const agent_type of ['ci-status', 'ci-logg', 'general-purpose']) {
      expect(kjor({ ...sjekkene, agent_type }).status, agent_type).toBe(0);
      expect(kjor({ ...loggen, agent_type }).status, agent_type).toBe(0);
      expect(kjor({ ...ghApiLoggen, agent_type }).status, agent_type).toBe(0);
      expect(kjor({ ...ghApiSjekkene, agent_type }).status, agent_type).toBe(0);
    }
  });

  it('slipper andre lesinger av en PR gjennom i hovedtråden', () => {
    for (const method of ['get', 'get_diff', 'get_files', 'get_comments'])
      expect(kjor({ ...sjekkene, tool_input: { method } }).status, method).toBe(0);
  });

  it('slipper gh api mot en PR, issue eller kommentar gjennom i hovedtråden', () => {
    for (const command of [
      'gh api repos/khjohns/endringsmeldinger/pulls/1 --jq .body',
      'gh api repos/khjohns/endringsmeldinger/issues/1/comments --paginate',
      'git diff --name-only origin/main...origin/gren',
    ])
      expect(kjor({ tool_name: 'Bash', tool_input: { command } }).status, command).toBe(0);
  });

  it('avviser et kall den ikke kan lese', () => {
    const svar = spawnSync('node', [SKRIPT], { input: 'ikke json', encoding: 'utf8' });
    expect(svar.status).toBe(2);
  });
});
