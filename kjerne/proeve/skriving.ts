/**
 * Fra kommandoen til raden i journalen: formen, kontrollen før sending, dataene, den låste teksten,
 * og lesingen av raden kjernen nettopp skrev. Prøvekode.
 */
import type { Kontekst } from '../kommandoer/skriving.ts';
import { frysBrevdelene } from '../kommandoer/skriving.ts';
import { kommandoenHarTegnSomIkkeKanVises, tekstSomIkkeKanLagres } from '../format/skjema.ts';
import { kalenderdag } from '../format/leser.ts';
import type { Journalrad } from '../typer.ts';
import { KJERNE } from '../versjon.ts';
import { lagBrevtekst, titlene, viserTil } from './brevtekst.ts';
import { byggFristkravet, fristsvarene } from './frist.ts';
import type { Brev, Fristpost, Minst1, Sted, Svar, Utsagn, Varsel } from './format.ts';
import { byggKravet, byggPostsvarene, formfeil, type Kommando, type SendBrev } from './kommando.ts';
import { brevetKanSendes, dokumentetKanLeggesTil, type Brudd } from './kontroll.ts';
import { BREV, DOKUMENT, FORMAT_I_PROEVEN, lesSaken, type Saken } from './leser.ts';
import { enigheten, godkjennerPosten } from './utfall.ts';

export type Utfall = { godtatt: true; rad: Journalrad } | { godtatt: false; avvisning: Brudd };
type Oppsett = Omit<Kontekst, 'kontraktsfrister' | 'endringsordren'>;

const ikkeTom = <T>(x: T[]): Minst1<T> | undefined => (x.length ? (x as Minst1<T>) : undefined);
const avvist = (avvisning: Brudd): Utfall => ({ godtatt: false, avvisning });

/** Kravet, svaret og utsagnene i brevet. Serveren lager ID-ene og fryser stedene. */
function innholdet(k: SendBrev, saken: Saken, her: Sted, nyId: () => string) {
  const { forhold, vederlag, frist } = saken.stilling;
  const regelversjon = KJERNE.regler.versjon;
  const krav: NonNullable<Brev['krav']>[number][] = [];
  const svar: Svar[] = [];
  const utsagn: Utsagn[] = [];
  if (k.paaberopelse) krav.push({ id: nyId(), spor: 'forhold', ...k.paaberopelse });
  for (const v of k.varsler ?? [])
    utsagn.push({ id: nyId(), art: 'varsel', sted: her, ...v } as Utsagn & Varsel);
  if (k.krav) {
    const { varsler, poster } = byggKravet(k.krav.poster, saken.varsler, her, nyId);
    krav.push({
      id: nyId(),
      spor: 'vederlag',
      ...(vederlag.krav ? { erstatter: vederlag.krav.id } : {}),
      ...(varsler.length ? { varsler: varsler.map(utenArt) as Minst1<Varsel> } : {}),
      poster: poster as Minst1<(typeof poster)[number]>,
    });
  }
  if (k.frist) {
    const { varsler, poster } = byggFristkravet(k.frist, saken, her, nyId);
    krav.push({
      id: nyId(),
      spor: 'frist',
      ...(frist.krav ? { erstatter: frist.krav.id } : {}),
      varsler: varsler.map(utenArt) as Minst1<Varsel>,
      poster: poster as Minst1<Fristpost>,
    });
  }
  if (k.foresporsel) utsagn.push({ id: nyId(), art: 'foresporsel', varsel: k.foresporsel });
  if (k.svar?.frist) {
    const besvart = frist.krav!;
    const poster = fristsvarene(k.svar.frist, besvart);
    const alt = besvart.poster.every((p) =>
      godkjennerPosten(p, poster.find((x) => x.post === p.id)!)
    );
    svar.push({
      id: nyId(),
      gjelder: besvart.id,
      regelversjon,
      spor: 'frist',
      ...(alt ? { godkjenner_alt: true } : {}),
      poster: poster as Minst1<(typeof poster)[number]>,
    });
  }
  if (k.svar?.forhold)
    svar.push({
      id: nyId(),
      gjelder: forhold.paaberopt!.id,
      regelversjon,
      spor: 'forhold',
      ellers: { resultat: k.svar.forhold.resultat },
    });
  if (k.svar?.vederlag) {
    const besvart = vederlag.krav!;
    const poster = byggPostsvarene(k.svar.vederlag, besvart);
    const alt = besvart.poster.every((p) =>
      godkjennerPosten(p, poster.find((x) => x.post === p.id)!)
    );
    svar.push({
      id: nyId(),
      gjelder: besvart.id,
      regelversjon,
      spor: 'vederlag',
      ...(alt ? { godkjenner_alt: true } : {}),
      poster: poster as Minst1<(typeof poster)[number]>,
    });
  }
  if (k.aksept) {
    const dokument = saken.dokumenter.find((d) => d.id === k.aksept!.foerst_gitt);
    utsagn.push({
      id: nyId(),
      art: 'aksept',
      gjelder: k.aksept.svar,
      regelversjon,
      utfall:
        k.aksept.svar === frist.svar?.id
          ? enigheten(frist.krav!, frist.svar)
          : enigheten(vederlag.krav!, vederlag.svar!),
      ...(dokument
        ? { foerst_gitt: { sted: { hendelse: dokument.id, dato: dokument.sendt } } }
        : {}),
    });
  }
  return {
    ...(ikkeTom(krav) ? { krav: ikkeTom(krav)! } : {}),
    ...(ikkeTom(svar) ? { svar: ikkeTom(svar)! } : {}),
    ...(ikkeTom(utsagn) ? { utsagn: ikkeTom(utsagn)! } : {}),
  };
}
const utenArt = (v: Varsel): Varsel => {
  const kopi = { ...v } as Varsel & { art?: string };
  delete kopi.art;
  return kopi;
};

export function vurder(
  kommando: unknown,
  kontekst: Oppsett,
  journal: readonly Journalrad[],
  sendes: boolean
): Utfall {
  const ulagringsbar =
    tekstSomIkkeKanLagres(kommando) ?? kommandoenHarTegnSomIkkeKanVises(kommando);
  if (ulagringsbar) return avvist(ulagringsbar as Brudd);
  const form = formfeil(kommando);
  if (form.length) return avvist({ regel: 'UGYLDIG_FORM', melding: form.join('; ') });
  const k = kommando as Kommando;
  const saken = lesSaken(journal);
  const tidspunkt = kontekst.tidspunkt();
  const dag = kalenderdag(tidspunkt.toISOString())!;
  const rad = (event_type: string, data: Record<string, unknown>, id = kontekst.nyId()) => ({
    event_id: id,
    sak_id: kontekst.sakId,
    event_type,
    versjon: journal.at(-1)!.versjon + 1,
    tidsstempel: tidspunkt.toISOString(),
    aktor_id: kontekst.aktoerId,
    aktor_rolle: kontekst.part,
    aktor_team_id: kontekst.teamId,
    refererer_til_event_id: null,
    format: FORMAT_I_PROEVEN,
    data,
  });
  const ferdig = (r: Journalrad): Utfall => {
    // Kjernen må forstå det den selv skriver (MM-U2).
    lesSaken([...journal, r]);
    return { godtatt: true, rad: r };
  };

  if (k.type === 'legg_til_dokument') {
    const brudd = dokumentetKanLeggesTil(k, dag);
    if (brudd) return avvist(brudd);
    const { type: _, ...data } = k;
    return ferdig(rad(DOKUMENT, data));
  }

  const brudd = brevetKanSendes(k, kontekst.part, saken, KJERNE.regler, dag);
  if (brudd) return avvist(brudd);
  const id = kontekst.nyId();
  const innhold = innholdet(k, saken, { hendelse: id, dato: dag }, kontekst.nyId);
  const b = { type: 'brev' as const, id, part: kontekst.part, dato: dag, ...innhold };
  const avsnitt = lagBrevtekst(b, saken, k.begrunnelser ?? {});
  if (sendes && !likTekst(k.vist, laastTekst(avsnitt)))
    return avvist({
      regel: 'ANNEN_BREVTEKST',
      melding: 'Brevet er endret siden du så det. Les det på nytt før du sender.',
    });
  const tittel = titlene(b);
  const data: Record<string, unknown> = { ...innhold };
  frysBrevdelene(
    data,
    avsnitt,
    { brevtittel: tittel, traadtittel: tittel },
    [],
    kontekst,
    KJERNE,
    Math.max(0, ...saken.brev.map((x) => x.frosset.brevnummer)) + 1,
    tidspunkt,
    {
      sakstittel: saken.tittel,
      viserTil: viserTil(b, saken),
      vedlegg: [],
      medBeloep: !!(k.krav || k.svar?.vederlag || k.aksept),
    }
  );
  data.dokumentasjon = [];
  data.merking ??= null;
  return ferdig(rad(BREV, data, id));
}

export const laastTekst = (avsnitt: readonly { laast: string }[]): string[] =>
  avsnitt.map((a) => a.laast);
const likTekst = (vist: string[] | undefined, laget: string[]) =>
  !!vist && vist.length === laget.length && laget.every((t, i) => t === vist[i]);
