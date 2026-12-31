import { tidligereSvar } from '../utledning/innsigelser.ts';
import { expect, it } from 'vitest';
import { kravendringen } from '../utledning/kravendring.ts';
import { svar, vederlagskrav, vederlagssvar } from './brevsak.ts';
import {
  DELVIS,
  FAST,
  REGNING,
  dokument,
  paaberopt,
  postene,
  svarVederlag,
  svikt,
  tekst,
  varsle,
} from './omleggingsforloep.ts';

it('VS-U178 og VS-U179. Etter svar på fritt varsel krever 34.4 et valg for hver post, også ved revisjon', () => {
  const s = paaberopt();
  const [a] = varsle(s, '34.4', 'Graving');
  const alene = (iTide: boolean) => ({
    type: 'brev',
    svar: [svar('vederlag', a!.varsel, { varslet_i_tide: iTide }, {}, null)],
  });
  expect(s.avvist('BH', alene(true))).toBe('UGYLDIG_VURDERING');
  const eget = s.send('BH', alene(false));
  const post = { ...REGNING, varsler: [{ hjemmel: '34.4', ...a }] };
  s.send('TE', vederlagskrav([post, { ...post, beskrivelse: 'Grøft' }]));
  const med = { aksepterer: true, varslet_i_tide: false };
  const uten = { ...med, varslet_i_tide: true };
  const taus = () => vederlagssvar(s, { P1: med, P2: { aksepterer: true } });
  expect(s.avvisning('BH', { type: 'brev', svar: [taus()] })).toMatchObject({
    regel: 'UGYLDIG_VURDERING',
    melding: expect.stringContaining('varslet_i_tide: mangler'),
  });
  svarVederlag(s, { P1: med, P2: uten });
  expect(
    s.avvisning('BH', {
      type: 'revisjon',
      erstatter: s.u().spor.vederlag.gjeldendeSvar!.id,
      svar: taus(),
    })
  ).toMatchObject({
    regel: 'UGYLDIG_VURDERING',
    melding: expect.stringContaining('varslet_i_tide: mangler'),
  });
  const nytt = svarVederlag(s, { P1: med, P2: med });
  const [p1, p2] = postene(s);
  expect(tidligereSvar(s.u())).toMatchObject([
    { dokument: eget.event_id, svar: { gjelder: a!.varsel } },
    { standpunkt: { gjelder: p1!.id, iTide: false } },
    { standpunkt: { gjelder: p2!.id, iTide: true } },
    { dokument: nytt.event_id, standpunkt: { gjelder: p1!.id, iTide: false } },
    { dokument: nytt.event_id, standpunkt: { gjelder: p2!.id, iTide: false } },
  ]);
});

it('VS-U164, VS-U178 og GFK-U53. Retting bytter første varsel, begge inngår fortsatt og bare P2 er unntatt innsigelsen', () => {
  const s = svikt();
  const a = dokument(s, '34.1.2', '2026-09-22');
  const b = dokument(s, '34.1.2', '2026-09-24');
  s.send('TE', vederlagskrav([FAST, { ...FAST, beskrivelse: 'Dekke' }], { viser_til: [a, b] }));
  const med = { hovedkrav_varslet_i_tide: false };
  const begge = { P1: DELVIS, P2: DELVIS };
  const foer = svarVederlag(s, begge, med);
  expect(s.u().spor.vederlag.gjeldendeSvar!.standpunkter[0]).toMatchObject({
    hjemmel: '34.1.2',
    gjelder: a.varsel,
    alleVarslene: [a.varsel, b.varsel],
  });
  const bareEn = { ...begge, P2: { ...DELVIS, hvis_for_sent: 'gjelder_ikke' } };
  const unntak = svarVederlag(s, bareEn, med);
  expect(tekst(unntak)).toContain('Byggherren har ingen innsigelse mot varselet for P2.');
  expect(tekst(unntak)).not.toMatch(/gir opp[^\n]*P1/);
  const historikk = structuredClone(s.journal);
  const siste = s.u().spor.vederlag.gjeldendeSvar!;
  const utkast = { ...vederlagssvar(s, begge, med), spor: 'vederlag' as const };
  const ventende = { ...utkast, erstatter: siste.id };
  expect(s.avvisning('BH', { type: 'revisjon', erstatter: siste.id, svar: utkast })).toBeNull();
  const endring = () => kravendringen(s.u(), historikk.at(-1)!.versjon, [ventende]);
  expect(endring()).toBeNull();
  s.send('TE', { type: 'retting_av_varseldato', varsel: b.varsel, til: '2026-09-21' });
  expect(endring()).toEqual({ spor: 'vederlag', varsel: false, hva: 'ny_dato' });
  expect(s.u().spor.vederlag.gjeldendeSvar).toEqual(siste);
  const nytt = svarVederlag(s, begge, med);
  const [p1, p2] = postene(s);
  const u = s.u();
  expect(u.begrensninger).toEqual([]);
  expect(u.spor.vederlag.gjeldendeSvar!.standpunkter[0]).toMatchObject({
    hjemmel: '34.1.2',
    gjelder: b.varsel,
    alleVarslene: [a.varsel, b.varsel],
  });
  expect(tidligereSvar(u)).toMatchObject([
    { dokument: foer.event_id, standpunkt: { gjelder: a.varsel } },
    {
      dokument: unntak.event_id,
      standpunkt: { gjelder: a.varsel },
      poster: ['P1'],
      utenInnsigelse: ['P2'],
    },
    { dokument: nytt.event_id, standpunkt: { gjelder: b.varsel } },
  ]);
  const poster = tidligereSvar(u)[1].svar.standpunkter;
  expect(poster).toContainEqual(
    expect.objectContaining({ gjelder: p2!.id, hvisForSent: 'gjelder_ikke' })
  );
  expect(poster).not.toContainEqual(
    expect.objectContaining({ gjelder: p1!.id, hvisForSent: 'gjelder_ikke' })
  );
  expect(s.journal.slice(0, historikk.length)).toEqual(historikk);
});
