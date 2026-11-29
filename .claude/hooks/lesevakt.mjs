#!/usr/bin/env node
// PreToolUse-hook: avviser Read av et lagret verktøysvar uten en begrenset limit i hovedtråden
// (arbeidsøkt-skillen, «Små verktøysvar», #2551). Et kall fra en agent har agent_type.
import { readFileSync } from 'node:fs';

const LAGRET_VERKTOYSVAR = /[\\/]tool-results[\\/]/;

/** Grunnen til at kallet avvises, eller null. */
export function vurder({ tool_name: verktoy, tool_input, agent_type }) {
  if (agent_type || verktoy !== 'Read') return null;
  const inn = tool_input ?? {};
  if (!LAGRET_VERKTOYSVAR.test(String(inn.file_path ?? ''))) return null;
  const begrenset = Number.isInteger(inn.limit) && inn.limit > 0 && inn.allow_large !== true;
  return begrenset ? null : 'Et lagret verktøysvar leses ikke helt';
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
