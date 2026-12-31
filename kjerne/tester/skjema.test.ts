import { expect, it } from 'vitest';
import { feilI } from '../format/skjema.ts';

it('flere feil i ett alternativ hindrer ikke at et senere alternativ passer (#3638)', () => {
  const verdi = { dager: 20 };
  const alternativer = {
    anyOf: [
      { required: ['beloep', 'begrunnelse'], additionalProperties: false },
      { required: ['dager'], properties: { dager: { type: 'integer', minimum: 1 } } },
    ],
  };
  expect(feilI(verdi, alternativer)).toEqual([]);
  expect(feilI({ dager: 0 }, alternativer)).toEqual([
    '$: {"dager":0} passer ingen av alternativene',
  ]);
});

it('alle feil utenfor alternativene står i meldingen også når ingen alternativer passer (#3638)', () => {
  const brev = {
    required: ['dato', 'avsender'],
    properties: { svar: { anyOf: [{ const: 'ja' }, { const: 'nei' }] } },
    additionalProperties: false,
  };
  expect(feilI({ svar: '?', annet: 1 }, brev)).toEqual([
    '$.dato: mangler',
    '$.avsender: mangler',
    '$.svar: "?" passer ingen av alternativene',
    '$.annet: ukjent felt',
  ]);
});
