/**
 * Pure view-model for the mode selection screen.
 * Kept free of React and DOM so playable/Coming Soon rules can be unit tested.
 */
export type PlayableModeId = "solo" | "timer" | "play-with-computer" | "play-with-friend" | "friend-link";
export type ModeTileId = PlayableModeId;

export type ModeTile = {
  id: ModeTileId;
  title: string;
  caption: string;
  playable: boolean;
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
    { id: "timer", title: "Timer", caption: "15 seconds per word", playable: true, featured: false },
    { id: "play-with-computer", title: "Play with Computer", caption: "Turn-based word battle", playable: true, featured: false },
    { id: "play-with-friend", title: "Play with Friend", caption: "Pass and play on one device", playable: true, featured: false },
    { id: "friend-link", title: "Friend Link", caption: "Share a named invitation link", playable: true, featured: false },
  ];
}

export const isPlayableMode = (id: ModeTileId): id is PlayableModeId =>
  id === "solo" || id === "timer" || id === "play-with-computer" || id === "play-with-friend" || id === "friend-link";
