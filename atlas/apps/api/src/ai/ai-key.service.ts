import { Global, Inject, Injectable, Module } from "@nestjs/common";
import { DRIZZLE } from "../drizzle/drizzle.constants";
import type { Db } from "@atlas/db";
import { CredentialStore } from "@atlas/connectors";
import { AtlasConfigService } from "../config/config.service";

/**
 * Resolves the AI provider (NVIDIA NIM) API key for an org. Prefers the per-org credential
 * entered in Settings → Connectors (encrypted in connector_credentials); falls back to the
 * NVIDIA_API_KEY env var only if no credential is stored. Cached briefly to avoid hot DB hits.
 */
@Injectable()
export class AiKeyService {
  private readonly credStore: CredentialStore;
  private readonly cache = new Map<string, { at: number; key: string | null }>();

  constructor(@Inject(DRIZZLE) db: Db, private readonly config: AtlasConfigService) {
    this.credStore = new CredentialStore({ db, encKey: config.encKey });
  }

  get baseUrl(): string {
    return this.config.aiBaseUrl;
  }

  /** The NVIDIA key for this org (per-org credential first, then env fallback). */
  async resolveKey(orgId?: string): Promise<string | null> {
    if (orgId) {
      const c = this.cache.get(orgId);
      if (c && Date.now() - c.at < 60_000) return c.key || this.config.nvidiaApiKey || null;
      const cred = await this.credStore.load(orgId, "nvidia");
      const key = cred?.secret ?? null;
      this.cache.set(orgId, { at: Date.now(), key });
      if (key) return key;
    }
    return this.config.nvidiaApiKey || null; // treat blank env as unset
  }
}

@Global()
@Module({
  providers: [AiKeyService],
  exports: [AiKeyService],
})
export class AiModule {}
