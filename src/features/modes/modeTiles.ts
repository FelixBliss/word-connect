/**
 * Pure view-model for the mode selection screen.
 * Kept free of React and DOM so the playable/Coming Soon rules can be unit tested.
 */
export type PlayableModeId = "campaign" | "endless" | "daily" | "custom" | "random";
export type ModeTileId = PlayableModeId | "play-with-computer" | "play-with-friend";

export type ModeTile = {
  id: ModeTileId;
  title: string;
  caption: string;
  /** Only playable tiles can be selected. Coming Soon tiles are display-only. */
  playable: boolean;
  /** Campaign is the featured, full-width tile. */
  featured: boolean;
};

export type ModeTileInput = {
  campaignCompleted: number;
  campaignTotal: number;
  dailyDone: boolean;
  endlessBest?: number;
};

export function buildModeTiles(input: ModeTileInput): ModeTile[] {
  const campaignCaption = `${Math.min(input.campaignCompleted, input.campaignTotal)} of ${input.campaignTotal} levels`;
  return [
    { id: "campaign", title: "Campaign", caption: campaignCaption, playable: true, featured: true },
    {
      id: "endless",
      title: "Endless",
      caption: input.endlessBest ? `Best ${input.endlessBest}` : "How far can you go?",
      playable: true,
      featured: false,
    },
    { id: "daily", title: "Daily", caption: input.dailyDone ? "Done today" : "New today", playable: true, featured: false },
    { id: "custom", title: "Custom", caption: "You choose", playable: true, featured: false },
    { id: "random", title: "Random", caption: "Surprise me", playable: true, featured: false },
    { id: "play-with-computer", title: "Play with Computer", caption: "Coming soon", playable: false, featured: false },
    { id: "play-with-friend", title: "Play with Friend", caption: "Coming soon", playable: false, featured: false },
  ];
}

export const isPlayableMode = (id: ModeTileId): id is PlayableModeId =>
  id === "campaign" || id === "endless" || id === "daily" || id === "custom" || id === "random";
