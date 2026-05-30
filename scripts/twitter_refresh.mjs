// Weekly Twitter content refresh: scrape last 7 days -> analyze -> 14 drafts.
//   npm run twitter:refresh
import { runRefresh } from "./lib/refresh.mjs";

await runRefresh({
  platform: "Twitter",
  scrape: "scripts/twitter_scrape.mjs",
  analyze: "scripts/twitter_analyze.mjs",
  generate: "scripts/twitter_generate.mjs",
});
