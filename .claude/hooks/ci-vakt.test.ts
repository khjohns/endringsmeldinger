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
const bash = (command: string) => ({ tool_name: 'Bash', tool_input: { command } });

describe('ci-vakt', () => {
  it('avviser sjekkene, statusen og loggene i hovedtråden og viser til agentene', () => {
    for (const kall of [
      sjekkene,
      { ...sjekkene, tool_input: { method: 'get_status' } },
      loggen,
      { tool_name: 'mcp__github__actions_list', tool_input: {} },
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
    }
  });

  it('slipper andre lesinger av en PR gjennom i hovedtråden', () => {
    for (const method of ['get', 'get_diff', 'get_files', 'get_comments'])
      expect(kjor({ ...sjekkene, tool_input: { method } }).status, method).toBe(0);
  });

  it('avviser henting av jobblogger i Bash og viser til ci-logg', () => {
    for (const command of [
      'gh api repos/khjohns/endringsmeldinger/actions/jobs/123/logs',
      'gh api /repos/khjohns/endringsmeldinger/actions/runs/456/logs > logg.txt',
      'cd /home/user/endringsmeldinger && gh api repos/khjohns/endringsmeldinger/actions/jobs/123/logs | tail -n 50',
      'gh run view 456 --log',
      'gh run view 456 --log-failed',
      'gh run view --job 123 --log',
      'gh api \\\n  repos/khjohns/endringsmeldinger/actions/jobs/123/logs',
    ]) {
      const svar = kjor(bash(command));
      expect(svar.status, command).toBe(2);
      expect(svar.stderr, command).toContain('ci-logg');
    }
  });

  it('slipper loggehentingen i Bash gjennom fra ci-logg', () => {
    for (const agent_type of ['ci-logg', 'general-purpose']) {
      const kall = {
        ...bash('gh api repos/khjohns/endringsmeldinger/actions/jobs/123/logs'),
        agent_type,
      };
      expect(kjor(kall).status, agent_type).toBe(0);
    }
  });

  it('slipper statuskall, rerun og pr_status-skriptet gjennom i hovedtråden', () => {
    for (const command of [
      'gh api repos/khjohns/endringsmeldinger/commits/abc/check-runs --jq ".check_runs[].name"',
      'gh api "repos/khjohns/endringsmeldinger/actions/runs?head_sha=abc" --jq ".workflow_runs[0].id"',
      'gh api repos/khjohns/endringsmeldinger/actions/runs/456/jobs --jq ".jobs[].id"',
      'gh api -X POST repos/khjohns/endringsmeldinger/actions/runs/456/rerun-failed-jobs',
      'gh run view 456 --json status --jq .status',
      'gh run view 456',
      'python3 docs/verktoy/pr_status.py 2651',
      'git log --oneline -3',
      'ls docs',
    ]) {
      expect(kjor(bash(command)).status, command).toBe(0);
    }
  });

  it('slipper et Bash-kall uten kommando gjennom', () => {
    expect(kjor({ tool_name: 'Bash', tool_input: {} }).status).toBe(0);
  });

  it('avviser et kall den ikke kan lese', () => {
    const svar = spawnSync('node', [SKRIPT], { input: 'ikke json', encoding: 'utf8' });
    expect(svar.status).toBe(2);
  });
});
