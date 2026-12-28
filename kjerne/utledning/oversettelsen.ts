/**
 * Oversettelsen av svarene i det nye formatet til den tolkede formen kjernen leser
 * (#3524). Midlertidig (#3541).
 */

import { sammenfallStemmer } from '../frosset/standpunkt.ts';
import { beslutningsgrunnlag } from '../frosset/frysing.ts';
import type { Regelsett } from '../regler/regelsett.ts';
import type { Dokument, Krav, Standpunkt, Svar } from '../typer.ts';
import { dokumenterI } from '../format/leser.ts';
import { kravMedVarselendringer } from '../format/varselendringer.ts';
import { varseletForForholdssvaret } from '../spor/forhold/utledning.ts';
import { standpunktId } from '../spor/forhold/format.ts';
import { innsigelseneISporene, innsigelserAaSvarePaa } from './innsigelser.ts';
import { svaretGjelderEtVarsel } from '../spor/vederlag/format.ts';
import { utregningenFraStandpunktene } from '../spor/vederlag/frysing.ts';
import { lagFraForholdet } from '../spor/forhold/frysing.ts';
import { svaretPaaForholdet } from './gjeldende.ts';
import { harGodtattSvarPaaKravet } from './aksepten.ts';
import { Uforstaatt } from '../format/skjema.ts';
import type { Utledning } from './typer.ts';

/** Dokumentet med svarene i den tolkede formen. `foer` er saken før brevet. */
export function oversettSvarene(d: Dokument, foer: Utledning, regler: Regelsett): Dokument {
  if (
    !d.svar.some(
      (s) =>
        s.uoversatt ||
        (s.spor === 'frist' && s.beslutningsgrunnlag.godkjenner_hele_kravet !== undefined)
    )
  )
    return d;
  const svar = d.svar.map((s) =>
    s.uoversatt && s.spor === 'forhold' ? oversettForholdet(s, foer, regler) : s
  );
  const forholdet = svar.find((s) => s.spor === 'forhold');
  return {
    ...d,
    svar: svar.map((s) =>
      s.uoversatt && s.spor === 'vederlag'
        ? oversattVederlag(s, foer, regler, forholdet, svar)
        : s.spor === 'frist'
          ? oversattFrist(s, foer)
          : s
    ),
  };
}

function oversettForholdet(svar: Svar, foer: Utledning, regler: Regelsett): Svar {
  const s = { ...svar };
  delete s.uoversatt;
  const paaberopelsen = kravetMedId(foer, s.gjelder);
  // Et svar uten påberopelsen det viser til, får sin egen grunn i `kontrollerSvarene`.
  const varselet = varseletForForholdssvaret(foer, paaberopelsen) ?? s.gjelder;
  const lest = s.standpunkter.map(
    (p): Standpunkt => (p.art === 'rettidighet' ? { ...p, gjelder: varselet } : p)
  );
  const standpunkter: Standpunkt[] = frafallerInnsigelsen(lest, foer, s.gjelder)
    ? [
        {
          id: standpunktId(s.id, 'rettidighet'),
          art: 'rettidighet',
          gjelder: varselet,
          hjemmel: '32.2',
          iTide: true,
        },
        ...lest,
      ]
    : lest;
  // MM-U9: plikten og regelversjonen er de som gjaldt da brevet ble sendt.
  const { varslingsplikt, regelversjon } = s.beslutningsgrunnlag;
  const brevetsRegler: Regelsett = {
    ...regler,
    versjon: regelversjon,
    gjelderVarslingsplikten: () => varslingsplikt === true,
  };
  const innholdet = { spor: s.spor, standpunkter, utregning: {} };
  return {
    ...s,
    standpunkter,
    beslutningsgrunnlag: beslutningsgrunnlag(
      innholdet,
      paaberopelsen,
      brevetsRegler,
      0,
      paaberopelsen
    ),
  };
}

/**
 * VS-U146 punkt 12: et nytt svar uten innsigelsen frafaller den. Der varslingsplikten ikke gjelder,
 * sier svaret ikke noe om varselet, så frafallet leses av innsigelsen som sto før brevet, også når varselet er
 * byttet eller datoen rettet etter den.
 */
const frafallerInnsigelsen = (
  standpunkter: readonly Standpunkt[],
  foer: Utledning,
  gjelder: string
): boolean =>
  !standpunkter.some((p) => p.art === 'rettidighet') &&
  innsigelserAaSvarePaa(foer, 'forhold', gjelder).length > 0;

function kravetMedId(u: Utledning, id: string): Krav | null {
  for (const d of dokumenterI(u.journal)) for (const k of d.krav) if (k.id === id) return k;
  return null;
}

/** Regn ut vederlagssvaret av standpunktene og kravet det gjelder (VS-U165). */
function oversattVederlag(
  svar: Svar,
  foer: Utledning,
  regler: Regelsett,
  forholdet: Svar | undefined,
  svarene: Svar[]
): Svar {
  const paaberopelse = svar.paaberopelse === null ? null : kravetMedId(foer, svar.paaberopelse);
  const f = forholdet ?? svaretPaaForholdet(foer, paaberopelse);
  const forskyvning = f ? lagFraForholdet(f, f.beslutningsgrunnlag) : 0;
  if (svaretGjelderEtVarsel(svar)) {
    const s = { ...svar };
    delete s.uoversatt;
    s.beslutningsgrunnlag = beslutningsgrunnlag(
      s,
      paaberopelse,
      { ...regler, versjon: svar.beslutningsgrunnlag.regelversjon },
      forskyvning,
      null,
      innsigelseneISporene(foer, svarene)
    );
    return s;
  }
  const kravet = kravetMedId(foer, svar.gjelder);
  const krav = kravet && kravMedVarselendringer(kravet, [...dokumenterI(foer.journal)]);
  if (krav?.spor !== 'vederlag' || !paaberopelse || paaberopelse.spor !== 'forhold')
    throw new Uforstaatt('vederlagssvaret viser ikke til et krav og en påberopelse før svaret');
  const {
    regelversjon,
    svarplikt_3412: svarplikt,
    godkjenner_hele_kravet: godkjent,
  } = svar.beslutningsgrunnlag;
  if (svarplikt === undefined || godkjent === undefined)
    throw new Uforstaatt('vederlagssvaret mangler svarplikten eller godkjenningen');
  const brevetsRegler = {
    ...regler,
    versjon: regelversjon,
    gjelderVarslingspliktenForVederlag: () => svarplikt,
  };
  const { standpunkter, utregning } = utregningenFraStandpunktene(
    svar,
    krav,
    paaberopelse,
    svarplikt
  );
  const innhold = { spor: svar.spor, standpunkter, utregning };
  const beslutning = beslutningsgrunnlag(
    innhold,
    paaberopelse,
    brevetsRegler,
    forskyvning,
    krav,
    innsigelseneISporene(foer, svarene),
    harGodtattSvarPaaKravet(foer, svar.spor, svar.gjelder),
    godkjent
  );
  const s = { ...svar, ...innhold, beslutningsgrunnlag: beslutning };
  if (
    !sammenfallStemmer(s, krav) ||
    svar.beslutningsgrunnlag.maa_godtas_paa_nytt !== beslutning.maa_godtas_paa_nytt
  )
    throw new Uforstaatt('vederlagssvarets godtakelse stemmer ikke med kravet og tidligere svar');
  delete s.uoversatt;
  return s;
}

/** FM-61 og FM-78: sammenfall regnes med godtakelsene før svaret. */
function oversattFrist(svar: Svar, foer: Utledning): Svar {
  const grunnlag = svar.beslutningsgrunnlag;
  if (grunnlag.godkjenner_hele_kravet === undefined) return svar;
  const maaGodtas =
    grunnlag.godkjenner_hele_kravet && harGodtattSvarPaaKravet(foer, svar.spor, svar.gjelder);
  if (Boolean(grunnlag.maa_godtas_paa_nytt) !== maaGodtas)
    throw new Uforstaatt(
      'fristsvarets godtakelse stemmer ikke med tidligere svar (VS-U146 punkt 12)'
    );
  return {
    ...svar,
    beslutningsgrunnlag: { ...grunnlag, sammenfall: grunnlag.godkjenner_hele_kravet && !maaGodtas },
  };
}
