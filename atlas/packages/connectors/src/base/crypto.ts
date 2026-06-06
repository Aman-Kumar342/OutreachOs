import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

const ALGO = "aes-256-gcm";
const IV_LEN = 12;
const TAG_LEN = 16;

/**
 * Envelope encryption for connector secrets stored in connector_credentials.
 * Uses AES-256-GCM with a 12-byte random IV prepended to the ciphertext,
 * followed by the 16-byte auth tag.
 *
 * Wire format: [IV (12)] [ciphertext (N)] [tag (16)]
 *
 * The master key comes from ATLAS_ENC_KEY (base64, 32 bytes).
 */

function masterKey(envKey: string): Buffer {
  const buf = Buffer.from(envKey, "base64");
  if (buf.length !== 32) {
    throw new Error(`ATLAS_ENC_KEY must decode to 32 bytes, got ${buf.length}`);
  }
  return buf;
}

export function encrypt(plaintext: string, key: string): Buffer {
  const mk = masterKey(key);
  const iv = randomBytes(IV_LEN);
  const cipher = createCipheriv(ALGO, mk, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, encrypted, tag]);
}

export function decrypt(blob: Buffer, key: string): string {
  const mk = masterKey(key);
  if (blob.length < IV_LEN + TAG_LEN) {
    throw new Error("Encrypted blob too short — corrupted or wrong format");
  }
  const iv = blob.subarray(0, IV_LEN);
  const tag = blob.subarray(blob.length - TAG_LEN);
  const ciphertext = blob.subarray(IV_LEN, blob.length - TAG_LEN);
  const decipher = createDecipheriv(ALGO, mk, iv);
  decipher.setAuthTag(tag);
  return decipher.update(ciphertext) + decipher.final("utf8");
}
