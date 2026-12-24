/** Skriver forloep.md av forloep.ts: node skriv.ts */
import { writeFileSync } from "node:fs";
import { forloepene, sporsmaal, type Verdi } from "./forloep.ts";

const enhet = (spor: string) => (spor === "frist" ? "dager" : "kr");
const verdi = (v: Verdi, spor: string): string =>
  typeof v === "number" ? `${v.toLocaleString("nb-NO").replace(/\s/g, " ")} ${enhet(spor)}`
  : typeof v === "string" ? v
  : Object.entries(v).map(([k, x]) => `${k}: ${verdi(x, spor)}`).join(", ");

const ut = [
  "# Forløpene ledd for ledd", "",
  "Skrevet 24.12 av bildene og svarene i #3462, før kjernen og modellen ble åpnet. T01 og T02 er lagt til etterpå. Fila lages av [`forloep.ts`](forloep.ts) med [`skriv.ts`](skriv.ts).", "",
  "TE er totalentreprenøren og BH er byggherren. Datoene er i 2027. «Nå» er det som gjelder uten forutsetning etter byggherrens siste svar. «Hvis» er det som gjelder når leddene over holder.", "",
  `Det er ${forloepene.length} forløp. V1x2 betyr at ledd 1 og ledd 2 for vederlaget er omstridt samtidig, og F det samme for fristen.`, "",
];
for (const f of forloepene) {
  ut.push(`## ${f.id}: ${f.navn}`, "", ...f.steg.map((x, i) => `${i + 1}. ${x}`), "");
  for (const c of f.sjekk) {
    const d: string[] = [];
    if (c.naa !== undefined) d.push(`nå ${c.naa === null ? "ikke noe uten forutsetning" : verdi(c.naa, c.spor)}`);
    for (const h of c.hvis ?? []) d.push(`${verdi(h.verdi, c.spor)} hvis ${h.forutsetter.map((x) => (x === "forholdet" ? "forholdet gir rett" : x === "hindringen" ? "arbeidet ble hindret" : `varselet eller svaret etter ${x} kom i tide`)).join(" og ")}`);
    if (c.vises) d.push(`vises som ${c.vises.join(", ")}`);
    if (c.ventet) d.push(c.ventet);
    ut.push(`- **Etter steg ${c.etter}, ${c.spor}:** ${d.join("; ")}.`);
  }
  ut.push("", `Kilde: ${f.kilde}.`, "");
}
ut.push("## Spørsmål fasiten ikke svarer på", "", ...sporsmaal.map(([id, t]) => `- **${id}.** ${t}`), "");
writeFileSync(new URL("./forloep.md", import.meta.url), ut.join("\n"));
console.log(forloepene.length);
