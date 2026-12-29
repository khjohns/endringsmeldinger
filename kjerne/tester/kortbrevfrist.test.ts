/**
 * NS 8407 punkt 33.4, VS-U163 nr. 2 og 3, VS-U146 nr. 10, 11 og 17,
 * OV-U150 nr. 1 og 3, MM-U60 nr. 1 og 2. Henvisningen i FM-28 gjelder ett fristkrav.
 */
import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { varsleneForFristkravet } from '../utledning/varslene.ts';
import { KJERNE } from '../versjon.ts';
import { FRIST_FULLT, FRISTKRAV, svar } from './brevsak.ts';
import { dokument, paaberopt, type Sak, tekst } from './omleggingsforloep.ts';

const tredje = '2026-09-03';
const fjerde = '2026-09-04';
type Valg = ReturnType<typeof dokument>;
const visTil = (...til: Valg[]) => ({ type: 'viser_til_varsel', spor: 'frist', til });
const rett = (v: Valg, til: string) => ({ type: 'retting_av_varseldato', varsel: v.varsel, til });
const kilden = (v: Valg) => ({
  id: v.varsel,
  hjemmel: '33.4',
  henvisning: { dokument: v.dokument, dato: v.dato },
});

function kilder(s: Sak) {
  const u = s.u();
  expect(u.begrensninger).toEqual([]);
  return varsleneForFristkravet(u, u.spor.frist.gjeldendeKrav!);
}

function innsigelse(s: Sak) {
  const forrige = s.u().spor.frist.gjeldendeSvar;
  const nytt = svar(
    'frist',
    s.krav('frist'),
    { ...FRIST_FULLT[0], frist_varsel_ok: false },
    { resultat: 'avslaatt', godkjent_dager: 0 }
  );
  return s.send(
    'BH',
    forrige
      ? { type: 'revisjon', erstatter: forrige.id, svar: nytt }
      : { type: 'brev', svar: [nytt] }
  );
}

function kanGodtas(s: Sak, id: string) {
  expect(s.u().spor.frist.gjeldendeSvar?.id).toBe(id);
  expect(
    s.avvist('TE', { type: 'aksept', spor: 'frist', svar: id, regelversjon: KJERNE.regler.versjon })
  ).toBeNull();
}

function medKrav(henvisning: boolean) {
  const s = paaberopt();
  const v = dokument(s, '33.4', tredje);
  const brev = s.send(
    'TE',
    henvisning ? { ...FRISTKRAV, innhold: { ...FRISTKRAV.innhold, viser_til: [v] } } : FRISTKRAV
  );
  expect(tekst(brev)).toContain('20 dager');
  expect(brev.tidsstempel.slice(0, 10)).toBe('2026-10-04');
  return { s, v, krav: s.krav('frist'), brev };
}

describe('retting av datoen på varselet i dokumentet', () => {
  it.each([true, false])('TE retter 3. til 4. september. Retting før første svar: %s', (foer) => {
    const { s, v, brev } = medKrav(true);
    const gammeltKrav = structuredClone(brev);
    expect(tekst(brev)).toContain(
      'Totalentreprenøren opplyser at krav om fristforlengelse ble varslet i totalentreprenørens brev av 3. september 2026 (punkt 33.4).'
    );
    if (foer) s.send('TE', rett(v, fjerde));
    const svarbrev = innsigelse(s);
    const gammeltSvar = structuredClone(svarbrev);
    const id = s.u().spor.frist.gjeldendeSvar!.id;
    const dag = foer ? 4 : 3;
    expect(tekst(svarbrev)).toContain(
      `Byggherren gjør gjeldende at varselet i totalentreprenørens brev av ${dag}. september 2026 kom for sent.`
    );
    s.send('TE', rett(v, foer ? tredje : fjerde));
    const dato = foer ? tredje : fjerde;
    expect(kilder(s)).toEqual([kilden({ ...v, dato })]);
    kanGodtas(s, id);
    const revisjon = innsigelse(s);
    expect(tekst(revisjon)).toContain(
      `totalentreprenørens brev av ${foer ? 3 : 4}. september 2026`
    );
    expect(s.journal.find((r) => r.event_id === brev.event_id)).toEqual(gammeltKrav);
    expect(s.journal.find((r) => r.event_id === svarbrev.event_id)).toEqual(gammeltSvar);
    expect(s.u().forstaatt).toBe(true);
  });
});

describe('et kort brev om varselet etter punkt 33.4', () => {
  it('utvider grunnlaget for neste svar, mens det sendte svaret fortsatt kan godtas', () => {
    const { s, v, krav, brev } = medKrav(false);
    const eget = {
      id: krav,
      hjemmel: '33.4',
      henvisning: { hendelse: brev.event_id, dato: '2026-10-04' },
    };
    expect(kilder(s)).toEqual([eget]);
    const svarbrev = innsigelse(s);
    expect(tekst(svarbrev)).not.toContain('3. september 2026');
    const foer = structuredClone(s.journal);
    const id = s.u().spor.frist.gjeldendeSvar!.id;
    kanGodtas(s, id);
    const kort = s.send('TE', visTil(v));
    expect(kort.data.utsagn).toMatchObject([
      { art: 'viser_til_varsel', gjelder: krav, til: [kilden(v)] },
    ]);
    expect(kort.data.dokumentasjon).toEqual(
      foer.find((r) => r.event_id === v.dokument)!.data.dokumentasjon
    );
    expect(tekst(kort)).toContain('3. september 2026');
    expect(tekst(kort)).toContain('33.4');
    expect(s.krav('frist')).toBe(krav);
    expect(kilder(s)).toHaveLength(2);
    expect(kilder(s)).toEqual(expect.arrayContaining([eget, kilden(v)]));
    kanGodtas(s, id);
    expect(s.avvist('TE', visTil(v))).toBe('SAMME_VARSEL');
    const nytt = innsigelse(s);
    expect(tekst(nytt)).toContain('3. september 2026');
    expect(tekst(nytt)).toContain('4. oktober 2026');
    expect(s.journal.slice(0, foer.length)).toEqual(foer);
  });

  it('bare TE kan vise til varselet når fristkravet står', () => {
    const s = paaberopt();
    const v = dokument(s, '33.4', tredje);
    expect(s.avvist('TE', visTil(v))).toBe('INGEN_KRAV');
    s.send('TE', FRISTKRAV);
    expect(s.avvist('BH', visTil(v))).toBe('FEIL_PART');
    expect(s.avvist('TE', visTil(v))).toBeNull();
  });

  it.each([
    ['ukjent punkt', 'UKJENT_VARSEL'],
    ['dobbelt valg', 'SAMME_VARSEL'],
    ['senere dato enn kravet', 'VARSEL_ETTER_KRAVET'],
  ])('avviser %s uten å endre journalen', (_, regel) => {
    const { s, v } = medKrav(false);
    const valg = { ...v, dato: '2026-10-04' };
    const feil =
      regel === 'UKJENT_VARSEL'
        ? visTil({ ...valg, varsel: randomUUID() })
        : regel === 'SAMME_VARSEL'
          ? visTil(valg, valg)
          : visTil({ ...valg, dato: '2026-10-05' });
    const foer = structuredClone(s.journal);
    expect(s.avvist('TE', feil)).toBe(regel);
    expect(s.journal).toEqual(foer);
    s.send('TE', visTil(valg));
    expect(kilder(s)).toContainEqual(kilden(valg));
  });
});
