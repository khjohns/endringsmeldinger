#!/usr/bin/env node
// PreToolUse-hook: hovedtråden henter ikke sjekkene eller loggene i CI selv. Svarene er flere
// tusen tokens JSON som leses på nytt i hvert kall etterpå. Agenten ci-status henter statusen,
// og ci-logg leser en rød logg (arbeidsøkt-skillen, «PR-en og CI»). Et kall fra en agent har
// agent_type og slipper gjennom.
import { readFileSync } from 'node:fs';

const LOGGER_OG_KJOERINGER = new Set([
  'mcp__github__get_job_logs',
  'mcp__github__get_check_run',
  'mcp__github__actions_get',
  'mcp__github__actions_list',
]);
const SJEKKENE_I_PR = new Set(['get_check_runs', 'get_status']);
const GH_API_TIL_LOGG_ELLER_KJOERING = /\bgh\s+api\b[\s\S]*(actions\/jobs\/\d+\/logs|check-runs)/;

/** Grunnen til at kallet avvises, eller null. */
export function vurder({ tool_name: verktoy, tool_input: inn = {}, agent_type }) {
  if (agent_type) return null;
  if (LOGGER_OG_KJOERINGER.has(verktoy)) return 'Loggene og kjøringene i CI';
  if (verktoy === 'mcp__github__pull_request_read' && SJEKKENE_I_PR.has(inn.method))
    return 'Sjekkene på en PR';
  if (verktoy === 'Bash' && GH_API_TIL_LOGG_ELLER_KJOERING.test(inn.command ?? ''))
    return 'Loggene og kjøringene i CI';
  return null;
}

try {
  const grunn = vurder(JSON.parse(readFileSync(0, 'utf8')));
  if (grunn) {
    process.stderr.write(
      `ci-vakt: ${grunn} hentes ikke i hovedtråden. Bruk agenten ci-status for statusen og ` +
        'ci-logg for en rød jobb.\n'
    );
    process.exit(2);
  }
} catch (feil) {
  process.stderr.write(`ci-vakt: kunne ikke vurdere kallet (${feil.message}).\n`);
  process.exit(2);
}
