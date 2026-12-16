// Design systems and component libraries a ticket can ask you to build with.
// Each one only pairs with the platforms it really covers. Platforms:
// 0 mobile, 1 website, 2 dashboard, 3 tablet, 4 kiosk, 5 smartwatch, 6 smart TV.
// llms and mcp are where an AI can read the library itself.
export type DesignSystem = {
  name: string;
  url: string;
  llms?: string;
  mcp?: string;
  platforms: number[];
};

export const SYSTEMS: DesignSystem[] = [
  { name: "Natuna Design", url: "natunadigilab.vercel.app", platforms: [0, 1, 2, 3, 4] },
  // GitLab's own system, built for web apps. Its llms.txt blocks AI readers.
  { name: "GitLab Pajamas", url: "design.gitlab.com", platforms: [1, 2] },
  {
    name: "Arc",
    url: "uiarc.dev",
    llms: "uiarc.dev/llms.txt",
    mcp: "https://uiarc.dev/api/mcp",
    platforms: [1, 2],
  },
  {
    // Has a React Native version too, so it also covers phones and tablets.
    name: "beUI",
    url: "beui.dev",
    llms: "beui.dev/llms.txt",
    mcp: "https://mcp.beui.dev/mcp",
    platforms: [0, 1, 2, 3],
  },
  { name: "Bencho", url: "bencho.dev", llms: "bencho.dev/llms.txt", platforms: [1, 2] },
  // The three below are React Native libraries, so they cover phones and tablets.
  { name: "HeroUI Native", url: "heroui.com/native", llms: "heroui.com/native/llms.txt", platforms: [0, 3] },
  { name: "gluestack-ui", url: "gluestack.io/ui", llms: "gluestack.io/llms.txt", platforms: [0, 1, 3] },
  { name: "Tamagui", url: "tamagui.dev", llms: "tamagui.dev/llms.txt", platforms: [0, 1, 3] },
];

// -1 = no system: design your own.
export const NO_SYSTEM = -1;

export const systemFits = (system: number, platform: number) =>
  system === NO_SYSTEM || (SYSTEMS[system]?.platforms.includes(platform) ?? false);

export type Scope = "shot" | "key" | "full";
export const SCOPES: Scope[] = ["shot", "key", "full"];

// What the options panel can ask for: a fixed system, a random one, or none.
export type SystemChoice = number | "random";
