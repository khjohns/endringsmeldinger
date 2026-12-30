/** #3541. Samme kilde til forholdet ved sending, gjenlesing og visning. */
import { expect, it } from 'vitest';
import { utledJournal } from '../kommandoer/skriving.ts';
import { forserbareDager } from '../spor/frist/utledning.ts';
import { rapporten } from '../utledning/rapport.ts';
import { sakslinjen } from '../utledning/visning.ts';
import { KJERNE } from '../versjon.ts';
import { FRIST_FULLT, FRISTKRAV, KLAR_OVER, PAABEROPELSE, sak, svar } from './brevsak.ts';
import { forhold, godta, paaberopt, type Sak, svikt, tekst } from './omleggingsforloep.ts';

function les(s: Sak) {
  const u = utledJournal(structuredClone(s.journal), KJERNE);
  expect(u.begrensninger).toEqual([]);
  expect(u.forstaatt).toBe(true);
  return u;
}

const innsigelse = { resultat: 'godkjent', grunnlag_varslet_i_tide: false };

it.each(['pålegg', 'endringsordre'])(
  'godkjenning uten innsigelse gir sammenfall ved %s (VS-U146 punkt 12)',
  (grunn) => {
    const s = sak();
    const innhold =
      grunn === 'pålegg'
        ? PAABEROPELSE.innhold
        : { hovedkategori: 'endring', underkategori: 'endringsordre', endringsordre: 'EO-3' };
    s.send('TE', { ...PAABEROPELSE, innhold });
    const rad = forhold(s, {
      resultat: 'godkjent',
      ...(grunn === 'pålegg' && { grunnlag_varslet_i_tide: true }),
    });
    const u = les(s);
    const [{ id }] = rad.data.svar as [{ id: string }];
    expect(u.spor.forhold.enighet).toMatchObject({
      grunnlag: { kilde: 'sammenfall', svar: id },
      holder: id,
    });
    expect(u.forholdAvklart).toBe(true);
  }
);

it.each([true, false])(
  'P2 uten svar endrer ikke grunnlaget for 20 dager etter P1. Godtatt innsigelse %s (GR-U34 nr. 14, VS-U168)',
  (godtatt) => {
    const s = paaberopt();
    const p1 = s.krav('forhold');
    forhold(s, innsigelse);
    const s1 = s.u().spor.forhold.gjeldendeSvar!.id;
    if (godtatt) godta(s, 'forhold');
    expect(s.u().preklusjonGodtatt).toBe(godtatt);
    s.send('TE', FRISTKRAV);
    const brev = s.send('BH', {
      type: 'brev',
      svar: [svar('frist', s.krav('frist'), ...FRIST_FULLT)],
    });
    expect
      .soft(tekst(brev), tekst(brev))
      .toMatch(
        godtatt ? /forholdet gir grunnlag for kravet/ : /innsigelsen.*32\.2.*ikke fører frem/
      );
    const id = s.u().spor.frist.gjeldendeSvar!.id;
    const kontroller = () => {
      const u = les(s);
      expect(u.spor.frist.gjeldendeSvar).toMatchObject({ id, paaberopelse: p1 });
      expect.soft(u.svar[id]!.forholdssvaret).toBe(godtatt ? null : s1);
      expect.soft(u.spor.frist.subsidiaer).toEqual(godtatt ? [] : ['prekludert']);
      expect.soft(forserbareDager(u).map((f) => f.dager)).toEqual(godtatt ? [] : [20]);
      const r = rapporten([{ sakId: s.journal[0]!.sak_id, lest: u.journal, u }], '2026-10-31');
      expect.soft(sakslinjen(u).frist.svar_betinget).toBe(godtatt ? 'ubesvart' : 'avvist');
      expect.soft(r.koene[0]!.frist.svar).toMatchObject({
        frister: [{ prinsipalt: { dager: godtatt ? null : 0 }, subsidiaert: { dager: 20 } }],
      });
    };
    kontroller();
    const foer = structuredClone(s.journal);
    const p2 = { ...PAABEROPELSE, utdypning: 'Pålegget står også i byggemøtereferatet.' };
    expect(s.avvisning('TE', p2)).toBeNull();
    s.send('TE', p2);
    expect(s.krav('forhold')).not.toBe(p1);
    expect(s.u().spor.forhold.gjeldendeSvar).toBeNull();
    kontroller();
    expect(s.journal.slice(0, foer.length)).toEqual(foer);
  }
);

it.each(['pålegg', 'svikt', 'andre forhold', 'endringsordre', 'svikt uten tidligere innsigelse'])(
  'brevet som gir opp innsigelsen viser til riktig svar ved %s (VS-U146 nr. 12, VS-U167, LV-U73)',
  (grunn) => {
    const s = sak();
    const innhold =
      grunn === 'pålegg'
        ? PAABEROPELSE.innhold
        : grunn === 'andre forhold'
          ? { hovedkategori: 'andre_forhold', underkategori: 'annet_forhold', ...KLAR_OVER }
          : grunn === 'endringsordre'
            ? { hovedkategori: 'endring', underkategori: 'endringsordre', endringsordre: 'EO-3' }
            : { hovedkategori: 'svikt', underkategori: 'medvirkning', ...KLAR_OVER };
    s.send('TE', { ...PAABEROPELSE, innhold });
    const tidligere = grunn !== 'svikt uten tidligere innsigelse';
    const fra = forhold(s, tidligere ? innsigelse : { resultat: 'avslaatt' });
    const foer = structuredClone(s.journal);
    const gammelt = s.u().spor.forhold.gjeldendeSvar!;
    expect(gammelt.dokument).toBe(fra.event_id);
    const revisjon = forhold(s, {
      resultat: 'godkjent',
      ...(grunn === 'pålegg' && { grunnlag_varslet_i_tide: true }),
    });
    const u = les(s);
    expect(u.forholdAvklart).toBe(true);
    const nytt = u.spor.forhold.gjeldendeSvar!;
    expect(nytt.erstatter).toBe(gammelt.id);
    const om = nytt.standpunkter.find((p) => p.art === 'rettidighet');
    if (tidligere) {
      expect(om).toMatchObject({ hjemmel: '32.2', iTide: true, gjelder: s.krav('forhold') });
      expect
        .soft(tekst(revisjon), tekst(revisjon))
        .toContain('gir opp innsigelsen i brev 2 av 3. oktober 2026');
    } else {
      expect(om).toBeUndefined();
      expect(tekst(revisjon)).not.toContain('gir opp innsigelsen');
    }
    expect(s.journal.slice(0, foer.length)).toEqual(foer);
  }
);

it.each([
  { viserTil: false, mener: 'mangler' },
  { viserTil: true, mener: 'mangler' },
  { viserTil: false, mener: 'for_sent' },
  { viserTil: true, mener: 'for_sent' },
])(
  'ny påberopelse ved svikt, viser til brev 1: $viserTil, innsigelse $mener (VS-U167, VS-U170)',
  ({ viserTil, mener }) => {
    const s = svikt();
    const p1 = s.krav('forhold');
    expect(s.u().spor.forhold.gjeldendeKrav!.varsler).toBeUndefined();
    const p2 = {
      ...PAABEROPELSE,
      innhold: {
        hovedkategori: 'svikt',
        underkategori: 'medvirkning',
        klar_over_forholdet: '2026-10-01',
      },
      varsler: viserTil ? [{ varsel: p1 }] : undefined,
      utdypning: 'Byggherren har fortsatt ikke levert tegningene.',
    };
    expect(s.avvisning('TE', p2)).toBeNull();
    s.send('TE', p2);
    const krav = s.u().spor.forhold.gjeldendeKrav!;
    expect(krav.id).not.toBe(p1);
    const rad = forhold(s, { ...innsigelse, mener_om_varselet: mener });
    expect(rad.data.svar).toMatchObject([
      {
        gjelder: krav.id,
        innsigelser: [{ mot_varslene: viserTil ? [krav.varsler![0]!.id] : 'uten_varsel' }],
      },
    ]);
    const u = les(s);
    const g = u.spor.forhold.gjeldendeSvar!;
    const om = g.standpunkter.find((p) => p.art === 'rettidighet');
    expect.soft(om, tekst(rad)).toMatchObject({
      hjemmel: '32.2',
      iTide: false,
      gjelder: viserTil ? p1 : krav.id,
      alleVarslene: viserTil ? [krav.varsler![0]!.id] : [],
    });
    if (viserTil && mener === 'for_sent') expect(tekst(rad)).toContain('varselet i brev 1');
    if (!viserTil) {
      expect.soft(tekst(rad)).not.toMatch(/varselet i brev 1/i);
      expect.soft(u.varsleneVedSvaret[g.id]!.some((v) => v.varsel === p1)).toBe(false);
    }
  }
);

it('et pålegg kan ikke endres til svikt ved en ny versjon (VS-U167)', () => {
  const s = paaberopt();
  const foer = structuredClone(s.journal);
  const p2 = {
    ...PAABEROPELSE,
    innhold: { hovedkategori: 'svikt', underkategori: 'medvirkning', ...KLAR_OVER },
    varsler: undefined,
  };
  expect(s.avvist('TE', p2)).toBe('ANNEN_HJEMMEL');
  expect(s.journal).toEqual(foer);
  expect(
    s.avvisning('TE', { ...PAABEROPELSE, utdypning: 'Pålegget gjelder også pelingen.' })
  ).toBeNull();
});

it('et valgt varsel etter 32.2 i første versjon krever et valg i neste (VS-U146 nr. 9)', () => {
  const s = sak();
  const p = {
    ...PAABEROPELSE,
    innhold: { hovedkategori: 'svikt', underkategori: 'medvirkning', ...KLAR_OVER },
  };
  s.send('TE', { ...p, varsler: ['paaberopelsen'] });
  const foer = structuredClone(s.journal);
  const p2 = { ...p, utdypning: 'Byggherren har fortsatt ikke levert tegningene.' };
  expect(s.avvist('TE', { ...p2, varsler: undefined })).toBe('VARSELVALGET_MANGLER');
  expect(s.journal).toEqual(foer);
  expect(s.avvisning('TE', { ...p2, varsler: [{ varsel: s.krav('forhold') }] })).toBeNull();
});
