import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.blissinnovation.wordconnect",
  appName: "Word Connect Letter Puzzle",
  webDir: "dist",
  android: {
    backgroundColor: "#10132d",
    allowMixedContent: false,
  },
};

export default config;
