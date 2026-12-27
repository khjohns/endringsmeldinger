import { afterEach, describe, expect, it } from 'vitest';
import {
  dokumentvarslet,
  flereInnsigelser,
  rettingEtterSvar,
  toEnhetsprisvarsler,
  tilbudsforloep,
  TILBUDSTILFELLER,
  godta,
} from '#kjerne/tester/omleggingsforloep.ts';
import { KJERNE } from '#kjerne/versjon.ts';
import { rapportsvaret } from '#lib/kontroll/rapportsvaret.ts';
import { rapportvisning } from '../rapporten';
import { varselsdatoene } from '../varselsdatoene';
import { brevene } from '../lesing';
import { kravetOgSvaret } from '../vederlagsoversikt';
import { vederlagetIAksepten } from '../akseptvirkning';
import { valgFraSvaret } from '../kommandoer';
import { varsleneSomVelgesPaaNytt } from '../innsigelser';
import { kravposterI } from '#kjerne/spor/vederlag/format.ts';
import { cleanup, screen, fireEvent } from '@testing-library/svelte';
import { render } from '@testing-library/svelte';
import Vederlagssvar from '../Vederlagssvar.svelte';
import { tomtSvar, tomPost } from '../kommandoer';
import type { Sak } from '#kjerne/tester/omleggingsforloep.ts';
import type { Part } from '#kjerne/typer.ts';
import { lagKjernesak } from '#lib/kjernesak/kontekst.svelte.ts';
import { linje, MERKING, SAK } from '#lib/kjernesak/__tests__/provejournal.ts';
import Kravvarselbytte from '../Kravvarselbytte.svelte';
import { reaktiv } from './reaktiv.svelte.ts';
afterEach(cleanup);

describe('Samme tilbudsforløp som kjernen (OV-U115 punkt 5a og 25, #3560 svar 8 A)', () => {
  it.each(TILBUDSTILFELLER)('$navn: Når du sender', (tilfelle) => {
    const { s } = tilbudsforloep(tilfelle);
    godta(s);
    const u = s.u();
    const v = u.spor.vederlag;
    const brev = brevene(u).find((b) => b.id === v.gjeldendeSvar!.dokument)!;
    expect(v.enighet).not.toBeNull();
    const linjene = vederlagetIAksepten(u, v.enighet, v.krav, brev)
      .join(' ')
      .replaceAll('\u00a0', ' ');
    expect(linjene).toContain('100 000 kr');
    expect(linjene.includes('P1 venter på tilbud')).toBe(tilfelle.venter);
  });
  it.each(TILBUDSTILFELLER)('$navn: svar og enighet i rapporten', (tilfelle) => {
    const { s } = tilbudsforloep(tilfelle);
    godta(s);
    const v = rapportvisning(
      rapportsvaret(
        [
          {
            sakId: s.journal[0]!.sak_id,
            opprettet: '2026-10-01T08:00:00Z',
            sakskode: { kode: 'koe', loepenummer: 17 },
            journal: s.journal,
          },
        ],
        new Date('2026-10-31'),
        KJERNE
      )
    );
    const rad = v.grupper[0]!.rader[0]!;
    for (const kolonne of ['svarVederlag', 'enighetVederlag'] as const) {
      const celle = v
        .celle(rad, kolonne, 'alle')
        .flatMap((x) => [x.tekst, ...x.linjer.map((l) => l.tekst)])
        .join(' ');
      expect(celle.includes('P1 venter på tilbud')).toBe(tilfelle.venter);
    }
  });
  it('oversikten viser det byggherren skriver at står igjen (VS-U164)', () => {
    const { s } = tilbudsforloep(TILBUDSTILFELLER[1]!);
    const u = s.u();
    const oversikt = kravetOgSvaret(u, brevene(u))!;
    expect(
      oversikt.lagene.flatMap((l) =>
        l.staarIgjen.map((p) => ({ post: p.post.post, tekst: p.tekst }))
      )
    ).toContainEqual({ post: 'P1', tekst: 'Arbeidet med taket' });
  });
});
it.each([false, true])(
  'datoen i svarskjemaet ved dokumentvarsel, rettet=%s (VS-U146 punkt 10 og 11)',
  (rettet) => {
    const { s } = dokumentvarslet(rettet);
    expect(varselsdatoene(s.u(), '34.1.2', s.krav('vederlag')).varselet?.dato).toBe(
      rettet ? '2026-10-02' : '2026-10-01'
    );
  }
);

it('ingen innsigelse fylles ikke inn i nytt svar etter retting av datoen (VS-U146 punkt 11 og 12)', () => {
  const { s, svarbrev } = rettingEtterSvar();
  const u = s.u();
  const svar = u.spor.vederlag.gjeldendeSvar!;
  const krav = u.spor.vederlag.gjeldendeKrav!;
  const valg = valgFraSvaret(
    svar,
    krav,
    varsleneSomVelgesPaaNytt(u, 'vederlag', svarbrev.event_id)
  );
  expect(valg.poster[kravposterI(krav)[0]!.betegnelse]?.omSaerskiltVarsel).toBeNull();
});

async function skjemaKontekst(s: Sak, part: Part) {
  const kjernesak = lagKjernesak({
    sakId: SAK,
    prosjektId: 'p-1',
    part,
    hent: async () => ({
      versjon: s.journal.at(-1)!.versjon,
      part,
      visning: null as never,
      journal: s.journal.map(linje),
      leveringsoppdrag: [],
      catenda_lenke: null,
      sakskode: null,
      kontraktsforkortelse: null,
      kan_foreslaa_sakskode: false,
      merking: MERKING,
    }),
  });
  await kjernesak.last();
  return kjernesak;
}
it('begge tidligere varsler kan velges i samme korte brev (VS-U146 punkt 9–12)', async () => {
  const { s, fra } = toEnhetsprisvarsler(true);
  const kjernesak = await skjemaKontekst(s, 'TE');
  render(Kravvarselbytte, {
    kjernesak,
    u: kjernesak.utledning!,
    tittel: 'Bytt varsel',
    gjelder: fra,
    valg: reaktiv({ varsel: null, forklaring: '' }),
    onbrevkontroll: () => {},
    onforkast: () => {},
  });
  expect(screen.getByText('Transport', { exact: false })).toBeDefined();
  expect(screen.getByText('Bergkvalitet', { exact: false })).toBeDefined();
  expect(
    screen
      .queryAllByRole('checkbox')
      .filter((e) => /Transport|Bergkvalitet/.test(e.parentElement?.textContent ?? ''))
  ).toHaveLength(2);
});

it('avkrysningsvalget for dokumentvarselet har rettet dato (VS-U146 punkt 10, 11 og 15)', async () => {
  const { s, a } = toEnhetsprisvarsler(false);
  s.send('TE', { type: 'retting_av_varseldato', varsel: a.varsel, til: '2026-10-03' });
  const kjernesak = await skjemaKontekst(s, 'BH');
  render(Vederlagssvar, {
    kjernesak,
    u: kjernesak.utledning!,
    valg: reaktiv({
      ...tomtSvar(),
      poster: { P1: { ...tomPost(), form: 'godtar', godtarJustering: true } },
    }),
    onbrevkontroll: () => {},
    onforkast: () => {},
  });
  await fireEvent.click(screen.getByRole('radio', { name: /Varslene kom for sent/ }));
  const transport = screen.getByRole('checkbox', { name: /Transport/ });
  expect(transport).toBeDefined();
  expect(transport.parentElement?.textContent).toMatch(/3\. okt/);
});

it('Når du sender sier at eneste kravpost venter på tilbud (OV-U115 punkt 5a og 25, #3560 svar 8 A)', () => {
  const { s } = tilbudsforloep(TILBUDSTILFELLER[3]!, false);
  godta(s);
  const u = s.u();
  const v = u.spor.vederlag;
  const brev = brevene(u).find((b) => b.id === v.gjeldendeSvar!.dokument)!;
  expect(v.enighet).not.toBeNull();
  const linjene = vederlagetIAksepten(u, v.enighet, v.krav, brev)
    .join(' ')
    .replaceAll('\u00a0', ' ');
  expect(linjene).not.toContain('0 kr');
  expect(linjene).toContain('P1 venter på tilbud');
});
it('rapporten omtaler kravposten som venter på tilbud også når den er eneste post (OV-U115 punkt 5a og 25)', () => {
  const { s } = tilbudsforloep(TILBUDSTILFELLER[3]!, false);
  godta(s);
  const v = rapportvisning(
    rapportsvaret(
      [
        {
          sakId: s.journal[0]!.sak_id,
          opprettet: '2026-10-01T08:00:00Z',
          sakskode: { kode: 'koe', loepenummer: 17 },
          journal: s.journal,
        },
      ],
      new Date('2026-10-31'),
      KJERNE
    )
  );
  const celle = v
    .celle(v.grupper[0]!.rader[0]!, 'svarVederlag', 'alle')
    .flatMap((x) => [x.tekst, ...x.linjer.map((l) => l.tekst)])
    .join(' ');
  expect(celle).toContain('P1 venter på tilbud');
});

it('oversikten gir P1 alle vilkårene og P2 sitt eget beløp (VS-U165, LV-U107)', () => {
  const { s } = flereInnsigelser();
  const u = s.u();
  const oversikt = kravetOgSvaret(u, brevene(u))!;
  const p1 = oversikt.poster.find((p) => p.post === 'P1')!;
  const p2 = oversikt.poster.find((p) => p.post === 'P2')!;
  expect(oversikt.lagene.map((l) => l.postbeloep.get(p1.kravpost.id))).toEqual([0, 40000, 100000]);
  expect(oversikt.lagene.map((l) => l.postbeloep.get(p2.kravpost.id))).toEqual([
    80000, 80000, 80000,
  ]);
});
