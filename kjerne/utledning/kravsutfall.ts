import type { GodtattInnsigelse, Kravspor, Kravsutfall, Standpunkt } from '../typer.ts';
import { dagsvarene, utregningIFristen } from '../spor/frist/format.ts';
import { besvarteKravposter } from '../spor/vederlag/utledning.ts';
import { betingelsenFraForholdet } from './gjeldende.ts';
import type { Utledning } from './typer.ts';

function innsigelsen(p: Standpunkt): GodtattInnsigelse {
  return {
    hjemmel: 'hjemmel' in p ? p.hjemmel : p.art === 'hindring' ? '33.1' : p.art,
    ...('gjelder' in p ? { gjelder: p.gjelder } : {}),
    ...(p.art === 'rettidighet' && p.motVarslene ? { mot_varslene: p.motVarslene } : {}),
  };
}

/** FM-77: brevets utfall, regnet av kravet og svaret før godtakelsen. */
export function utfalletIKravsporet(
  u: Utledning,
  spor: Kravspor,
  handling: { art: 'trekk' } | { art: 'aksept'; gjelder: string }
): Kravsutfall {
  if (handling.art === 'trekk') return { kravet: 'trukket' };
  const svar = u.svar[handling.gjelder]!.svar;
  const krav = u.spor[spor].gjeldendeKrav!;
  const betinget = betingelsenFraForholdet(u, spor) ? { betinget: true as const } : {};
  if (spor === 'frist') {
    const innsigelsene = new Map(
      utregningIFristen(svar.utregning).frister.map((r) => [r.gjelder, r.innsigelser])
    );
    return {
      ...betinget,
      poster: dagsvarene(krav, svar).map((p) => {
        const innsigelser = innsigelsene.get(p.id)!.map(innsigelsen);
        return {
          gjelder: p.id,
          krevd: { dager: p.krevd },
          godtatt: { dager: p.dager },
          ...(innsigelser.length ? { innsigelser } : {}),
        };
      }),
    };
  }
  return {
    ...betinget,
    poster: besvarteKravposter(u, svar).map(({ post: p, svar: rad }) => {
      const innsigelser = rad.innsigelser.map(innsigelsen);
      return {
        gjelder: p.id,
        krevd:
          !p.oppgjoersform || p.oppgjoersform === 'tilbud'
            ? { beloep: p.beloep! }
            : { form: p.oppgjoersform, ...(p.justert ? { justert: true as const } : {}) },
        godtatt: rad.godtatt,
        ...(innsigelser.length ? { innsigelser } : {}),
      };
    }),
  };
}
