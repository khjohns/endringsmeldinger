/**
 * Det særskilte kravet etter § 34.1.3 annet ledd, på begge sider.
 * Saken i minnet er `sak()` i `brevsak.ts`.
 */

import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { kravposterI } from '../spor/vederlag/format.ts';
import { kravpostvarsleneISaken, varseletForKravposten } from '../spor/vederlag/utledning.ts';
import { postlisten } from '../spor/vederlag/frysing.ts';
import { kroner } from '../frosset/tekst.ts';
import { partensTekster } from '../format/blanketten.ts';
import { lesJournal } from '../format/leser.ts';
import { handlinger } from '../kommandoer/handlinger.ts';
import { P1, medP1IkkeAkseptert } from './klient.ts';
import type { Avsnitt, Journalrad, Standpunkt } from '../typer.ts';
import { varsleneEtterHjemmelen, varseletForNyttSvar } from '../utledning/varslene.ts';
import { vederlagetISakslisten, vederlagssvaret } from '../spor/vederlag/visning.ts';
import { KJERNE } from '../versjon.ts';
import {
  type Data,
  FRISTKRAV,
  KLAR_OVER,
  KR,
  PAABEROPELSE,
  laast,
  p1I,
  sak,
  sakMedKrav,
  svar as svarUtenSaerskilt,
  tekst,
  tilbud as tilbudUtenSaerskilt,
  utenFelt,
} from './brevsak.ts';

const tilbud = (beloep?: number, rest: Data = {}): Data => {
  const { saerskilt: gammelPost, ...innhold } = rest;
  const krav = tilbudUtenSaerskilt(beloep, innhold);
  if (!gammelPost) return krav;
  return {
    ...krav,
    kravposter: [
      ...((krav.kravposter as Data[] | undefined) ?? []),
      {
        beskrivelse: 'Nedsatt produktivitet eller forstyrrelser på annet arbeid',
        saerskilt: 'produktivitet',
        varsler: [{ hjemmel: '34.1.3', kravet: true }],
        ...(gammelPost as { produktivitet: Data }).produktivitet,
      },
    ],
  };
};

const medSaerskiltSvar = (vurderinger: Data, gjelder: string): Data => {
  const post: Data = { gjelder };
  const hoved: Data = {};
  for (const [felt, verdi] of Object.entries(vurderinger)) {
    if (felt.startsWith('produktivitet_')) {
      const navn = felt.slice('produktivitet_'.length);
      post[
        navn === 'varslet_i_tide'
          ? 'saerskilt_varslet_i_tide'
          : navn === 'varsel_oppgjoersform'
            ? 'varslet_i_tide'
            : navn
      ] = verdi;
    } else hoved[felt] = verdi;
  }
  return { ...hoved, kravposter: [...((hoved.kravposter as Data[] | undefined) ?? []), post] };
};

/** Delene i brevet med vanlige mellomrom, så ordlyden kan leses i forventningene. */
const delene = (rad: Journalrad) => laast(rad).map((x) => x.replaceAll('\u00a0', ' '));
/** Brevet som én tekst med vanlige mellomrom. */
const heleBrevet = (rad: Journalrad) => delene(rad).join('\n\n');
/** Navnet på posten etter punkt 34.1.3 annet ledd i tabellene, og kravlinjen med bestemmelsen. */
const SAERSKILT = 'Nedsatt produktivitet eller forstyrrelser på annet arbeid';
const SAERSKILT_LINJE = `${SAERSKILT} Særskilt vederlagsjustering, punkt 34.1.3 annet ledd`;
/** Rutene for oppgjørsformen når byggherren aksepterer tilbudet, og når byggherren ikke gjør det. */
const FAST_SUM =
  'Oppgjør Byggherren godkjenner oppgjør som fast sum med beløpet og forbeholdene som fremgår av svaret.';
const REGNINGSARBEID_FOR_P1 =
  'Oppgjør Byggherren aksepterer ikke tilbudet (punkt 34.2.2 første ledd) og mener at P1 skal gjøres opp som regningsarbeid (punkt 34.4). Regningsarbeid';
/** Tabellen med postene i blanketten. */
const tabellen = (avsnitt: Avsnitt[]) =>
  avsnitt
    .flatMap((a) => (a.oppbygning?.art === 'blankett' ? a.oppbygning.ruter : []))
    .find((r) => r.art === 'tabell');
/** Radene i en tabell, slik de står i den låste teksten. */
const radene = (...rader: string[][]) => rader.map((r) => r.join('\t')).join('\n');

describe('det særskilte kravet etter § 34.1.3 annet ledd, TEs side (OV-U22–OV-U25, #1047)', () => {
  const sendVarsel = {
    type: 'send_varsel',
    varsler: [
      {
        hjemmel: '34.1.3',
        gjelder: 'Nedsatt produktivitet eller forstyrrelser på annet arbeid',
        utgifter: 'produktivitet',
      },
    ],
  };
  const vederlagskrav = (innhold: Data) => ({ type: 'krav', spor: 'vederlag', innhold });
  const post = { produktivitet: { oppgjoersform: 'tilbud', beloep: 40000 } };
  /** Setningen når kravet selv er varselet etter punkt 34.1.3 tredje ledd (OV-U24, VS-U14). */
  const varsler =
    'Totalentreprenøren varsler særskilt krav om justering av vederlaget for økte utgifter på grunn av nedsatt produktivitet eller forstyrrelser på annet arbeid (punkt 34.1.3 annet og tredje ledd).';

  it('brevet er varselet etter § 34.1.3 tredje ledd for kravet etter annet ledd, uten beløp og dato (OV-U5, OV-U25, LV-U29)', () => {
    const s = sakMedKrav();
    const varsel = s.send('TE', sendVarsel);
    const id = (varsel.data.utsagn as Data[])[0].id as string;
    expect(tekst(varsel).map((a) => a.gjelder)).toEqual([id, id]);
    // LV-U29 med GR-U45: forholdet står i den første delen.
    expect(delene(varsel)).toEqual([
      '1 Forholdet\n\nI brev 1 av 2. oktober 2026 påberopte totalentreprenøren irregulær endring.',
      '2 Varsel om særskilt vederlagsjustering\n\nTotalentreprenøren varsler særskilt krav om justering av vederlaget for økte utgifter på grunn av nedsatt produktivitet eller forstyrrelser på annet arbeid etter NS 8407 punkt 34.1.3 annet og tredje ledd.',
    ]);
    // VS-U146 punkt 8: varselet sier hvilke utgifter det gjelder.
    expect(varsel.data.utsagn).toEqual([
      {
        id,
        art: 'varsel',
        hjemmel: '34.1.3',
        gjelder: 'Nedsatt produktivitet eller forstyrrelser på annet arbeid',
        utgifter: 'produktivitet',
      },
    ]);
  });

  it('varsler etter punkt 34.1.2 og 34.1.3 kan gis også etter vederlagskravet (VS-U146 punkt 8–9)', () => {
    const s = sakMedKrav();
    const hoved = s.send('TE', {
      type: 'send_varsel',
      varsler: [{ hjemmel: '34.1.2' }],
    });
    const saerskilt = s.send('TE', sendVarsel);
    expect(varsleneEtterHjemmelen(s.u().spor.vederlag, '34.1.2').map((v) => v.dokument)).toContain(
      hoved.event_id
    );
    expect(varsleneEtterHjemmelen(s.u().spor.vederlag, '34.1.3').map((v) => v.dokument)).toEqual([
      saerskilt.event_id,
    ]);
    expect(handlinger(s.u(), 'TE')).toEqual(
      expect.arrayContaining(['sende_varsel:vederlag', 'sende_varsel:34.1.3'])
    );
  });

  it('har kravet gitt det særskilte varselet, kan et nytt varsel gjelde en ny grunn (VS-U146 punkt 8–9)', () => {
    const s = sakMedKrav();
    s.send('TE', vederlagskrav(tilbud(150000, { saerskilt: post })));
    const foer = kravposterI(s.u().spor.vederlag.gjeldendeKrav!)[1]!.varsler;
    const nytt = s.send('TE', {
      ...sendVarsel,
      varsler: [{ ...sendVarsel.varsler[0], gjelder: 'Forstyrrelser på armeringsarbeid' }],
    });
    expect(kravposterI(s.u().spor.vederlag.gjeldendeKrav!)[1]!.varsler).toEqual(foer);
    expect(varsleneEtterHjemmelen(s.u().spor.vederlag, '34.1.3').map((v) => v.dokument)).toEqual([
      nytt.event_id,
    ]);
    expect(handlinger(s.u(), 'TE')).toEqual(
      expect.arrayContaining(['sende_varsel:34.1.3', 'sende_varsel:34.3.3', 'sende_varsel:34.4'])
    );
  });

  it('særskilte varsler for ulike utgifter kan registreres hver for seg (VS-U146 punkt 8)', () => {
    const s = sakMedKrav();
    const foerste = s.send('TE', sendVarsel);
    const andre = s.send('TE', {
      ...sendVarsel,
      varsler: [{ ...sendVarsel.varsler[0], gjelder: 'Forstyrrelser på armeringsarbeid' }],
    });
    expect(varsleneEtterHjemmelen(s.u().spor.vederlag, '34.1.3').map((v) => v.dokument)).toEqual([
      foerste.event_id,
      andre.event_id,
    ]);
    expect(varseletForNyttSvar(s.u(), '34.1.2')).toBe(s.krav('vederlag'));
  });

  it('bygger kravposten på to varsler etter punkt 34.1.3, gjelder innsigelsen det som ble sendt først, uansett rekkefølgen i kravet (VS-U146 punkt 9 og 12)', () => {
    const s = sakMedKrav();
    for (const gjelder of ['Betongarbeid', 'Armeringsarbeid'])
      s.send('TE', { ...sendVarsel, varsler: [{ ...sendVarsel.varsler[0], gjelder }] });
    const ider = varsleneEtterHjemmelen(s.u().spor.vederlag, '34.1.3').map((v) => v.id);
    const varsler = [...ider].reverse().map((varsel) => ({ hjemmel: '34.1.3', varsel }));
    s.send(
      'TE',
      vederlagskrav(
        tilbud(150000, { saerskilt: { produktivitet: { ...post.produktivitet, varsler } } })
      )
    );
    const p2 = kravposterI(s.u().spor.vederlag.gjeldendeKrav!)[1]!;
    expect(p2.varsler!.map((v) => v.id)).toEqual([...ider].reverse());
    expect(varseletForKravposten(p2, '34.1.3')?.id).toBe(ider[0]);
  });

  it('vederlagskravet kan ha bare posten, uten hovedbeløp, men ikke ingen av dem (OV-U23)', () => {
    const s = sakMedKrav();
    expect(s.avvist('TE', vederlagskrav({}))).toBe('UGYLDIG_FORM');
    expect(
      s.avvist(
        'TE',
        vederlagskrav(
          tilbud(undefined, {
            saerskilt: { produktivitet: { oppgjoersform: 'tilbud', beloep: 0 } },
          })
        )
      )
    ).toBe('UGYLDIG_FORM');
    // Kravet har bare posten når P1 fra brev 2 er trukket (KA-U56).
    expect(s.avvist('TE', vederlagskrav(tilbud(undefined, { saerskilt: post })))).toBe(
      'KRAVPOSTENE'
    );
    const rad = s.send(
      'TE',
      vederlagskrav(tilbud(undefined, { saerskilt: post, trekker: [p1I(s)] }))
    );
    // P1 er trukket. Beløpet og oppgjørsformen står i tabellen (LV-U97 punkt 6, KA-U61). Forholdet
    // er en endring, så varselet etter § 34.1.2 nevnes ikke (VS-U3, OV-U15).
    expect(tekst(rad).map((a) => [a.punkt, a.overskrift])).toEqual([
      ['forholdet', '1 Forholdet'],
      ['P2:34.1.3', '2 Vederlagsjustering'],
      ['vederlagsjustering', undefined],
      ['P1', undefined],
    ]);
    expect(delene(rad)[1]).toBe(`2 Vederlagsjustering\n\n${varsler}`);
    expect(delene(rad)[2]).toContain(
      radene(
        ['Nr.', 'Kravpost', 'Oppgjør', 'Krevd'],
        ['', SAERSKILT_LINJE, 'Spesifisert tilbud punkt 34.2.1', '40 000 kr']
      )
    );
    expect(heleBrevet(rad)).not.toContain('34.1.2');
  });

  it('posten står etter hovedbeløpet i kravteksten, og trekket viser begge beløpene (OV-U23, KA-U22)', () => {
    const s = sakMedKrav();
    const krav = s.send('TE', vederlagskrav(tilbud(150000, { saerskilt: post })));
    // Beløpene og summen står i tabellen (LV-U97 punkt 6, V7 i brevform C).
    expect(heleBrevet(krav)).toContain(
      radene(
        ['Nr.', 'Kravpost', 'Oppgjør', 'Krevd'],
        ['P1', 'Ny fundamentering', 'Spesifisert tilbud punkt 34.2.1', '150 000 kr'],
        ['', SAERSKILT_LINJE, 'Spesifisert tilbud punkt 34.2.1', '40 000 kr'],
        ['', 'Sum krevd med fast beløp', '', '190 000 kr']
      )
    );
    expect(heleBrevet(krav)).toContain(varsler);
    const trekk = s.send('TE', { type: 'trekk', spor: 'vederlag' });
    expect(tekst(trekk)[0].laast).toContain(
      `(${KR('150 000')} i P1 og ${KR('40 000')} etter NS 8407 punkt\u00a034.1.3 annet ledd)`
    );
  });

  it('uten registrert varsel er det første kjente varselet den første kravversjonen med posten (OV-U24)', () => {
    const s = sakMedKrav();
    const uten = s.krav('vederlag');
    s.send('TE', vederlagskrav(tilbud(150000, { saerskilt: post })));
    const medPost = s.krav('vederlag');
    const p2 = kravposterI(s.u().spor.vederlag.gjeldendeKrav!).find((p) => p.saerskilt)!;
    s.send(
      'TE',
      vederlagskrav(
        tilbud(160000, {
          saerskilt: {
            produktivitet: {
              ...post.produktivitet,
              id: p2.id,
              varsler: [{ hjemmel: '34.1.3', varsel: p2.varsler![0]!.id }],
            },
          },
        })
      )
    );
    expect(medPost).not.toBe(uten);
    const nyPost = kravposterI(s.u().spor.vederlag.gjeldendeKrav!)[1]!;
    expect(varseletForKravposten(nyPost, '34.1.3')).toEqual(p2.varsler![0]);
    // Etter § 34.1.2 er det fortsatt det første vederlagskravet (OV-U5).
    expect(varseletForNyttSvar(s.u(), '34.1.2')).toBe(uten);
  });

  it('uten krav med posten og uten varsel finnes det ikke noe varsel etter § 34.1.3 (OV-U24)', () => {
    expect(kravpostvarsleneISaken(sakMedKrav().u()).filter((v) => v.hjemmel === '34.1.3')).toEqual(
      []
    );
  });

  describe('posten med oppgjørsform som en kravpost (OV-U106, OV-U107, #1294)', () => {
    const regningsarbeid = {
      produktivitet: { oppgjoersform: 'regningsarbeid', kostnadsoverslag: 60000 },
    };

    it('uten fast sum sier kravbrevet oppgjørsformen i stedet for beløpet, i en rad etter kravposten', () => {
      const s = sakMedKrav();
      const krav = s.send('TE', vederlagskrav(tilbud(150000, { saerskilt: regningsarbeid })));
      // OV-U106: oppgjørsformen i stedet for beløpet. Overslaget står med sitt eget navn, som for en
      // kravpost (OV-U115 punkt 19). KA-U61, KA-U65: P1 er et tilbud, og posten er det ikke.
      expect(heleBrevet(krav)).toContain(
        `${radene(
          ['P1', 'Ny fundamentering', 'Spesifisert tilbud punkt 34.2.1', '150 000 kr'],
          ['', SAERSKILT_LINJE, 'Regningsarbeid punkt 34.4', 'Etter regning']
        )}\n\nKostnadsoverslag 60 000 kr`
      );
      expect(heleBrevet(krav), 'ett fast beløp, og ingen sum').not.toContain('Sum krevd');
    });

    it('etter enhetsprisene uten kravposter står posten alene i tabellen', () => {
      const s = sakMedKrav();
      const krav = s.send(
        'TE',
        vederlagskrav(
          tilbud(undefined, {
            saerskilt: { produktivitet: { oppgjoersform: 'enhetspriser' } },
            trekker: [p1I(s)],
          })
        )
      );
      expect(heleBrevet(krav)).toContain(
        radene(
          ['Nr.', 'Kravpost', 'Oppgjør', 'Krevd'],
          ['', SAERSKILT_LINJE, 'Enhetspriser punkt 34.3.1', 'Etter enhetspriser']
        )
      );
    });

    it('justerte enhetspriser og varslene kan angis for en særskilt kravpost (OV-U152, VS-U146 punkt 9)', () => {
      const s = sakMedKrav();
      const enhetspriser = (felt: Data) =>
        vederlagskrav(
          tilbud(150000, {
            saerskilt: { produktivitet: { oppgjoersform: 'enhetspriser', ...felt } },
          })
        );
      const justert = {
        justert: true,
        enhetspris: '100 kr per enhet',
        varsler: [
          { hjemmel: '34.1.3', kravet: true },
          { hjemmel: '34.3.3', kravet: true },
        ],
      };
      const t = sakMedKrav();
      t.send('TE', enhetspriser(justert));
      expect(kravposterI(t.u().spor.vederlag.gjeldendeKrav!)[1]).toMatchObject({
        saerskilt: 'produktivitet',
        oppgjoersform: 'enhetspriser',
        justert: true,
        varsler: [{ hjemmel: '34.1.3' }, { hjemmel: '34.3.3' }],
      });
      expect(
        s.avvist(
          'TE',
          vederlagskrav(
            tilbud(150000, { saerskilt: { produktivitet: { oppgjoersform: 'tilbud' } } })
          )
        ),
        'et tilbud har et beløp'
      ).toBe('UGYLDIG_FORM');
      expect(
        s.avvist(
          'TE',
          vederlagskrav(tilbud(150000, { saerskilt: { produktivitet: { beloep: 40000 } } }))
        ),
        'oppgjørsformen er påkrevd'
      ).toBe('UGYLDIG_FORM');
      expect(s.avvist('TE', enhetspriser({ anslag: 50000 })), 'kontrollsak').toBeNull();
    });
  });
});

/**
 * Byggherrens svar på det særskilte kravet etter § 34.1.3 annet ledd (#1047 B2b). Kravet i
 * brev 5 er 150 000 kr for justeringen ellers og 40 000 kr for posten. Forventningene er
 * vedtakene som står ved hvert tilfelle.
 */
describe('det særskilte kravet etter § 34.1.3 annet ledd, byggherrens side (OV-U26–OV-U33, VS-U5, #1047)', () => {
  const post = { produktivitet: { oppgjoersform: 'tilbud', beloep: 40000 } };
  /**
   * Standpunktet til varselet etter punkt 34.1.3 med følgen (LV-U98 punkt 2), med «uansett» når en
   * innsigelse foran rammer hele kravet.
   */
  const saerskiltForSent = ({ uansett = false } = {}) =>
    `Særskilt varsel punkt 34.1.3 tredje ledd Byggherren gjør gjeldende at det særskilte varselet kom for sent og at totalentreprenøren derfor${uansett ? ' uansett' : ''} har tapt retten til å påberope seg de påløpte utgiftene som grunnlag for kravet.`;
  /** LV-U107: innsigelsen standpunktene til posten forutsetter at ikke fører frem. */
  const hvisITide =
    'Svaret nedenfor for den særskilte vederlagsjusteringen gjelder bare dersom varselet etter punkt 34.1.3 kom i tide.';
  const p1Krevd = 'P1\tNy fundamentering\tSpesifisert tilbud\tKrevd 150 000 kr';
  const postenKrevd = `${SAERSKILT_LINJE}\tSpesifisert tilbud\tKrevd 40 000 kr`;
  /** GR-U45: forbeholdet om det ubesvarte forholdet står først. Partens forbehold står sist. */
  const foerst =
    '1 Forholdet\n\nByggherrens svar nedenfor gjelder bare dersom forholdet gir grunnlag for kravet.';
  const forbeholdet = (n: number) => `${n} Forbehold\n\nByggherrens forbehold`;
  /** Saken med vederlagskravet med posten i brev 5. `svikt` gir varslingsplikt etter § 34.1.2. */
  const sakMedPost = (innhold: Data = tilbud(150000, { saerskilt: post }), svikt = false) => {
    const s = sak();
    s.send(
      'TE',
      svikt
        ? {
            type: 'krav',
            spor: 'forhold',
            innhold: { hovedkategori: 'svikt', underkategori: 'grunnforhold', ...KLAR_OVER },
          }
        : PAABEROPELSE
    );
    s.send('TE', { type: 'krav', spor: 'vederlag', innhold: tilbud(125000) });
    s.send('TE', FRISTKRAV);
    // Et krav uten kravposter trekker P1 fra brev 2 (KA-U56).
    s.send('TE', {
      type: 'krav',
      spor: 'vederlag',
      innhold: (innhold.kravposter as Data[] | undefined)?.some((p) => !p.saerskilt)
        ? innhold
        : { ...innhold, trekker: [p1I(s)] },
    });
    return s;
  };
  /** Justeringen ellers delvis 100 000 kr, posten delvis 30 000 kr. */
  const postene = {
    ...P1({ vurdering: 'delvis', godkjent_beloep: 100000, aksepterer: true }),
    produktivitet_aksepterer: true,
    produktivitet_vurdering: 'delvis',
    produktivitet_godkjent_beloep: 30000,
  };
  const begrenset = { produktivitet_varslet_i_tide: false, produktivitet_begrenset_beloep: 10000 };
  const vederlagssvar = (
    s: ReturnType<typeof sak>,
    vurderinger: Data,
    resultat?: Data,
    utdypning?: string | null
  ) =>
    svarUtenSaerskilt(
      'vederlag',
      s.krav('vederlag'),
      medSaerskiltSvar(
        vurderinger,
        kravposterI(s.u().spor.vederlag.gjeldendeKrav!).find(
          (p) => p.saerskilt === 'produktivitet'
        )!.id
      ),
      resultat,
      utdypning
    );
  const brevet = (s: ReturnType<typeof sak>, vurderinger: Data, resultat: Data) =>
    s.send('BH', { type: 'brev', svar: [vederlagssvar(s, vurderinger, resultat)] });
  const lagret = (rad: Journalrad) => (rad.data.svar as Data[])[0];
  const virkningene = (s: ReturnType<typeof sak>) =>
    s
      .u()
      .spor.vederlag.gjeldendeSvar!.beslutningsgrunnlag.virkninger.map((v) => [v.art, v.virkning]);

  it('svaret på forholdet ved svikt i et tidligere brev står med ordene det hadde: byggherren har ikke risikoen (LV-U41, MM-U50)', () => {
    const s = sakMedPost(tilbud(150000, { saerskilt: post }), true);
    s.send('BH', {
      type: 'brev',
      svar: [svarUtenSaerskilt('forhold', s.krav('forhold'), { resultat: 'avslaatt' })],
    });
    const rad = s.send('BH', {
      type: 'brev',
      svar: [
        vederlagssvar(
          s,
          { ...postene, hovedkrav_varslet_i_tide: true, produktivitet_varslet_i_tide: true },
          { resultat: 'delvis_godkjent', godkjent_beloep: 130000 }
        ),
      ],
    });
    expect(delene(rad)[0]).toBe(
      '1 Forholdet\n\nByggherrens svar Byggherren avslår kravet om vederlagsjustering. I brev 5 av 6. oktober 2026 bestred byggherren å ha risikoen for forholdet. Byggherren mener derfor at det ikke er grunnlag for kravet.'
    );
    expect(delene(rad)[1]).toContain(
      'Del 2 gjelder bare dersom byggherren har risikoen for forholdet (del 1).'
    );
  });

  it('tabellen regner lagene i sporet: med forholdet avslått i samme brev og ett lag i vederlaget har tabellen én kolonne for det godkjente beløpet, med forutsetningen i overskriften (LV-U97 punkt 1 og 2, LV-U107)', () => {
    const s = sakMedPost();
    const avslag = svarUtenSaerskilt('forhold', s.krav('forhold'), {
      resultat: 'avslaatt',
      grunnlag_varslet_i_tide: true,
    });
    const rad = s.send('BH', {
      type: 'brev',
      svar: [
        avslag,
        vederlagssvar(
          s,
          { ...postene, produktivitet_varslet_i_tide: true },
          { resultat: 'delvis_godkjent', godkjent_beloep: 130000 }
        ),
      ],
    });
    expect(
      s.u().spor.vederlag.gjeldendeSvar!.utregning.godkjent_beloep,
      'kontrollsak: ett lag i utregningen'
    ).toBe(130000);
    expect(heleBrevet(rad)).toContain(
      radene(
        ['Nr.', 'Kravpost', 'Krevd', 'Hvis pålegget innebærer en endring'],
        ['P1', 'Ny fundamentering', '150 000 kr', '100 000 kr'],
        ['', SAERSKILT, '40 000 kr', '30 000 kr'],
        ['', 'Sum med fast beløp', '190 000 kr', '130 000 kr']
      )
    );
  });

  it('beløpet for hver post og beløpet etter begrensningen står på standpunktene, og utregningen har totalene og beløpet for hver post i hvert lag (OV-U26, OV-U31, KA-U57 (e))', () => {
    const s = sakMedPost();
    const rad = brevet(
      s,
      { ...postene, ...begrenset },
      { resultat: 'delvis_godkjent', godkjent_beloep: 110000 }
    );
    const sv = lagret(rad);
    // KA-U57 (c) og (d): oppgjørsformen og beløpet gjelder kravposten.
    const [p1, p2] = kravposterI(s.u().spor.vederlag.gjeldendeKrav!);
    const kravpost = p1!.id;
    expect((sv.standpunkter as Data[]).map((p) => utenFelt(p, 'id'))).toEqual([
      { art: 'oppgjoersform', gjelder: kravpost, kravets_form: 'tilbud', godkjenner: 'tilbud' },
      { art: 'beloep', beloep: 100000, gjelder: kravpost },
      {
        art: 'rettidighet',
        gjelder: p2!.id,
        hjemmel: '34.1.3',
        i_tide: false,
        begrenset_beloep: 10000,
      },
      // OV-U106: standpunktet til oppgjørsformen for den særskilte posten, som for en kravpost.
      { art: 'oppgjoersform', gjelder: p2!.id, kravets_form: 'tilbud', godkjenner: 'tilbud' },
      { art: 'beloep', beloep: 30000, gjelder: p2!.id },
    ]);
    // VS-U5: begrensningen avviser ikke hele kravet; prinsipalt er justeringen ellers og
    // beløpet etter begrensningen, subsidiært begge postene. Arbeidsvalg 1.1 og 1.3 i
    // spørsmålsfila 09.11 for #1663: kravposten har samme beløp i begge lag.
    expect(s.u().spor.vederlag.gjeldendeSvar!.utregning).toEqual({
      resultat: 'delvis_godkjent',
      godkjent_beloep: 110000,
      subsidiaert_resultat: 'delvis_godkjent',
      subsidiaert_godkjent_beloep: 130000,
      poster: [
        {
          gjelder: kravpost,
          lag: [{ lag: 1, beloep: 100000 }],
        },
        {
          gjelder: p2!.id,
          lag: [
            { lag: 1, beloep: 10000 },
            { lag: 2, beloep: 30000 },
          ],
        },
      ],
    });
  });

  it('bare § 34.1.3 påberopt: justeringen ellers er upåvirket, begrensningen prinsipal og posten subsidiær (OV-U28, OV-U33)', () => {
    const s = sakMedPost();
    const rad = brevet(
      s,
      { ...postene, ...begrenset },
      { resultat: 'delvis_godkjent', godkjent_beloep: 110000 }
    );
    expect(virkningene(s)).toEqual([
      ['oppgjoersform', 'upaavirket'],
      ['beloep', 'upaavirket'],
      ['rettidighet', 1],
      ['oppgjoersform', 2],
      ['beloep', 2],
    ]);
    expect(lesJournal([rad], KJERNE.leserformat)[0]?.art).toBe('dokument');
    expect(tabellen(tekst(rad))?.rader.map((r) => r.noekkel)).toEqual(['P1', 'P2']);
    // OV-U28: hver post for seg. LV-U107: P1 er upåvirket og står uten forutsetning, og standpunktene
    // til den særskilte posten sier hvilken innsigelse de forutsetter ikke fører frem. LV-U108: brevet
    // har begge beløpene byggherren har oppgitt, og tabellen har beløpet etter begrensningen.
    expect(delene(rad)).toEqual([
      foerst,
      [
        '2 Vederlagsjustering',
        radene(
          ['Nr.', 'Kravpost', 'Krevd', 'Godkjent'],
          ['P1', 'Ny fundamentering', '150 000 kr', '100 000 kr'],
          ['', SAERSKILT, '40 000 kr', '10 000 kr*'],
          ['', 'Sum med fast beløp', '190 000 kr', '110 000 kr']
        ),
        '* 30 000 kr hvis varselet etter punkt 34.1.3 kom i tide. Se den særskilte vederlagsjusteringen nedenfor.',
        p1Krevd,
        FAST_SUM,
        'Godkjent beløp 100 000 kr',
        postenKrevd,
        `${saerskiltForSent()} Byggherren godkjenner etter dette: 10 000 kr`,
        hvisITide,
        FAST_SUM,
        'Godkjent beløp hvis varselet etter punkt 34.1.3 kom i tide 30 000 kr',
      ].join('\n\n'),
      forbeholdet(3),
    ]);
    // MM-U57 og OV-U73: les oppbygningen skrivingen fryser sammen med teksten. Svaret 16.11 i #1997:
    // hver rad i tabellen har nøkkelen til posten, i rekkefølgen i kravet.
    // AK 4 i #1199: en upåvirket post er ingen grunn og får ingen etikett i linjen.
    expect(s.u().spor.vederlag.gjeldendeSvar!.beslutningsgrunnlag.linje).toBe(
      `Byggherrens standpunkt: godkjent med ${kroner(100000)} for justeringen ellers, prinsipalt begrenset etter punkt\u00a034.1.3 til ${kroner(10000)}, subsidiært godkjent med ${kroner(30000)} for særskilt justering (punkt\u00a034.1.3 annet ledd).`
    );
  });

  it.each([
    ['forbeholdet om forholdet', 'forholdet', 'Forholdet'],
    ['tabellen over beløpene', 'vederlagsjustering', 'Vederlagsjustering'],
  ])(
    'en utdypning for %s i svaret avvises, fordi skjemaet ikke har noe felt for den (LV-U71, #2153)',
    (_n, punkt, overskrift) => {
      const s = sakMedPost();
      const svaret = (utdypninger: Record<string, string>) => ({
        type: 'brev',
        svar: [
          {
            ...vederlagssvar(
              s,
              { ...postene, ...begrenset },
              { resultat: 'delvis_godkjent', godkjent_beloep: 110000 }
            ),
            utdypninger,
          },
        ],
      });
      expect(s.avvisning('BH', svaret({ [punkt]: 'Byggherrens tekst.' }))).toEqual({
        regel: 'UGYLDIG_FORM',
        melding: `Punktet «${overskrift}» i brevet har ingen begrunnelse.`,
      });
      // Kontrollsak: punktet står i brevet, og en utdypning for kravposten står under den.
      const rad = s.send('BH', svaret({ P1: 'Byggherrens tekst.' }));
      const avsnittene = rad.data.brevtekst as Avsnitt[];
      expect(avsnittene.map((a) => a.punkt)).toContain(punkt);
      expect(avsnittene.flatMap(partensTekster)).toContainEqual({
        noekkel: 'P1',
        tekst: 'Byggherrens tekst.',
      });
      expect(avsnittene.flatMap(partensTekster).map((x) => x.noekkel)).not.toContain(punkt);
    }
  );

  it('nøkler til postene som ikke svarer til radene i tabellen, eller står utenfor rutene, gjør saken ikke forstått (MM-U2, svaret 16.11 i #1997)', () => {
    const s = sakMedPost();
    const rad = brevet(
      s,
      { ...postene, ...begrenset },
      { resultat: 'delvis_godkjent', godkjent_beloep: 110000 }
    );
    const original = structuredClone(rad.data.brevtekst as Avsnitt[]);
    const proev = (endre: (a: Avsnitt[]) => void) => {
      rad.data.brevtekst = structuredClone(original);
      endre(rad.data.brevtekst as Avsnitt[]);
      return s.u().forstaatt;
    };
    const raden = (a: Avsnitt[]) => tabellen(a)!.rader[1]! as { noekkel?: string };
    expect(
      proev(() => {}),
      'kontrollsak'
    ).toBe(true);
    expect(proev((a) => (raden(a).noekkel = 'P1'))).toBe(false);
    expect(proev((a) => delete raden(a).noekkel)).toBe(false);
    expect(proev((a) => (a.find((x) => x.punkt === 'forbehold')!.poster = ['P1']))).toBe(false);
  });

  it('en aksept av svaret gir prinsipalt beløp etter begrensningen, ikke 0 (VS-U5, valg e)', () => {
    const s = sakMedPost();
    brevet(
      s,
      { ...postene, ...begrenset },
      { resultat: 'delvis_godkjent', godkjent_beloep: 110000 }
    );
    s.send('TE', {
      type: 'aksept',
      spor: 'vederlag',
      svar: s.u().spor.vederlag.gjeldendeSvar!.id,
      regelversjon: KJERNE.regler.versjon,
    });
    expect(s.u().spor.vederlag.enighet?.grunnlag.utfall).toEqual({ beloep: 110000 });
  });

  it('en aksept av svaret med § 34.1.2 og § 34.1.3 påberopt gir 0, ikke beløpet etter begrensningen (VS-U3, OV-U27)', () => {
    const s = sakMedPost(undefined, true);
    brevet(
      s,
      { ...postene, ...begrenset, hovedkrav_varslet_i_tide: false },
      { resultat: 'avslaatt', godkjent_beloep: 0 }
    );
    s.send('TE', {
      type: 'aksept',
      spor: 'vederlag',
      svar: s.u().spor.vederlag.gjeldendeSvar!.id,
      regelversjon: KJERNE.regler.versjon,
    });
    expect(s.u().spor.vederlag.enighet?.grunnlag.utfall).toEqual({ beloep: 0 });
  });

  // KA-U72: uten aksept av tilbudet tar svaret ikke stilling til beløpet for kravposten, så
  // tilbudet gir ikke et eget lag. Det rammer kravposten i det første laget, sammen med
  // begrensningen (arbeidsvalget 10.11 i #1760). Begrensningen rammer bare den særskilte posten
  // (arbeidsvalg 1.3 i spørsmålsfila 09.11 for #1663).
  it('tilbudet ikke akseptert og § 34.1.3 påberopt: tilbudet og begrensningen står prinsipalt og den særskilte posten subsidiært, og beløpet for kravposten står ikke (KA-U72, OV-U32, OV-U33, #1760)', () => {
    const s = sakMedPost();
    const rad = brevet(s, medP1IkkeAkseptert({ ...postene, ...begrenset }, 'regningsarbeid'), {
      resultat: 'delvis_godkjent',
      godkjent_beloep: 10000,
    });
    expect(virkningene(s)).toEqual([
      ['oppgjoersform', 1],
      ['beloep', 1],
      ['rettidighet', 1],
      ['oppgjoersform', 2],
      ['beloep', 2],
    ]);
    // OV-U117: standpunktene til den særskilte posten forutsetter bare innsigelsen som rammer den,
    // ikke noe om tilbudet for P1 (LV-U107). OV-U137, OV-U138: P1 har det krevde beløpet og
    // oppgjørsformen byggherren mener, og regnes ikke med i det godkjente (LV-U97 punkt 4).
    expect(delene(rad)).toEqual([
      foerst,
      [
        '2 Vederlagsjustering',
        radene(
          ['Nr.', 'Kravpost', 'Krevd', 'Godkjent'],
          ['P1', 'Ny fundamentering', '150 000 kr', 'Regningsarbeid'],
          ['', SAERSKILT, '40 000 kr', '10 000 kr*'],
          ['', 'Sum med fast beløp', '190 000 kr', '10 000 kr']
        ),
        '* 30 000 kr hvis varselet etter punkt 34.1.3 kom i tide. Se den særskilte vederlagsjusteringen nedenfor.',
        p1Krevd,
        REGNINGSARBEID_FOR_P1,
        postenKrevd,
        `${saerskiltForSent()} Byggherren godkjenner etter dette: 10 000 kr`,
        hvisITide,
        FAST_SUM,
        'Godkjent beløp hvis varselet etter punkt 34.1.3 kom i tide 30 000 kr',
      ].join('\n\n'),
      forbeholdet(3),
    ]);
    expect(laast(rad).join(' ')).not.toContain('justeringen ellers');
    expect(s.u().spor.vederlag.gjeldendeSvar!.beslutningsgrunnlag.linje).toBe(
      `Byggherrens standpunkt: prinsipalt tilbudet ikke akseptert (punkt\u00a034.2.2), begrenset etter punkt\u00a034.1.3 til ${kroner(10000)}, subsidiært godkjent med ${kroner(30000)} for særskilt justering (punkt\u00a034.1.3 annet ledd).`
    );
  });

  it('et lag uten preklusjon har 0 kr, men tilbudet er ikke akseptert: en lagret rad med § 34.1.3 påberopt er ikke forstått (KA-U72, MM-U2)', () => {
    /** Saken med svaret fra appen og en revisjon som er en kopi av det, med `endre` brukt på P1. */
    const medKopi = (endre: (lag: Data[]) => void) => {
      const s = sakMedPost();
      const rad = brevet(s, medP1IkkeAkseptert({ ...postene, ...begrenset }, 'regningsarbeid'), {
        resultat: 'delvis_godkjent',
        godkjent_beloep: 10000,
      });
      const svar = structuredClone(lagret(rad));
      const p1 = kravposterI(s.u().spor.vederlag.gjeldendeKrav!)[0]!.id;
      const lag = (svar.standpunkter as Data[]).filter(
        (p) => p.art === 'beloep' && p.gjelder === p1
      );
      expect(lag).toEqual([{ id: expect.any(String), art: 'beloep', gjelder: p1 }]);
      svar.id = randomUUID();
      svar.erstatter = lagret(rad).id;
      for (const p of svar.standpunkter as Data[]) p.id = randomUUID();
      endre(lag);
      s.rad('BH', { svar: [svar] });
      return s.u();
    };
    expect(medKopi(() => {}).forstaatt, 'kontrollsak: en uendret kopi').toBe(true);
    expect(() => medKopi((lag) => (lag[0].beloep = 0))).toThrow(
      'standpunktet til beløpet har et beløp, men byggherren aksepterer ikke tilbudet for posten (KA-U72)'
    );
  });

  // KA-U72: tilbudet som ikke er akseptert, gir ikke et lag, så svaret har ett lag, og leseren
  // forstår brevet kjernen skriver.
  it('tilbudet ikke akseptert og posten etter § 34.1.3 annet ledd i tide: svaret har ett lag, den særskilte posten er upåvirket, og brevet leses (KA-U72, OV-U33, #1760)', () => {
    const s = sakMedPost();
    const rad = brevet(
      s,
      medP1IkkeAkseptert({ ...postene, produktivitet_varslet_i_tide: true }, 'regningsarbeid'),
      { resultat: 'delvis_godkjent', godkjent_beloep: 30000 }
    );
    // Tilbudet rammer bare P1 (arbeidsvalget 10.11 i #1760, OV-U33).
    expect(virkningene(s)).toEqual([
      ['oppgjoersform', 1],
      ['beloep', 1],
      ['rettidighet', 'uten_virkning'],
      ['oppgjoersform', 'upaavirket'],
      ['beloep', 'upaavirket'],
    ]);
    expect(s.u().spor.vederlag.gjeldendeSvar!.beslutningsgrunnlag.linje).toBe(
      `Byggherrens standpunkt: tilbudet ikke akseptert (punkt\u00a034.2.2), godkjent med ${kroner(30000)} for særskilt justering (punkt\u00a034.1.3 annet ledd).`
    );
    // LV-U107: ingen innsigelse rammer den særskilte posten, så den står uten forutsetning. OV-U137:
    // «Krevd» og summen gjengir kravet for P1, som ikke regnes med i det godkjente (LV-U97 punkt 4).
    expect(delene(rad)).toEqual([
      foerst,
      [
        '2 Vederlagsjustering',
        radene(
          ['Nr.', 'Kravpost', 'Krevd', 'Godkjent'],
          ['P1', 'Ny fundamentering', '150 000 kr', 'Regningsarbeid'],
          ['', SAERSKILT, '40 000 kr', '30 000 kr'],
          ['', 'Sum med fast beløp', '190 000 kr', '30 000 kr']
        ),
        p1Krevd,
        REGNINGSARBEID_FOR_P1,
        postenKrevd,
        FAST_SUM,
        'Godkjent beløp 30 000 kr',
      ].join('\n\n'),
      forbeholdet(3),
    ]);
  });

  it('begge påberopt: § 34.1.2 prinsipalt, justeringen ellers og begrensningen subsidiært, posten videre subsidiært (OV-U27, OV-U28)', () => {
    const s = sakMedPost(undefined, true);
    const rad = brevet(
      s,
      { ...postene, ...begrenset, hovedkrav_varslet_i_tide: false },
      { resultat: 'avslaatt', godkjent_beloep: 0 }
    );
    // OV-U31: mellomlaget står bare i radene, ikke som total.
    const [p1, p2] = kravposterI(s.u().spor.vederlag.gjeldendeKrav!);
    const kravpost = p1!.id;
    expect(s.u().spor.vederlag.gjeldendeSvar!.utregning).toEqual({
      resultat: 'avslaatt',
      godkjent_beloep: 0,
      subsidiaert_resultat: 'delvis_godkjent',
      subsidiaert_godkjent_beloep: 130000,
      poster: [
        {
          gjelder: kravpost,
          lag: [
            { lag: 1, beloep: 0 },
            { lag: 2, beloep: 100000 },
          ],
        },
        {
          gjelder: p2!.id,
          lag: [
            { lag: 1, beloep: 0 },
            { lag: 2, beloep: 10000 },
            { lag: 3, beloep: 30000 },
          ],
        },
      ],
    });
    expect(virkningene(s)).toEqual([
      ['rettidighet', 1],
      ['oppgjoersform', 2],
      ['beloep', 2],
      ['rettidighet', 2],
      ['oppgjoersform', 3],
      ['beloep', 3],
    ]);
    // LV-U108: innsigelsen etter punkt 34.1.2 har følgen og ikke noe beløp. LV-U107: de andre
    // standpunktene sier hvilke innsigelser de forutsetter ikke fører frem, og den særskilte posten
    // forutsetter begge. «Uansett» står når begge innsigelsene rammer posten.
    expect(delene(rad)).toEqual([
      foerst,
      '2 Innsigelser mot hele kravet\n\nVarselet punkt 34.1.2 annet ledd Byggherren gjør gjeldende at varselet i brev 2 av 3. oktober 2026 kom for sent og at kravet på vederlagsjustering derfor er tapt.',
      [
        '3 Vederlagsjustering',
        'Del 3 og 4 gjelder bare dersom innsigelsen om for sent varsel etter punkt 34.1.2 annet ledd (del 2) ikke fører frem.',
        radene(
          ['Nr.', 'Kravpost', 'Krevd', 'Hvis varselet etter punkt 34.1.2 kom i tide'],
          ['P1', 'Ny fundamentering', '150 000 kr', '100 000 kr'],
          ['', SAERSKILT, '40 000 kr', '10 000 kr*'],
          ['', 'Sum med fast beløp', '190 000 kr', '110 000 kr']
        ),
        '* 30 000 kr hvis også varselet etter punkt 34.1.3 kom i tide. Se den særskilte vederlagsjusteringen i del 4.',
      ].join('\n\n'),
      [
        '4 De enkelte kravpostene',
        p1Krevd,
        FAST_SUM,
        'Godkjent beløp hvis varselet etter punkt 34.1.2 kom i tide 100 000 kr',
        postenKrevd,
        `${saerskiltForSent({ uansett: true })} Byggherren godkjenner etter dette: 10 000 kr`,
        hvisITide,
        FAST_SUM,
        'Godkjent beløp hvis varselet etter punkt 34.1.2 kom i tide og varselet etter punkt 34.1.3 kom i tide 30 000 kr',
      ].join('\n\n'),
      forbeholdet(5),
    ]);
    // OV-U32: standpunktene i samme lag står under én etikett, også i linjen.
    expect(s.u().spor.vederlag.gjeldendeSvar!.beslutningsgrunnlag.linje).toBe(
      `Byggherrens standpunkt: prinsipalt varselet etter punkt\u00a034.1.2 kom for sent, subsidiært godkjent med ${kroner(100000)} for justeringen ellers, begrenset etter punkt\u00a034.1.3 til ${kroner(10000)}, videre subsidiært godkjent med ${kroner(30000)} for særskilt justering (punkt\u00a034.1.3 annet ledd).`
    );
  });

  it('uten påberopelse har svaret ett lag, og linjen har ingen etikett for postene (OV-U33)', () => {
    const s = sakMedPost();
    brevet(
      s,
      { ...postene, produktivitet_varslet_i_tide: true },
      { resultat: 'delvis_godkjent', godkjent_beloep: 130000 }
    );
    expect(s.u().spor.vederlag.gjeldendeSvar!.beslutningsgrunnlag.linje).toBe(
      `Byggherrens standpunkt: godkjent med ${kroner(100000)} for justeringen ellers, godkjent med ${kroner(30000)} for særskilt justering (punkt\u00a034.1.3 annet ledd).`
    );
  });

  it('med avslått forhold er justeringen ellers i sporets første lag og ikke upåvirket (OV-U33)', () => {
    const s = sakMedPost();
    s.send('BH', {
      type: 'brev',
      svar: [
        svarUtenSaerskilt('forhold', s.krav('forhold'), {
          grunnlag_varslet_i_tide: true,
          resultat: 'avslaatt',
        }),
        vederlagssvar(
          s,
          { ...postene, ...begrenset },
          {
            resultat: 'delvis_godkjent',
            godkjent_beloep: 110000,
          }
        ),
      ],
    });
    expect(virkningene(s)).toEqual([
      ['oppgjoersform', 1],
      ['beloep', 1],
      ['rettidighet', 1],
      ['oppgjoersform', 2],
      ['beloep', 2],
    ]);
    // OV-U32, OV-U33: lagene flyttes ett ned, og laget med justeringen og begrensningen har én etikett.
    expect(s.u().spor.vederlag.gjeldendeSvar!.beslutningsgrunnlag.linje).toBe(
      `Byggherrens standpunkt: subsidiært godkjent med ${kroner(100000)} for justeringen ellers, begrenset etter punkt\u00a034.1.3 til ${kroner(10000)}, videre subsidiært godkjent med ${kroner(30000)} for særskilt justering (punkt\u00a034.1.3 annet ledd).`
    );
  });

  it('et krav med bare posten besvares uten justeringen ellers, og en vurdering av den avvises (OV-U23)', () => {
    const s = sakMedPost(tilbud(undefined, { saerskilt: post }));
    const uten = {
      produktivitet_aksepterer: true,
      produktivitet_vurdering: 'godkjent',
      produktivitet_varslet_i_tide: true,
    };
    // KA-U59: svaret gjelder kravpostene i kravet, og P1 er trukket.
    for (const kravpost of [P1({ vurdering: 'godkjent' }), P1({ aksepterer: true })])
      expect(
        s.avvisning('BH', {
          type: 'brev',
          svar: [
            vederlagssvar(
              s,
              { ...uten, ...kravpost },
              {
                resultat: 'godkjent',
                godkjent_beloep: 40000,
              }
            ),
          ],
        })
      ).toMatchObject({
        regel: 'UGYLDIG_VURDERING',
        melding: expect.stringContaining('kravet har ikke kravposten «P1»'),
      });
    const rad = brevet(s, uten, { resultat: 'godkjent', godkjent_beloep: 40000 });
    // VS-U108: varselet etter punkt 34.1.3 i tide står ikke i punktet for den særskilte justeringen.
    // LV-U108, BL-5: med én post står det krevde og det godkjente beløpet i ruten for posten.
    expect(delene(rad)[1]).toBe(
      ['2 Vederlagsjustering', postenKrevd, FAST_SUM, 'Godkjent beløp 40 000 kr'].join('\n\n')
    );
  });

  it.each([
    [
      'beløpet etter begrensningen mangler',
      { produktivitet_varslet_i_tide: false },
      'P2.begrenset_beloep: mangler (punkt 34.1.3)',
    ],
    [
      'beløpet etter begrensningen er høyere enn det byggherren godkjenner for posten',
      { produktivitet_varslet_i_tide: false, produktivitet_begrenset_beloep: 30001 },
      'P2.begrenset_beloep: er høyere enn det byggherren godkjenner for posten',
    ],
    [
      'beløpet etter begrensningen står uten påberopt begrensning',
      { produktivitet_varslet_i_tide: true, produktivitet_begrenset_beloep: 10000 },
      'P2.begrenset_beloep: gjelder bare en påberopt begrensning (punkt 34.1.3)',
    ],
    [
      'rettidigheten etter § 34.1.3 mangler',
      {},
      'P2.saerskilt_varslet_i_tide: mangler (punkt 34.1.3)',
    ],
  ])('%s, og svaret avvises (valg 2 og 3 i #1047)', (_, rettidighet, grunnen) => {
    const s = sakMedPost();
    expect(
      s.avvisning('BH', {
        type: 'brev',
        svar: [
          vederlagssvar(
            s,
            { ...postene, ...rettidighet },
            {
              resultat: 'delvis_godkjent',
              godkjent_beloep: 110000,
            }
          ),
        ],
      })
    ).toMatchObject({ regel: 'UGYLDIG_VURDERING', melding: expect.stringContaining(grunnen) });
  });

  it('en begrensning godtas uten begrunnelse, også når beløpet etter den er likt (KA-U46 punkt 1, valg d)', () => {
    const s = sakMedPost();
    const fullt = {
      ...P1({ vurdering: 'godkjent', aksepterer: true }),
      produktivitet_aksepterer: true,
      produktivitet_vurdering: 'godkjent',
      produktivitet_varslet_i_tide: false,
      produktivitet_begrenset_beloep: 40000,
    };
    const uten = vederlagssvar(s, fullt, { resultat: 'godkjent', godkjent_beloep: 190000 }, null);
    expect(s.avvist('BH', { type: 'brev', svar: [uten] })).toBeNull();
    // Uten påberopelse og med alt godkjent trengs heller ingen begrunnelse.
    const iTide = {
      ...fullt,
      produktivitet_varslet_i_tide: true,
      produktivitet_begrenset_beloep: undefined,
    };
    expect(
      s.avvist('BH', {
        type: 'brev',
        svar: [vederlagssvar(s, iTide, { resultat: 'godkjent', godkjent_beloep: 190000 }, null)],
      })
    ).toBeNull();
  });

  it('en begrensning i et lag gir ikke sammenfall, også når posten er godkjent fullt etter den (HF-U7, VS-U5)', () => {
    const s = sakMedPost();
    brevet(
      s,
      {
        ...P1({ vurdering: 'godkjent', aksepterer: true }),
        produktivitet_aksepterer: true,
        produktivitet_vurdering: 'godkjent',
        produktivitet_varslet_i_tide: false,
        produktivitet_begrenset_beloep: 40000,
      },
      { resultat: 'godkjent', godkjent_beloep: 190000 }
    );
    expect(s.u().spor.vederlag.gjeldendeSvar!.beslutningsgrunnlag.sammenfall).toBe(false);
    expect(s.u().spor.vederlag.enighet).toBeNull();
  });

  it('en revisjon som senker posten eller beløpet etter begrensningen, godtas, som en som hever (MM-U34 punkt 4, HF-U5)', () => {
    const s = sakMedPost();
    brevet(
      s,
      { ...postene, ...begrenset },
      { resultat: 'delvis_godkjent', godkjent_beloep: 110000 }
    );
    const revisjon = (v: Data, godkjent: number) => ({
      type: 'revisjon',
      erstatter: s.u().spor.vederlag.gjeldendeSvar!.id,
      svar: vederlagssvar(
        s,
        { ...postene, ...begrenset, ...v },
        {
          resultat: 'delvis_godkjent',
          godkjent_beloep: godkjent,
        }
      ),
    });
    // Posten senkes og justeringen heves, så totalen er den samme.
    expect(
      s.avvist(
        'BH',
        revisjon(
          {
            produktivitet_godkjent_beloep: 20000,
            ...P1({ vurdering: 'delvis', godkjent_beloep: 110000, aksepterer: true }),
          },
          120000
        )
      )
    ).toBeNull();
    expect(s.avvist('BH', revisjon({ produktivitet_begrenset_beloep: 5000 }, 105000))).toBeNull();
    expect(s.avvist('BH', revisjon({ produktivitet_begrenset_beloep: 20000 }, 120000))).toBeNull();
  });

  describe('postlisten visningen leser (svarene i #1047 24.10, MM-U23, OV-U28)', () => {
    const svaret = (s: ReturnType<typeof sak>) => {
      const u = s.u();
      return vederlagssvaret(u, u.spor.vederlag.svar.at(-1)!);
    };
    const iTide = { ...postene, produktivitet_varslet_i_tide: true };

    it('hver post for seg med beløpet og laget brevet ga den, og begrensningen bare på posten den rammer (OV-U28, VS-U5)', () => {
      const s = sakMedPost();
      brevet(
        s,
        { ...postene, ...begrenset },
        { resultat: 'delvis_godkjent', godkjent_beloep: 110000 }
      );
      const v = svaret(s);
      // Som brevteksten over: justeringen ellers uten etikett, begrensningen prinsipalt og
      // posten subsidiært. Ingen total per lag (MM-U23).
      expect(v.poster).toEqual([
        {
          standpunkt: expect.any(String),
          gjelder: expect.any(String),
          godkjent: 100000,
          lag: null,
          etikett: null,
          begrensning: null,
        },
        {
          standpunkt: expect.any(String),
          gjelder: kravposterI(s.u().spor.vederlag.gjeldendeKrav!)[1]!.id,
          godkjent: 30000,
          lag: 2,
          etikett: 'subsidiært',
          begrensning: {
            standpunkt: v.paaberopt[0].standpunkt,
            beloep: 10000,
            lag: 1,
            etikett: 'prinsipalt',
          },
        },
      ]);
      expect(v.paaberopt).toEqual([
        {
          standpunkt: expect.any(String),
          hjemmel: '34.1.3',
          begrenset: 10000,
          lag: 1,
          etikett: 'prinsipalt',
        },
      ]);
      expect(v).toMatchObject({
        part: 'BH',
        eldreKravversjon: false,
      });
      // Utfallet summerer de samme postene (VS-U5): 100 000 + 10 000.
      s.send('TE', {
        type: 'aksept',
        spor: 'vederlag',
        svar: v.svar,
        regelversjon: KJERNE.regler.versjon,
      });
      expect(s.u().spor.vederlag.enighet?.grunnlag.utfall).toEqual({ beloep: 110000 });
    });

    it('en påberopelse uten virkning står som byggherrens utsagn uten lag, og gir ingen post et annet beløp (presiseringen 24.10, HF-U2)', () => {
      // Kommandoene avviser en påberopelse som ikke gjelder kravet, men et registrert svar kan
      // ha den (MM-U17, MM-U50). Postlisten leser virkningene brevet frøs.
      const standpunkter: Standpunkt[] = [
        {
          id: 'r',
          art: 'rettidighet',
          gjelder: 'p2',
          hjemmel: '34.1.3',
          iTide: false,
          begrenset: 10000,
        },
        { id: 'b1', art: 'beloep', gjelder: 'p1', resultat: 'delvis_godkjent', godkjent: 100000 },
        {
          id: 'b2',
          art: 'beloep',
          resultat: 'delvis_godkjent',
          godkjent: 30000,
          gjelder: 'p2',
        },
      ];
      const { poster, paaberopt } = postlisten(
        { spor: 'vederlag', standpunkter, utregning: {} },
        [
          { standpunkt: 'r', art: 'rettidighet', virkning: 'uten_virkning' },
          { standpunkt: 'b1', art: 'beloep', virkning: 1 },
          { standpunkt: 'b2', art: 'beloep', virkning: 1 },
        ],
        0
      );
      expect(paaberopt).toEqual([
        { standpunkt: 'r', hjemmel: '34.1.3', begrenset: 10000, lag: null, etikett: null },
      ]);
      expect(poster.map((p) => [p.godkjent, p.lag, p.etikett, p.begrensning])).toEqual([
        [100000, 1, null, null],
        [30000, 1, null, null],
      ]);
    });

    it('lagene fra svaret på forholdet står foran postene, som i brevet (OV-U32)', () => {
      const s = sakMedPost();
      s.send('BH', {
        type: 'brev',
        svar: [
          svarUtenSaerskilt('forhold', s.krav('forhold'), {
            resultat: 'avslaatt',
            grunnlag_varslet_i_tide: true,
          }),
        ],
      });
      brevet(s, iTide, { resultat: 'delvis_godkjent', godkjent_beloep: 130000 });
      expect(svaret(s).poster.map((p) => [p.lag, p.etikett])).toEqual([
        [2, 'subsidiært'],
        [2, 'subsidiært'],
      ]);
    });

    it('svaret på en eldre kravversjon skilles fra kravet som venter på svar (MM-U24, MM-U9)', () => {
      const s = sakMedPost();
      brevet(s, iTide, { resultat: 'delvis_godkjent', godkjent_beloep: 130000 });
      s.send('TE', {
        type: 'krav',
        spor: 'vederlag',
        innhold: tilbud(160000, {
          saerskilt: {
            produktivitet: {
              ...post.produktivitet,
              id: kravposterI(s.u().spor.vederlag.gjeldendeKrav!)[1]!.id,
            },
          },
        }),
      });
      const v = svaret(s);
      expect(v.eldreKravversjon).toBe(true);
      expect(v.kravversjon).not.toBe(s.u().spor.vederlag.gjeldendeKrav!.id);
      expect(v.poster.map((p) => p.godkjent)).toEqual([100000, 30000]);
    });
  });

  describe('posten med oppgjørsform som en kravpost (OV-U106, OV-U107, OV-U115 spørsmål 3, #1294)', () => {
    const etterRegning = tilbud(150000, {
      saerskilt: { produktivitet: { oppgjoersform: 'regningsarbeid', kostnadsoverslag: 60000 } },
    });
    const p1 = P1({ vurdering: 'delvis', godkjent_beloep: 100000, aksepterer: true });

    it('byggherren godtar regningsarbeid for posten: standpunktet til oppgjørsformen står, posten har ikke beløp, og summen leses ikke som avslag (OV-U106, OV-U115 punkt 5, OV-U73)', () => {
      const s = sakMedPost(etterRegning);
      const svaret = {
        ...p1,
        produktivitet_varslet_i_tide: true,
        produktivitet_aksepterer: true,
        produktivitet_varsel_oppgjoersform: true,
      };
      // OV-U115 punkt 5: posten etter en beregningsregel har ikke et beløp i svaret.
      expect(
        s.avvisning('BH', {
          type: 'brev',
          svar: [
            vederlagssvar(s, {
              ...svaret,
              produktivitet_vurdering: 'godkjent',
            }),
          ],
        })
      ).toMatchObject({
        regel: 'UGYLDIG_VURDERING',
        melding: expect.stringContaining(
          'P2.vurdering: kravposten følger en beregningsregel, og svaret godkjenner ikke noe beløp for den.'
        ),
      });
      const rad = brevet(s, svaret, { resultat: 'delvis_godkjent', godkjent_beloep: 100000 });
      const p2 = kravposterI(s.u().spor.vederlag.gjeldendeKrav!)[1]!.id;
      expect((lagret(rad).standpunkter as Data[]).map((p) => utenFelt(p, 'id')).slice(2)).toEqual([
        { art: 'rettidighet', gjelder: p2, hjemmel: '34.1.3', i_tide: true },
        {
          art: 'oppgjoersform',
          gjelder: p2,
          kravets_form: 'regningsarbeid',
          godkjenner: 'regningsarbeid',
        },
        { art: 'merknad', gjelder: p2 },
        { art: 'beloep', gjelder: p2 },
      ]);
      s.send('TE', {
        type: 'aksept',
        spor: 'vederlag',
        svar: s.u().spor.vederlag.gjeldendeSvar!.id,
        regelversjon: KJERNE.regler.versjon,
      });
      expect(s.u().spor.vederlag.enighet?.grunnlag.utfall).toEqual({
        beloep: 100000,
        uten_fast_beloep: [p2],
        oppgjoersformer: [{ gjelder: p2, oppgjoer: { form: 'regningsarbeid' } }],
      });
      // Sakslisten har betegnelsen på kravposten, ikke ID-en (OV-U73, OV-U152).
      expect(vederlagetISakslisten(s.u()).enighet?.uten_fast_beloep).toEqual(['P2']);
      expect(heleBrevet(rad)).toContain(
        `${SAERSKILT_LINJE}\tRegningsarbeid\tEtter regning\n\nOppgjør Byggherren godtar regningsarbeid. Byggherren er enig i at det ikke foreligger anvendelige enhetspriser. Godkjenningen omfatter ikke mengder, priser, kostnader eller beløp.`
      );
    });

    it('varselet etter § 34.1.3 for sent uten fast sum: prinsipalt tapt retten til påløpte utgifter uten beløp, subsidiært standpunktet til oppgjørsformen (OV-U106, OV-U115 spørsmål 3)', () => {
      const s = sakMedPost(etterRegning);
      const svaret = {
        ...p1,
        produktivitet_varslet_i_tide: false,
        produktivitet_aksepterer: true,
        produktivitet_varsel_oppgjoersform: true,
      };
      // Begrensningen har ikke beløp uten fast sum; løsningen regner ikke ut hva den gir.
      expect(
        s.avvisning('BH', {
          type: 'brev',
          svar: [
            vederlagssvar(s, {
              ...svaret,
              produktivitet_begrenset_beloep: 10000,
            }),
          ],
        })
      ).toMatchObject({
        regel: 'UGYLDIG_VURDERING',
        melding: expect.stringContaining('står uten beløp'),
      });
      const rad = brevet(s, svaret, {
        resultat: 'delvis_godkjent',
        godkjent_beloep: 100000,
      });
      expect(virkningene(s)).toEqual([
        ['oppgjoersform', 'upaavirket'],
        ['beloep', 'upaavirket'],
        ['rettidighet', 1],
        ['oppgjoersform', 'upaavirket'],
        ['rettidighet', 'uten_virkning'],
        ['beloep', 2],
      ]);
      expect(s.u().spor.vederlag.gjeldendeSvar!.utregning.poster).toContainEqual({
        gjelder: kravposterI(s.u().spor.vederlag.gjeldendeKrav!)[1]!.id,
        lag: [
          { lag: 1, oppgjoer: { form: 'regningsarbeid', begrenset_av: ['34.1.3'] } },
          { lag: 2, oppgjoer: { form: 'regningsarbeid' } },
        ],
      });
      const rettidigheten = (lagret(rad).standpunkter as Data[]).find(
        (p) => p.hjemmel === '34.1.3'
      )!;
      expect(rettidigheten).not.toHaveProperty('begrenset_beloep');
      expect(heleBrevet(rad)).toContain(
        `${saerskiltForSent()}\n\n${hvisITide}\n\nOppgjør Byggherren godtar regningsarbeid.`
      );
      expect(heleBrevet(rad), 'ingen beløp etter begrensningen').not.toContain('etter dette');
      // LV-U107, LV-U108: standpunktet til oppgjørsformen for posten forutsetter at innsigelsen ikke
      // fører frem, så det står i fotnoten med forutsetningen og ikke som det godkjente.
      expect(heleBrevet(rad)).toContain(
        radene(
          ['Nr.', 'Kravpost', 'Krevd', 'Godkjent'],
          ['P1', 'Ny fundamentering', '150 000 kr', '100 000 kr'],
          ['', SAERSKILT, 'Etter regning', '–*']
        )
      );
      expect(heleBrevet(rad)).toContain(
        '* Regningsarbeid hvis varselet etter punkt 34.1.3 kom i tide.'
      );
      // Begrensningen uten beløp står i linjen som innsigelsen (MM-U9).
      expect(s.u().spor.vederlag.gjeldendeSvar!.beslutningsgrunnlag.linje).toBe(
        `Byggherrens standpunkt: godkjent med ${kroner(100000)} for justeringen ellers, varselet etter punkt\u00a034.1.3 kom for sent.`
      );
    });

    it('regningsarbeid for posten ikke godtatt og varselet for sent: oppgjørsformen gjelder med og uten begrensningen (VS-U146 punkt 15, VS-U165)', () => {
      const s = sakMedPost(etterRegning);
      brevet(
        s,
        {
          ...p1,
          produktivitet_varslet_i_tide: false,
          produktivitet_varsel_oppgjoersform: true,
          produktivitet_aksepterer: false,
          produktivitet_oensket_oppgjoersform: 'enhetspriser',
        },
        { resultat: 'delvis_godkjent', godkjent_beloep: 100000 }
      );
      expect(virkningene(s).slice(2)).toEqual([
        ['rettidighet', 1],
        ['oppgjoersform', 1],
        ['rettidighet', 'uten_virkning'],
        ['beloep', 2],
      ]);
      expect(s.u().spor.vederlag.gjeldendeSvar!.utregning.poster).toContainEqual({
        gjelder: kravposterI(s.u().spor.vederlag.gjeldendeKrav!)[1]!.id,
        lag: [
          { lag: 1, oppgjoer: { form: 'enhetspriser', begrenset_av: ['34.1.3'] } },
          { lag: 2, oppgjoer: { form: 'enhetspriser' } },
        ],
      });
    });

    it('tilbudet for posten ikke akseptert og varselet for sent: begrensningen står uten beløp, og posten har ikke beløp (OV-U106, KA-U72)', () => {
      const s = sakMedPost();
      const svaret = {
        ...p1,
        produktivitet_varslet_i_tide: false,
        produktivitet_aksepterer: false,
        produktivitet_oensket_oppgjoersform: 'regningsarbeid',
      };
      expect(
        s.avvisning('BH', {
          type: 'brev',
          svar: [
            vederlagssvar(s, {
              ...svaret,
              produktivitet_oensket_oppgjoersform: undefined,
            }),
          ],
        })?.melding,
        'oppgjørsformen byggherren mener, er påkrevd uten aksept'
      ).toContain('P2.oensket_oppgjoersform: mangler når tilbudet ikke aksepteres');
      brevet(s, svaret, { resultat: 'delvis_godkjent', godkjent_beloep: 100000 });
      expect(virkningene(s).slice(2)).toEqual([
        ['rettidighet', 1],
        ['oppgjoersform', 1],
        ['beloep', 2],
      ]);
      expect(s.u().spor.vederlag.gjeldendeSvar!.utregning.poster).toContainEqual({
        gjelder: kravposterI(s.u().spor.vederlag.gjeldendeKrav!)[1]!.id,
        lag: [
          { lag: 1, oppgjoer: { form: 'regningsarbeid', begrenset_av: ['34.1.3'] } },
          { lag: 2, oppgjoer: { form: 'regningsarbeid' } },
        ],
      });
    });

    it('en feil i oppgjørsformen for posten står på feltet i kommandoen (OV-U106)', () => {
      const s = sakMedPost();
      expect(
        s.avvisning('BH', {
          type: 'brev',
          svar: [
            vederlagssvar(s, {
              ...p1,
              produktivitet_vurdering: 'godkjent',
              produktivitet_varslet_i_tide: true,
              produktivitet_aksepterer: true,
              produktivitet_oensket_oppgjoersform: 'enhetspriser',
            }),
          ],
        })
      ).toMatchObject({
        regel: 'UGYLDIG_VURDERING',
        melding: expect.stringContaining(
          'P2.oensket_oppgjoersform: gjelder bare når tilbudet ikke aksepteres (punkt 34.2.2).'
        ),
      });
    });

    it('en lagret oppgjørsform for både en kravpost og den særskilte posten er ikke forstått (OV-U106, MM-U2)', () => {
      const medKopi = (endre: (standpunkter: Data[]) => void) => {
        const s = sakMedPost();
        const rad = brevet(
          s,
          { ...postene, produktivitet_varslet_i_tide: true },
          { resultat: 'delvis_godkjent', godkjent_beloep: 130000 }
        );
        const kopi = structuredClone(lagret(rad));
        kopi.id = randomUUID();
        kopi.erstatter = lagret(rad).id;
        for (const p of kopi.standpunkter as Data[]) p.id = randomUUID();
        endre(kopi.standpunkter as Data[]);
        return () => s.rad('BH', { svar: [kopi] });
      };
      expect(
        medKopi(() => {}),
        'kontrollsak: en uendret kopi'
      ).not.toThrow();
      expect(
        medKopi((standpunkter) => {
          const [p1, p2] = standpunkter.filter((p) => p.art === 'oppgjoersform');
          p2!.gjelder = p1!.gjelder;
        })
      ).toThrow(
        '$.svar: standpunktene i vederlaget står ikke i rekkefølgen § 34.1.2, og så varselet etter § 34.1.3, oppgjørsformen, varselet, justeringen og beløpet for hver kravpost'
      );
    });

    it('standpunktet til oppgjørsformen for posten er påkrevd, som for en kravpost (OV-U106, KA-U57 (d))', () => {
      const s = sakMedPost();
      const uten = {
        ...p1,
        produktivitet_vurdering: 'godkjent',
        produktivitet_varslet_i_tide: true,
      };
      expect(
        s.avvisning('BH', {
          type: 'brev',
          svar: [vederlagssvar(s, uten)],
        })
      ).toMatchObject({
        regel: 'UGYLDIG_VURDERING',
        melding: expect.stringContaining('P2.aksepterer: mangler (punkt 34.2.2)'),
      });
      expect(
        s.avvist('BH', {
          type: 'brev',
          svar: [
            vederlagssvar(
              s,
              { ...uten, produktivitet_aksepterer: true },
              { resultat: 'godkjent', godkjent_beloep: 140000 }
            ),
          ],
        }),
        'kontrollsak'
      ).not.toBe('UGYLDIG_VURDERING');
    });
  });
});
