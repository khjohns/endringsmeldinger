/**
 * Desimaltallet som fortegn, sifre og eksponent, uten nuller foran og bak, så `100`, `100.00` og
 * `1e2` blir like. Med løkker, for et regulært uttrykk for nullene bak bruker kvadratisk tid på
 * en lang tekst.
 */
function normalform(tall: string): string {
  const [mantisse, eksponent = '0'] = tall.toLowerCase().split('e');
  const fortegn = mantisse.startsWith('-') ? '-' : '';
  const [heltall, desimaler = ''] = mantisse.slice(fortegn.length).split('.');
  const sifre = heltall + desimaler;
  let fra = 0;
  let til = sifre.length;
  while (fra < til && sifre[fra] === '0') fra++;
  if (fra === til) return '0';
  while (sifre[til - 1] === '0') til--;
  return `${fortegn}${sifre.slice(fra, til)}e${Number(eksponent) - desimaler.length + sifre.length - til}`;
}

/**
 * Om JSON-teksten har et tall som ikke er det samme etter `JSON.parse`, så det ville blitt
 * avrundet før kjernen kontrollerer beløpet (OV-U58). Rekursiv: kalleren begrenser dybden først.
 */
export function harTallSomEndres(json: string): boolean {
  let endres = false;
  JSON.parse(json, (_navn, verdi: unknown, kontekst?: { source?: string }) => {
    if (typeof verdi === 'number')
      endres ||=
        kontekst?.source === undefined || normalform(kontekst.source) !== normalform(String(verdi));
    return verdi;
  });
  return endres;
}
