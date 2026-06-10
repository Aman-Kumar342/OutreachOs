import { Injectable } from "@nestjs/common";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { AtlasConfigService } from "../config/config.service";

@Injectable()
export class AuthService {
  private readonly serviceClient: SupabaseClient;

  constructor(private readonly config: AtlasConfigService) {
    this.serviceClient = createClient(
      config.supabaseUrl,
      config.supabaseServiceRoleKey,
    );
  }

  /** Service-role client — bypasses RLS. For webhooks and worker operations. */
  getServiceClient(): SupabaseClient {
    return this.serviceClient;
  }

  /** User-scoped client — respects RLS. For verifying user JWT. */
  createUserClient(jwt: string): SupabaseClient {
    return createClient(this.config.supabaseUrl, this.config.supabaseAnonKey, {
      global: { headers: { Authorization: `Bearer ${jwt}` } },
    });
  }

  /**
   * Verify a Supabase JWT and return the user. Uses the anon key + user's
   * token so Supabase validates the signature.
   */
  async verifyToken(jwt: string) {
    const client = this.createUserClient(jwt);
    const { data: { user }, error } = await client.auth.getUser();
    if (error || !user) return null;
    return user;
  }

  /** Resolve org membership for a user. Returns the first org (multi-org is post-v1). */
  async resolveOrg(userId: string): Promise<{ orgId: string; role: string } | null> {
    const { data } = await this.serviceClient
      .from("organization_members")
      .select("organization_id, role")
      .eq("user_id", userId)
      .limit(1);
    const m = data?.[0];
    if (!m) return null;
    return { orgId: m.organization_id, role: m.role };
  }
}
