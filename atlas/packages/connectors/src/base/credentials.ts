import { and, eq } from "drizzle-orm";
import { decrypt, encrypt } from "./crypto";
import type { ConnectorCreds } from "./types";

/**
 * Credential store backed by the connector_credentials table.
 * Receives a Drizzle instance and the master encryption key.
 *
 * Design notes:
 * - Secrets are decrypted at the moment of use (worker-side only).
 * - The web tier NEVER calls load() â€” it only stores/updates.
 * - meta (non-secret config like region, scopes) is stored as plain JSONB.
 */

export interface CredentialStoreOpts {
  /** Drizzle DB instance. */
  db: any; // typed as `any` to avoid circular dep on @atlas/db; callers pass Db
  /** Base64-encoded 32-byte master key from ATLAS_ENC_KEY. */
  encKey: string;
}

export class CredentialStore {
  private db: any;
  private key: string;

  constructor({ db, encKey }: CredentialStoreOpts) {
    this.db = db;
    this.key = encKey;
  }

  /** Encrypt + save (upsert) a connector credential for an org. */
  async save(
    orgId: string,
    connector: string,
    secret: string,
    meta: Record<string, unknown> = {},
    label?: string,
  ): Promise<void> {
    // Dynamic import avoids hard dep from connectors â†’ db at compile time.
    const { schema } = await import("@atlas/db");
    const encrypted = encrypt(secret, this.key);
    await this.db
      .insert(schema.connectorCredentials)
      .values({
        organizationId: orgId,
        connector: connector as any,
        label: label ?? connector,
        encryptedSecret: encrypted,
        meta,
        isActive: true,
      })
      .onConflictDoUpdate({
        target: [
          schema.connectorCredentials.organizationId,
          schema.connectorCredentials.connector,
          schema.connectorCredentials.label,
        ],
        set: { encryptedSecret: encrypted, meta, isActive: true },
      });
  }

  /** Decrypt and return the active credential for an org + connector. */
  async load(orgId: string, connector: string, label?: string): Promise<ConnectorCreds | null> {
    const { schema } = await import("@atlas/db");
    const conditions = [
      eq(schema.connectorCredentials.organizationId, orgId),
      eq(schema.connectorCredentials.connector, connector as any),
      eq(schema.connectorCredentials.isActive, true),
    ];
    if (label) {
      conditions.push(eq(schema.connectorCredentials.label, label));
    }
    const [row] = await this.db
      .select({
        encrypted: schema.connectorCredentials.encryptedSecret,
        meta: schema.connectorCredentials.meta,
      })
      .from(schema.connectorCredentials)
      .where(and(...conditions))
      .limit(1);
    if (!row) return null;
    return {
      secret: decrypt(row.encrypted, this.key),
      meta: (row.meta ?? {}) as Record<string, unknown>,
    };
  }

  /** Soft-disable a credential (for expired oauth / user revoke). */
  async deactivate(orgId: string, connector: string, label?: string): Promise<void> {
    const { schema } = await import("@atlas/db");
    const conditions = [
      eq(schema.connectorCredentials.organizationId, orgId),
      eq(schema.connectorCredentials.connector, connector as any),
    ];
    if (label) {
      conditions.push(eq(schema.connectorCredentials.label, label));
    }
    await this.db
      .update(schema.connectorCredentials)
      .set({ isActive: false })
      .where(and(...conditions));
  }
}
