// 65 further Pokemuns: base data, spawn places and a compact body description used to build the figure.
import type { BiomeId, ElementType } from "../types";
import type { SpawnEntry, Species } from "./species";

export interface Form {
  plan: string;
  colors: [number, number, number];
  ears: string;
  horns: string;
  tail: string;
  wings: string;
  extras: string[];
  scale: number;
}

// id | name | types | hp,atk,def,spd | catchRate | evolves(id:level) | habitat | height | weight | form | description
// form: plan main belly accent ears horns tail wings extras scale
const ROWS = `
schneebali|Schneebali|eis|55,45,55,35|190|eisbrumm:28|Frostland|0.6|9|blob #f2fbff #cfe8ff #5ab0ff round - - - scarf 0.95|Rollt sich zur Kugel und kullert lachend die Hänge hinunter.
eisbrumm|Eisbrumm|eis,normal|95,85,80,45|60||Frostland|1.6|140|biped #eef6ff #bcd9f2 #3f86c8 round - curl - scarf 1.35|Ein sanfter Riese. Sein Atem glitzert wie Raureif.
flockfuchs|Flockfuchs|eis|45,50,40,75|150|polarion:30|Frostland|0.6|8|quad #eaf6ff #ffffff #58c4ef point - fluffy - - 0.95|Sein Fell sammelt Schneeflocken und bleibt doch warm.
polarion|Polarion|eis,mystik|75,85,70,100|45||Frostland|1.3|28|quad #d4ecff #ffffff #8a6df0 point crystal fluffy - mane 1.25|Wandert im Polarlicht und hinterlässt leuchtende Spuren.
robbi|Robbi|eis,wasser|60,40,50,40|190|walrossa:30|Frostland & Küste|0.7|32|blob #8fb4d6 #eef4fb #33557f - - fin - - 1|Klatscht vor Freude, wenn es jemanden wiedersieht.
walrossa|Walrossa|eis,wasser|110,85,90,40|60||Frostland|1.7|190|blob #6f94ba #e2ebf4 #27436a - two fin - spots 1.45|Bricht mit ihren Hauern mühelos dickes Eis.
gletschling|Gletschling|eis,gestein|55,65,80,25|120|gletschgor:32|Frostland|0.8|40|golem #bfe6f7 #8fc6e6 #3f78b0 - crystal - - spikes 0.9|Ein Splitter eines alten Gletschers, der laufen gelernt hat.
gletschgor|Gletschgor|eis,gestein|90,105,115,35|45||Frostland|2.0|260|golem #a4d6ef #6fa6d2 #27548a - crystal - - spikes,glow 1.5|Seine Eisrüstung wächst jeden Winter ein Stück.
schneehops|Schneehops|eis|45,40,40,85|200||Frostland|0.5|4|quad #ffffff #eef3ff #86b4ff long - fluffy - - 0.85|Im Schnee sieht man nur seine blauen Ohrenspitzen.
zottli|Bergzottel|eis,normal|90,80,70,45|80||Nebelgipfel & Frostland|1.8|120|biped #f4f7fc #c4d6ea #4f6f9c round two - - mane 1.45|Scheu und riesig. Wer ihm Beeren schenkt, hat einen Freund.
eichli|Eichli|pflanze,normal|45,50,40,70|210|eichkater:22|Ahornwald|0.4|3|biped #cf7a2c #ffe6b8 #6f4020 point - fluffy - - 0.75|Versteckt Eicheln und vergisst wo. So wachsen neue Bäume.
eichkater|Eichkater|pflanze,normal|70,75,60,95|75||Ahornwald|1.0|18|biped #b85c1c #ffd99a #52321a point - fluffy - scarf 1.15|Springt von Wipfel zu Wipfel, ohne ein Blatt zu knicken.
stachli|Stachli|gestein,normal|50,55,65,40|190|stachlon:24|Ahornwald|0.4|7|quad #8a6848 #ecd4a4 #43301f round - - - spikes 0.8|Rollt sich bei Gefahr zu einer harten Kugel.
stachlon|Stachlon|gestein,normal|75,85,95,55|70||Ahornwald|1.0|45|quad #6d5038 #d9b888 #2a1c12 round one - - spikes 1.2|Seine Stacheln sind hart wie Granit.
morchli|Morchli|pflanze,mystik|50,40,55,35|150|morcheline:26|Ahornwald|0.5|5|plant #d97434 #ffe7c4 #8a3570 - - - - spots 0.8|Riecht nach Waldboden und träumt in Farben.
morcheline|Morcheline|pflanze,mystik|80,75,85,50|60||Ahornwald|1.2|22|plant #a54078 #ffdcc0 #f2a032 - crown - - spots,glow 1.25|Ihre Sporen schenken ruhige Träume.
kuerbli|Kürbli|feuer,pflanze|50,55,50,45|140|kuerbisk:28|Ahornwald|0.5|12|blob #f5881a #ffc24a #3b7a28 - - leaf - mask 0.9|Leuchtet nachts von innen wie eine Laterne.
kuerbisk|Kürbisk|feuer,mystik|80,90,70,70|50||Ahornwald|1.4|30|ghost #e76a0e #ffd23c #47185a - two - bat mask,glow 1.35|Führt verirrte Wanderer nach Hause – meistens.
uhupi|Uhupi|luft,mystik|55,45,45,55|160|uhuron:27|Ahornwald (nachts)|0.4|4|bird #98694a #ecd6ac #452716 point - - feather - 0.8|Dreht den Kopf so weit, dass ihm selbst schwindlig wird.
uhuron|Uhuron|luft,mystik|85,75,70,80|55||Ahornwald|1.3|26|bird #66468a #dccdf4 #261645 point crown long feather - 1.3|Hüter alter Geschichten, die er nur flüsternd erzählt.
zappi|Zappi|elektro|40,50,35,90|180|zappolino:26|Donnerheide|0.4|3|quad #ffd924 #fff6c0 #33335a long - bolt - - 0.75|Lädt sich auf, indem es die Wangen aneinanderreibt.
zappolino|Zappolino|elektro|65,80,55,115|70||Donnerheide|1.0|19|quad #ffc000 #fff0a0 #262648 long - bolt - stripes,glow 1.15|Schneller als der Donner, der ihm folgt.
voltbock|Voltbock|elektro,normal|75,85,65,80|75||Donnerheide|1.4|60|quad #e9e2c4 #fff9e4 #2f86d8 point antlers fluffy - - 1.3|Zwischen seinen Hörnern knistern kleine Blitze.
funkling|Funkling|elektro,luft|45,55,40,90|150|gewittra:30|Donnerheide|0.4|2|bird #ffe23e #ffffff #2a68de - - bolt feather - 0.7|Funkt mit seinen Freunden über weite Strecken.
gewittra|Gewittra|elektro,luft|75,95,65,105|45||Donnerheide (Regen)|1.5|34|bird #3a59d4 #e8f0ff #ffd924 - two bolt feather mane 1.4|Reitet auf Gewitterfronten.
magnoxi|Magnoxi|elektro,gestein|55,60,90,30|130|magnotron:32|Donnerheide|0.7|55|golem #8a90aa #ccd0dc #ff5636 antenna - - - glow 0.85|Zieht Nägel, Münzen und Schlüssel an.
magnotron|Magnotron|elektro,gestein|80,100,120,45|45||Donnerheide|1.7|230|golem #5a6080 #a8aecb #ffcc1c antenna two - - glow,spikes 1.4|Ein wandelnder Magnet mit erstaunlich sanftem Gemüt.
sumpfli|Sumpfli|wasser,pflanze|60,45,55,40|200|morastor:26|Nebelmoor|0.5|9|biped #6d9a48 #dcea9e #355628 fin - - - spots 0.75|Quakt drei Töne, bevor es regnet.
morastor|Morastor|wasser,pflanze|105,80,85,45|60||Nebelmoor|1.6|130|blob #4c7838 #cad884 #8a5828 fin - fin - spots,spikes 1.45|Auf seinem Rücken wachsen Moose und kleine Blumen.
spukli|Spukli|mystik|40,55,30,80|150|spukella:29|Nebelmoor|0.6|1|ghost #7a58da #dacaff #ffb446 - - - - mask 0.8|Erschreckt gern – und erschrickt dann selbst.
spukella|Spukella|mystik|65,90,60,105|50||Nebelmoor|1.4|2|ghost #48288a #baa2ff #ff78b6 - crown - - mask,glow 1.3|Ihr Lied lässt den Nebel tanzen.
irrnatter|Irrnatter|mystik,pflanze|65,70,60,75|100||Nebelmoor|1.8|21|serpent #528a66 #dcecb4 #8c36c2 - two - - stripes 1.15|Ihr Blick macht Wanderer schläfrig.
libellix|Libellix|luft,wasser|55,65,50,110|120||Nebelmoor|0.8|4|bug #2ec6c6 #e2fff8 #24468a antenna - long bug stripes 0.95|Steht in der Luft wie ein Edelstein.
schlammo|Schlammo|wasser,gestein|70,60,60,25|170||Nebelmoor|0.7|35|blob #8a684e #c4a482 #432b1c round - - - spots 1|Liebt Schlammbäder über alles.
palmino|Palmino|pflanze|65,55,65,45|140||Palmeninsel|1.1|33|plant #c89c5c #f2deb0 #329a36 leaf - leaf - - 1.1|Schläft stehend und wird oft für eine Palme gehalten.
papagi|Papagi|luft,normal|45,55,40,75|200|papagrande:26|Palmeninsel|0.4|1|bird #ea3434 #ffd434 #2586ea - crown long feather - 0.7|Plappert jedes Wort nach – am liebsten die peinlichen.
papagrande|Papagrande|luft,normal|75,85,65,95|70||Palmeninsel|1.1|12|bird #26a846 #ffe246 #ea2668 - crown long feather mane 1.25|Sein Federkleid hat jede Farbe der Insel.
korallix|Korallix|wasser,gestein|55,70,90,30|150||Palmeninsel|0.6|24|crab #ff748a #ffd2c8 #2ec6be - antlers - - - 0.95|Trägt ein kleines Riff auf dem Rücken.
delfi|Delfi|wasser|55,50,45,85|160|delfurio:32|Inseln & Meer|0.9|26|fish #66bef0 #eaf8ff #2466c0 fin - fin - - 1|Springt neben Booten her und lacht dabei.
delfurio|Delfurio|wasser,luft|85,85,65,105|45||Lagunenriff|2.1|120|fish #2676d8 #daf0ff #ffc632 fin one fin feather - 1.55|Kann für Sekunden über das Meer gleiten.
sternli|Sternli|wasser,mystik|50,50,60,55|170||Inseln|0.4|3|blob #ffae34 #ffeab4 #e8569a point - - - glow,spots 0.75|Fällt in klaren Nächten vom Himmel, sagt man.
kokoko|Kokoko|pflanze,normal|60,65,70,35|180||Palmeninsel|0.5|14|biped #7a4828 #f8f0e0 #348a34 leaf - - - mask 0.85|Klopft auf seinen Bauch wie auf eine Trommel.
glutkaefer|Glutkäfer|feuer,luft|50,65,55,65|140|pyrokaefer:34|Aschekegel|0.5|6|bug #ea481c #ffb23c #24242a antenna one - bug glow 0.8|Sein Panzer glimmt wie frische Kohle.
pyrokaefer|Pyrokäfer|feuer,luft|75,100,80,85|45||Aschekegel|1.3|38|bug #b42810 #ff7e1c #ffd23c antenna two flame bug glow,spikes 1.3|Seine Flügel fächeln die Lava an.
salamo|Salamo|feuer|45,60,45,65|170|salamagma:32|Aschekegel & Glutberg|0.6|8|quad #ea682a #ffd28c #86180e - - flame - spots 0.85|Wärmt sich in heißen Quellen und niest Funken.
salamagma|Salamagma|feuer,gestein|80,100,85,70|45||Aschekegel|1.5|96|quad #a62e18 #ffa23c #24161a - two flame - spikes,glow 1.35|Wo es läuft, dampft der Boden.
aschling|Aschling|feuer,gestein|50,60,70,30|150||Aschekegel & Glutberg|0.7|48|golem #564644 #8a7a70 #ff6614 - one - - glow 0.85|Ein Häufchen Asche mit heißem Herzen.
sandviper|Sandviper|gestein,normal|55,75,55,75|120||Wüste & Canyon|1.4|11|serpent #dab262 #f8eaba #8a5a1e - one - - stripes 1.05|Liegt so still im Sand, dass man drübersteigt.
skaraba|Skaraba|gestein,mystik|65,60,95,45|110||Wüste & Canyon|0.5|17|bug #22888a #dab23e #ffe26c antenna one - - glow 0.95|Rollt goldene Sandkugeln vor sich her.
fenni|Fenni|normal,feuer|40,55,40,90|190||Goldsand-Wüste|0.4|2|quad #eac27a #fff4da #c6682a long - fluffy - - 0.8|Mit den großen Ohren hört es Käfer unter dem Sand.
blumli|Blümli|pflanze|45,40,50,40|220|blumina:20|Wiesen|0.3|1|plant #78cc58 #fff0c0 #ff76be - - - - - 0.65|Wendet sich immer zur Sonne.
blumina|Blümina|pflanze,mystik|70,70,75,60|80||Wiesen|0.9|9|plant #46a846 #ffe8f0 #ff4498 leaf crown - - glow 1.05|Ihr Duft heilt schlechte Laune.
hamsti|Hamsti|normal|55,45,40,60|230|hamstaro:20|Wiesen & Ahornwald|0.3|2|biped #eaaa60 #fff0da #b66e38 round - curl - - 0.65|Passt angeblich zwanzig Beeren in die Backen.
hamstaro|Hamstaro|normal|85,80,65,75|90||Wiesen|0.9|30|biped #d08634 #ffeac2 #86461c round - curl - mane 1.1|Teilt seinen Vorrat nur mit echten Freunden.
quaxi|Quaxi|wasser|50,50,45,55|210|quaxor:24|Spiegelsee & Flüsse|0.3|2|biped #44c8a0 #eafff0 #267a5e round - - - spots 0.65|Übt jeden Morgen seinen Sprung.
quaxor|Quaxor|wasser,normal|85,80,70,65|75||Spiegelsee|1.2|44|biped #249a7e #d8f8e8 #ffb23c round two - - - 1.2|Sein Quaken hört man bis ins Dorf.
lumifi|Lumifi|wasser,elektro|55,60,45,60|130||See & Meer|0.5|6|fish #264698 #8ac8ff #ffe23e antenna - fin - glow 0.85|Lockt mit seiner Lampe Neugierige an.
gipfelgeiss|Gipfelgeiß|gestein,normal|75,80,75,70|100||Nebelgipfel|1.2|58|quad #dad2c2 #f8f4ec #665646 point two curl - - 1.2|Klettert dort, wo sonst nur Wolken sind.
aurorix|Aurorix|eis,luft|100,105,90,110|3||Frostland – Eisthron|2.6|180|bird #9ceeff #ffffff #aa74ff - crown long crystal mane,glow 1.9|Legende. Seine Schwingen malen das Polarlicht.
ahornkoenig|Ahornkönig|pflanze,mystik|120,100,100,70|4||Ahornwald – Königslichtung|2.8|320|quad #c4561a #ffe2a2 #e8261a point antlers leaf - mane,glow 1.85|Legende. Mit jedem Schritt wechselt der Wald die Farbe.
voltaris|Voltaris|elektro,luft|95,115,80,125|3||Donnerheide – Sturmfels|2.7|160|bird #ffcc0a #fff8d2 #2636d4 - two bolt feather spikes,glow 1.9|Legende. Wo er landet, schlägt der Blitz ein.
nebulon|Nebulon|mystik|110,110,100,90|3||Nebelmoor – Geisterkreis|2.5|12|ghost #362866 #9886e0 #72ffd0 - antlers - bat mask,glow 1.85|Legende. Niemand hat je sein ganzes Gesicht gesehen.
leviathor|Leviathor|wasser|130,115,100,80|4||Lagunenriff|6.5|540|serpent #1656c4 #b6e8ff #ffd23c fin crown fin - spikes,glow 2|Legende. Die Gezeiten folgen seinem Atem.
magmarex|Magmarex|feuer,gestein|115,120,110,65|4||Aschekegel – Glutthron|3.1|610|golem #38282a #76483a #ff560c - two flame bat spikes,glow 1.9|Legende. Sein Herz ist ein kleiner Vulkan.
lunaris|Lunaris|mystik,normal|100,100,90,105|3||Mondturm (nachts)|1.9|75|quad #26265a #dadaff #ffe26c long crown fluffy crystal mane,glow 1.75|Legende. Erscheint nur, wenn der Mond zusieht.
`;

const LEGENDS = new Set(["aurorix", "ahornkoenig", "voltaris", "nebulon", "leviathor", "magmarex", "lunaris"]);

// Learnsets follow the types: [weak, middle, strong] per element.
const BY_TYPE: Record<ElementType, [string, string, string]> = {
  normal: ["kratzer", "biss", "kopfnuss"],
  feuer: ["glutfunke", "flammenwirbel", "inferno"],
  wasser: ["blubberstrahl", "wellenschlag", "sturmflut"],
  pflanze: ["rankenhieb", "blattklinge", "bluetensturm"],
  elektro: ["funkenschlag", "blitzball", "donnerkrone"],
  gestein: ["kieselwurf", "felssturz", "bergzorn"],
  luft: ["windstoss", "fluegelhieb", "wirbelsturm"],
  eis: ["frosthauch", "eiszapfen", "schneesturm"],
  mystik: ["geisterlicht", "sternenregen", "sternenregen"],
};
const STATUS_MOVE: Partial<Record<ElementType, string>> = { mystik: "traumstaub", pflanze: "sonnenkraft", gestein: "panzern", feuer: "anfeuern" };

function learnset(types: ElementType[]): [number, string][] {
  const [a, b = "normal" as ElementType] = types;
  const second = BY_TYPE[b];
  const list: [number, string][] = [
    [1, "rempler"],
    [1, BY_TYPE[a][0]],
    [7, b === "normal" ? "flitzer" : second[0]],
    [12, STATUS_MOVE[a] ?? "glitzerschrei"],
    [17, BY_TYPE[a][1]],
    [23, second[1]],
    [31, BY_TYPE[a][2]],
    [39, b === a ? "kopfnuss" : second[2]],
  ];
  return list.filter(([, move], i) => list.findIndex(([, m]) => m === move) === i);
}

export const FORMS: Record<string, Form> = {};

const hex = (v: string) => parseInt(v.slice(1), 16);
const evolvedFrom: Record<string, string> = {};

export function buildMoreSpecies(firstDex: number): Species[] {
  const rows = ROWS.trim().split("\n").map((row) => row.split("|"));
  for (const [id, name, , , , evo] of rows) if (evo) evolvedFrom[evo.split(":")[0]] = name || id;
  return rows.map(([id, name, typeList, stats, catchRate, evo, habitat, height, weight, form, description], i) => {
    const types = typeList.split(",") as ElementType[];
    const [hp, atk, def, spd] = stats.split(",").map(Number);
    const [plan, main, belly, accent, ears, horns, tail, wings, extras, scale] = form.split(" ");
    FORMS[id] = {
      plan,
      colors: [hex(main), hex(belly), hex(accent)],
      ears,
      horns,
      tail,
      wings,
      extras: extras === "-" ? [] : extras.split(","),
      scale: Number(scale),
    };
    const [evoId, evoLevel] = evo ? evo.split(":") : [];
    const legendary = LEGENDS.has(id);
    return {
      id,
      dex: firstDex + i,
      name,
      types,
      base: { hp, atk, def, spd },
      xpYield: Math.round((hp + atk + def + spd) * (legendary ? 0.7 : evolvedFrom[id] ? 0.5 : 0.28)),
      catchRate: Number(catchRate),
      evolvesTo: evoId ? { id: evoId, level: Number(evoLevel) } : undefined,
      learnset: learnset(types),
      description,
      habitat: evolvedFrom[id] ? `Entwickelt sich aus ${evolvedFrom[id]}` : habitat,
      height: Number(height),
      weight: Number(weight),
      color: main,
      legendary: legendary || undefined,
      flying: plan === "ghost" || plan === "fish" || wings === "feather" || wings === "bug" || undefined,
    };
  });
}

// "species:weight:minLevel-maxLevel[:day|night|rain]"
const spawns = (list: string): SpawnEntry[] =>
  list.split(" ").map((entry) => {
    const [species, weight, levels, when] = entry.split(":");
    const [min, max] = levels.split("-").map(Number);
    return { species, weight: Number(weight), min, max, when: when as SpawnEntry["when"] };
  });

export const MORE_SPAWNS: Partial<Record<BiomeId, SpawnEntry[]>> = {
  snow: spawns("schneebali:20:22-28 flockfuchs:16:22-28 robbi:12:22-28 gletschling:12:24-30 schneehops:20:22-27 zottli:6:26-32 frostino:10:22-28 pingolino:10:20-26 eisbrumm:3:29-33 walrossa:3:31-34 polarion:3:31-35:night"),
  autumn: spawns("eichli:22:13-19 stachli:18:14-20 morchli:14:16-22 kuerbli:12:16-22 hamsti:12:12-18 pilzo:10:14-19 uhupi:18:18-24:night uhupi:4:17-21:day eichkater:4:23-27 kuerbisk:4:29-32:night stachlon:3:25-28"),
  heath: spawns("zappi:20:19-25 funkling:16:20-26 voltbock:10:24-30 magnoxi:12:24-30 voltigel:14:19-25 blitzigel:5:26-30 fenni:8:19-24 gewittra:14:31-35:rain zappolino:3:27-31"),
  swamp: spawns("sumpfli:20:18-24 schlammo:14:18-24 spukli:22:20-26:night spukli:5:20-24:day irrnatter:10:22-28 libellix:14:20-26:day irrlumi:10:19-24:night morastor:3:27-31 spukella:3:30-33:night"),
  island: spawns("papagi:20:18-24 palmino:14:20-26 korallix:12:20-26 delfi:14:20-26 sternli:10:19-25:night kokoko:14:18-24 tintling:8:18-23 krabbix:10:17-22 papagrande:3:27-30"),
  ash: spawns("glutkaefer:18:28-34 salamo:18:26-31 aschling:16:28-33 magmolch:10:28-33 flammi:2:25-28 pyrokaefer:3:35-38 salamagma:3:34-37"),
  meadow: spawns("blumli:10:3-8:day hamsti:12:3-8"),
  forest: spawns("blumli:4:6-10:day morchli:4:8-12 eichli:6:7-11"),
  lake: spawns("quaxi:16:6-12 lumifi:6:8-13:night"),
  river: spawns("quaxi:12:5-11"),
  mountain: spawns("gipfelgeiss:10:18-24 zottli:4:22-26"),
  desert: spawns("sandviper:10:15-20 skaraba:8:15-20 fenni:14:14-19"),
  canyon: spawns("sandviper:12:16-21 skaraba:10:16-22"),
  coast: spawns("delfi:5:8-13 korallix:5:8-13"),
  sea: spawns("delfi:10:10-16 lumifi:8:10-16"),
  volcano: spawns("salamo:8:20-25 aschling:10:20-25"),
};
