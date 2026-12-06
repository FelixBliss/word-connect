/**
 * Pure view-model for the mode selection screen.
 * Kept free of React and DOM so the playable/Coming Soon rules can be unit tested.
 */
export type PlayableModeId = "solo" | "random";
export type ModeTileId = PlayableModeId | "play-with-computer" | "play-with-friend";

export type ModeTile = {
  id: ModeTileId;
  title: string;
  caption: string;
  /** Only playable tiles can be selected. Coming Soon tiles are display-only. */
  playable: boolean;
  /** Solo is the featured, full-width tile. */
  featured: boolean;
};

export type ModeTileInput = {
  campaignCompleted: number;
  campaignTotal: number;
};

export function buildModeTiles(input: ModeTileInput): ModeTile[] {
  const soloCaption = `${Math.min(input.campaignCompleted, input.campaignTotal)} of ${input.campaignTotal} levels`;
  return [
    { id: "solo", title: "Solo", caption: soloCaption, playable: true, featured: true },
    { id: "random", title: "Random", caption: "Surprise me", playable: true, featured: false },
    { id: "play-with-computer", title: "Play with Computer", caption: "Coming soon", playable: false, featured: false },
    { id: "play-with-friend", title: "Play with Friend", caption: "Coming soon", playable: false, featured: false },
  ];
}

export const isPlayableMode = (id: ModeTileId): id is PlayableModeId => id === "solo" || id === "random";
