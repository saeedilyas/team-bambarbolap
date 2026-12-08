// Team content shown on the site. Edit here; pages read from these lists.
export const TEAM_NAME = "Team Bambarbola";
export const TEAM_WORD = "BAMBARBOLA";
export const DISCORD = { name: "Pixel Palace", url: "https://discord.gg/Tu4hrMVK" };

export type Game = {
  name: string;
  genre: string;
  description: string;
  mostPlayed: boolean;
  image: string;
};

export const games: Game[] = [
  {
    name: "Counter-Strike 2",
    genre: "Tactical shooter",
    description: "Our home ground. Five-stack premier nights, scrims and endless retakes.",
    mostPlayed: true,
    image: "https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/730/header.jpg",
  },
  {
    name: "Rob Run",
    genre: "Runner",
    description: "The game we open when the server is full. High scores are a matter of honour.",
    mostPlayed: true,
    image:
      "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/4262460/db8e0cf43c9475b96fb9446b4908de79fcb9f619/header.jpg?t=1795595062",
  },
  {
    name: "Valorant",
    genre: "Tactical shooter",
    description: "For the nights we want abilities with our aim duels.",
    mostPlayed: false,
    image: "/images/valorant-card.jpg",
  },
  {
    name: "PUBG",
    genre: "Battle royale",
    description: "Squad drops, long rotations and the occasional chicken dinner.",
    mostPlayed: false,
    image: "https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/578080/header.jpg",
  },
  {
    name: "Fortnite",
    genre: "Battle royale",
    description: "Quick, loud and chaotic warm-up sessions.",
    mostPlayed: false,
    image: "/images/fortnite-card.jpg",
  },
  {
    name: "Rocket League",
    genre: "Sports",
    description: "Three-versus-three car football between serious matches.",
    mostPlayed: false,
    image: "https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/252950/header.jpg",
  },
];

export type MemberStatus = "in-game" | "voice" | "online" | "offline";

export type RecentGameSession = {
  game: string;
  recentHours: number; // Hours played in the last 14 days
  totalHours: number; // All-time tracked hours
  lastPlayed: string;
  rankOrStat?: string | undefined;
  iconUrl?: string | undefined;
};

export type Member = {
  name: string;
  slug: string;
  role?: string | undefined;
  mainGame?: string | undefined;
  discordHandle?: string | undefined;
  steamUrl?: string | undefined;
  quote?: string | undefined;
  status: MemberStatus;
  currentActivity?: string | undefined;
  recentGames: RecentGameSession[];
};

export function toMemberSlug(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function createMember(
  name: string,
  overrides: Partial<Omit<Member, "name" | "slug">> = {},
): Member {
  return {
    name,
    slug: toMemberSlug(name),
    status: "offline",
    recentGames: [],
    ...overrides,
  };
}

// Names exactly as the owner wrote them; add role, mainGame, discordHandle, or steamUrl when known.
export const members: Member[] = [
  createMember("swaka"),
  createMember("Hadi"),
  createMember("CoRneTTo"),
  createMember("Mockery"),
  createMember("Gngr"),
  createMember("Kavysh"),
  createMember("crack shot"),
  createMember("Toast"),
  createMember("Beast"),
  createMember("Eternity"),
  createMember("Ice Bear"),
  createMember("InFiNiTy"),
  createMember("Sameer"),
  createMember("ackman"),
  createMember("Saeeddd"),
  createMember("Foxcey"),
  createMember("Stormyyy"),
  createMember("DelpaNNN"),
  createMember("Abdul Basit"),
  createMember("Ash"),
  createMember("Hash"),
  createMember("Anas"),
  createMember("Target"),
  createMember("Skiller"),
  createMember("MazRRRR"),
  createMember("Khrystal"),
  createMember("Incredible"),
  createMember("DeeeJayyyy*"),
  createMember("Bravo!"),
  createMember("s1LLa~"),
  createMember("xAPx"),
  createMember("Broken"),
  createMember("chemistryadmirer"),
];

export function getMemberBySlug(slug: string): Member | undefined {
  return members.find((m) => m.slug === slug);
}

export function getTotalRecentHours(member: Pick<Member, "recentGames">): number {
  return Number(member.recentGames.reduce((sum, g) => sum + g.recentHours, 0).toFixed(1));
}

export function getTotalAllTimeHours(member: Pick<Member, "recentGames">): number {
  return Math.round(member.recentGames.reduce((sum, g) => sum + g.totalHours, 0));
}

export function getGameCrewStats(gameName: string) {
  let recentHours = 0;
  let totalHours = 0;
  let activePlayers = 0;
  for (const m of members) {
    const entry = m.recentGames.find((g) => g.game === gameName);
    if (entry) {
      recentHours += entry.recentHours;
      totalHours += entry.totalHours;
      if (entry.recentHours >= 1) activePlayers += 1;
    }
  }
  return {
    recentHours: Number(recentHours.toFixed(1)),
    totalHours: Math.round(totalHours),
    activePlayers,
  };
}

export const mainGameOptions = [...games.map((g) => g.name), "Other"];
