// The eight arenas with their leaders and arena trainers, plus the people of the new towns.
import type { NpcDef } from "./npcs";

export interface Arena {
  badge: string;
  name: string;
  /** Centre of the battle court. */
  x: number;
  z: number;
  /** Direction from the hall towards the open front of the court. */
  face: number;
  color: number;
  leader: string;
  juniors: [string, string];
}

const arena = (badge: string, name: string, x: number, z: number, face: number, color: number, leader: string): Arena => ({
  badge,
  name,
  x,
  z,
  face,
  color,
  leader,
  juniors: [`${badge}_a`, `${badge}_b`],
});

export const ARENAS: Arena[] = [
  arena("wald", "Waldarena", -288, -8, 0, 0x3fae4a, "taro"),
  arena("welle", "Wellenarena", 18, 378, 0, 0x2f7fe0, "mika"),
  arena("sand", "Sandarena", 424, 26, 0, 0xc2903e, "ravi"),
  arena("frost", "Gipfelarena", 6, -346, -Math.PI / 2, 0x63c6e8, "yuki"),
  arena("blitz", "Blitzarena", 760, 146, 0, 0xeab512, "nova"),
  arena("nebel", "Nebelarena", -730, 318, 0, 0x7a4ad0, "luise"),
  arena("glut", "Glutarena", 436, 662, 0, 0xdf4a1e, "enzo"),
  arena("kristall", "Kristallarena", -180, -756, 0, 0x8fe3f5, "kira"),
];

/** Point relative to a court: `right` across it, `front` towards the open side. */
export function courtPoint(a: Arena, right: number, front: number) {
  const fx = Math.sin(a.face);
  const fz = Math.cos(a.face);
  return { x: a.x + fx * front + fz * right, z: a.z + fz * front - fx * right };
}

export const arenaOf = (npcId: string) => ARENAS.find((a) => a.leader === npcId || a.juniors.includes(npcId));

const skin = "#ffd9b8";
const team = (list: string) => list.split(" ").map((entry) => ({ species: entry.split(":")[0], level: Number(entry.split(":")[1]) }));

// Where each leader stands; the four older leaders move into their new arenas.
export const LEADER_SPOT = (a: Arena) => courtPoint(a, 0, -8);

const NEW_LEADERS: Record<string, Pick<NpcDef, "name" | "look" | "headwear" | "lines" | "team" | "reward" | "winLine">> = {
  nova: {
    name: "Blitzmeisterin Nova",
    look: { hair: "#ffe14a", jacket: "#2b2b52", cap: "#eab512", skin }, headwear: "cap",
    lines: ["Willkommen in der Blitzarena! Hier zählt jede Sekunde."],
    team: team("zappolino:29 voltbock:30 blitzigel:31 gewittra:33"), reward: 3200,
    winLine: "Du warst schneller als mein Donner. Nimm das Blitzsiegel!",
  },
  luise: {
    name: "Nebelhexe Luise",
    look: { hair: "#c8b8ff", jacket: "#48288a", cap: "#48288a", skin: "#f3d3c0" }, headwear: "hood",
    lines: ["Pssst … im Nebel hört man die Gedanken lauter."],
    team: team("eulina:32 irrnatter:33 morastor:34 spukella:36"), reward: 3800,
    winLine: "Der Nebel lichtet sich für dich. Das Nebelsiegel gehört dir.",
  },
  enzo: {
    name: "Schmied Enzo",
    look: { hair: "#3a1a12", jacket: "#9a3214", cap: "#2a2a2a", skin: "#c98f62" }, headwear: "none",
    lines: ["Heiß hier? Warte, bis mein Team loslegt!"],
    team: team("magmolch:37 kuerbisk:38 pyrokaefer:39 salamagma:41"), reward: 4600,
    winLine: "Du hast die Hitze ausgehalten. Das Glutsiegel ist deins!",
  },
  kira: {
    name: "Eismeisterin Kira",
    look: { hair: "#e9f6ff", jacket: "#5ab8e0", cap: "#ffffff", skin }, headwear: "hood",
    lines: ["Nur wer einen kühlen Kopf behält, besiegt das Eis."],
    team: team("walrossa:41 polarion:42 eisbrumm:43 gletschgor:45"), reward: 6000,
    winLine: "Unglaublich! Mit dem Kristallsiegel bist du bei den Besten.",
  },
};

const JUNIORS: Record<string, [string, string, string, string]> = {
  wald: ["Gärtnerin Lene", "pilzo:8 sprossi:8", "Pfadfinder Nils", "muemmel:8 bambu:9"],
  welle: ["Matrose Fiete", "krabbix:11 tintling:11", "Taucherin Pia", "quallina:12 blubbi:12"],
  sand: ["Wanderer Omar", "sandino:14 fenni:14", "Gräberin Suna", "sandviper:15 kiesel:15"],
  frost: ["Skiläufer Jan", "flocki:17 schneehops:18", "Bergführerin Resi", "gipfelgeiss:19 schwingo:19"],
  blitz: ["Technikerin Ada", "zappi:25 magnoxi:26", "Funker Leo", "funkling:26 voltigel:26"],
  nebel: ["Moorführer Bodo", "sumpfli:28 schlammo:28", "Träumerin Ina", "spukli:28 irrlumi:29"],
  glut: ["Heizer Rudi", "salamo:32 aschling:33", "Vulkanforscherin Vea", "glutkaefer:33 magmolch:34"],
  kristall: ["Iglubauer Sven", "schneebali:36 robbi:37", "Schlittenfahrerin Mia", "flockfuchs:37 gletschling:38"],
};

const TOWNS: { id: string; name: string; x: number; z: number; healer: string; shop: string }[] = [
  { id: "ahornweiler", name: "Ahornweiler", x: -720, z: -60, healer: "Heilerin Runa", shop: "Händler Aron" },
  { id: "voltheim", name: "Voltheim", x: 760, z: 184, healer: "Heiler Milo", shop: "Händlerin Tesla" },
  { id: "nebelbrueck", name: "Nebelbrück", x: -730, z: 346, healer: "Heilerin Mora", shop: "Händler Quirin" },
  { id: "frostdorf", name: "Frostdorf", x: -180, z: -737, healer: "Heiler Nuka", shop: "Händlerin Sila" },
  { id: "palmendorf", name: "Palmendorf", x: -420, z: 650, healer: "Heilerin Leilani", shop: "Händler Koa" },
];

export function arenaPeople(): NpcDef[] {
  const people: NpcDef[] = [];
  for (const a of ARENAS) {
    const leader = NEW_LEADERS[a.leader];
    if (leader) {
      const p = LEADER_SPOT(a);
      people.push({ id: a.leader, role: "trainer", x: p.x, z: p.z, facing: a.face, badge: a.badge, ...leader });
    }
    const [nameA, teamA, nameB, teamB] = JUNIORS[a.badge];
    [[nameA, teamA], [nameB, teamB]].forEach(([name, list], i) => {
      const p = courtPoint(a, i ? 5.5 : -5.5, 5);
      people.push({
        id: a.juniors[i], name, role: "trainer", x: p.x, z: p.z, facing: a.face,
        look: { hair: i ? "#6a4a2a" : "#2b2b35", jacket: `#${a.color.toString(16).padStart(6, "0")}`, cap: "#ffffff", skin },
        headwear: i ? "cap" : "none",
        lines: [`Erst kommst du an mir vorbei! Willkommen in der ${a.name}.`],
        team: team(list), reward: 200 + team(list)[0].level * 25,
        winLine: "Stark! Die Arenaleitung wartet schon auf dich.",
      });
    });
  }
  for (const town of TOWNS) {
    people.push({
      id: `healer_${town.id}`, name: town.healer, role: "healer", x: town.x - 9, z: town.z + 3, facing: 0.3,
      look: { hair: "#e86f9a", jacket: "#ffb3c7", cap: "#ffffff", skin }, headwear: "hood",
      lines: [`Willkommen in ${town.name}! Ruh dich kurz aus.`],
    });
    people.push({
      id: `shop_${town.id}`, name: town.shop, role: "shop", x: town.x + 9, z: town.z + 3, facing: -0.3,
      look: { hair: "#2b2b35", jacket: "#2f86f6", cap: "#1d4ed8", skin: "#f1c49b" }, headwear: "cap",
      lines: ["Alles für deine Reise!"],
    });
  }
  return people;
}
