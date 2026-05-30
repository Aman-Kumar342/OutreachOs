// Weekly LinkedIn content refresh: scrape last 7 days -> analyze -> 14 drafts.
//   npm run linkedin:refresh
import { runRefresh } from "./lib/refresh.mjs";

await runRefresh({
  platform: "LinkedIn",
  scrape: "scripts/linkedin_scrape.mjs",
  analyze: "scripts/linkedin_analyze.mjs",
  generate: "scripts/linkedin_generate.mjs",
});
