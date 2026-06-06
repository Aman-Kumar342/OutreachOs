/**
 * Source-specific Apify actor input builder.
 *
 * Each discovery source (Google Maps, Apollo, web search, social) expects a
 * completely different actor input shape. This maps the planner's normalized
 * query + filters into the correct input per source, so one discover handler
 * can drive many actors.
 */

export interface BuildInputOpts {
  source: string;
  query: string;
  countries?: string[];
  /** Planner filters: titles, minEmployees, revenueBand, intentKeywords, signals, apolloUrl... */
  filters?: Record<string, any>;
  /** Actor's registry defaultInput (merged under our overrides). */
  defaultInput?: Record<string, any>;
  /** Max records to pull (cost control). */
  maxItems?: number;
}

export function buildActorInput(opts: BuildInputOpts): Record<string, any> {
  const { source, query, countries = [], filters = {}, defaultInput = {}, maxItems = 100 } = opts;
  const country = countries[0];

  switch (source) {
    // ---- Local businesses (Google Maps) ----
    case "google_maps":
      return {
        ...defaultInput,
        searchStringsArray: [query],
        maxCrawledPlacesPerSearch: defaultInput.maxCrawledPlacesPerSearch ?? maxItems,
        language: defaultInput.language ?? "en",
      };

    // ---- Web search (Google SERP scraper) ----
    // Best general-purpose source for intent queries: "companies hiring AI engineers",
    // "D2C brands using outdated support", etc. Returns organic results we extract.
    case "web_search": {
      // Fold intent keywords into the query for richer SERP targeting.
      const kw = (filters.intentKeywords ?? []).slice(0, 3).join(" ");
      const signals = (filters.buyingSignals ?? []).slice(0, 1).join(" ");
      const enriched = [query, kw, signals].filter(Boolean).join(" ");
      return {
        ...defaultInput,
        queries: enriched,
        maxPagesPerQuery: defaultInput.maxPagesPerQuery ?? 2,
        resultsPerPage: defaultInput.resultsPerPage ?? 20,
        countryCode: country?.toLowerCase() ?? "us",
        languageCode: "en",
      };
    }

    // ---- Apollo (company + people database) ----
    // Preferred: an Apollo.io saved-search URL (most reliable). If the planner /
    // user supplies one in filters.apolloUrl, use it verbatim. Otherwise build a
    // best-effort param input (actor-dependent) from the structured filters.
    case "apollo": {
      if (filters.apolloUrl) {
        return { ...defaultInput, url: filters.apolloUrl, totalRecords: maxItems };
      }
      return {
        ...defaultInput,
        // Common param names across Apollo scrapers — harmless if ignored.
        searchUrl: filters.apolloUrl,
        jobTitles: filters.titles ?? [],
        personTitles: filters.titles ?? [],
        organizationKeywords: filters.intentKeywords ?? [query],
        qKeywords: query,
        employeeRanges: employeeRange(filters.minEmployees, filters.maxEmployees),
        organizationNumEmployeesRanges: employeeRange(filters.minEmployees, filters.maxEmployees),
        locations: countries,
        totalRecords: maxItems,
        maxItems,
      };
    }

    // ---- Social (Twitter/X) ----
    case "twitter":
      return { ...defaultInput, searchTerms: [query], maxItems };

    // ---- LinkedIn (people/company) ----
    case "linkedin":
      return {
        ...defaultInput,
        searchQuery: query,
        titles: filters.titles ?? [],
        keywords: filters.intentKeywords ?? [],
        maxItems,
      };

    default:
      return { ...defaultInput, searchStringsArray: [query], maxItems };
  }
}

/** Apollo-style employee range buckets from a min/max. */
function employeeRange(min?: number, max?: number): string[] {
  const buckets = ["1,10", "11,20", "21,50", "51,100", "101,200", "201,500", "501,1000", "1001,2000", "2001,5000", "5001,10000", "10001"];
  if (min == null && max == null) return [];
  return buckets.filter((b) => {
    const [lo, hi] = b.split(",").map(Number);
    const high = hi ?? Infinity;
    if (min != null && high < min) return false;
    if (max != null && lo > max) return false;
    return true;
  });
}
