import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.abdallahabbas.gold",
  appName: "عبدالله عباس",
  webDir: "dist/public",
  android: {
    // Allow the app to reach the live price APIs over HTTPS and to use
    // localStorage for alerts/history without a webserver.
    allowMixedContent: false,
    backgroundColor: "#0b0b0d",
  },
  server: {
    androidScheme: "https",
  },
};

export default config;
