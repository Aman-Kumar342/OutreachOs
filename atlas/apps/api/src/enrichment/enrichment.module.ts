import { Module } from "@nestjs/common";
import { EnrichmentService } from "./enrichment.service";
import { SiteExtractProvider } from "./providers/site-extract.provider";
import { PatternVerifyProvider } from "./providers/pattern-verify.provider";
import { OsintProvider } from "./providers/osint.provider";
import { HunterProvider } from "./providers/hunter.provider";
import { ProspeoProvider } from "./providers/prospeo.provider";
import { ApolloProvider } from "./providers/apollo.provider";
import { RocketReachProvider } from "./providers/rocketreach.provider";

@Module({
  providers: [
    EnrichmentService,
    SiteExtractProvider,
    PatternVerifyProvider,
    OsintProvider,
    HunterProvider,
    ProspeoProvider,
    ApolloProvider,
    RocketReachProvider,
  ],
  exports: [EnrichmentService],
})
export class EnrichmentModule {}
