#!/usr/bin/env node
// PreToolUse-hook: hovedtråden leser ikke et lagret verktøysvar helt. Svaret leses på nytt i hvert
// kall etterpå. Det leses med grep, et utsnitt eller av en subagent (arbeidsøkt-skillen, «Små
// verktøysvar», #2551). Et kall fra en agent har agent_type og slipper gjennom.
import { readFileSync } from 'node:fs';

const LAGRET_VERKTOYSVAR = /[\\/]tool-results[\\/]/;

/** Grunnen til at kallet avvises, eller null. */
export function vurder({ tool_name: verktoy, tool_input: inn = {}, agent_type }) {
  if (agent_type || verktoy !== 'Read') return null;
  if (LAGRET_VERKTOYSVAR.test(String(inn.file_path ?? '')) && inn.limit === undefined)
    return 'Et lagret verktøysvar leses ikke helt';
  return null;
}

try {
  const grunn = vurder(JSON.parse(readFileSync(0, 'utf8')));
  if (grunn) {
    process.stderr.write(
      `lesevakt: ${grunn} i hovedtråden. Bruk grep eller tail, Read med limit, eller en ` +
        'subagent når svaret er stort og uoversiktlig.\n'
    );
    process.exit(2);
  }
} catch (feil) {
  process.stderr.write(`lesevakt: kunne ikke vurdere kallet (${feil.message}).\n`);
  process.exit(2);
}
