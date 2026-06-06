/**
 * Sub-layer 5 â€” Data Validation Layer.
 * Validates RawEntity items against Zod schemas; rejects/quarantines malformed
 * items; email/phone/URL sanity checks; required-field gates.
 */
import { z } from "zod";
import type { RawEntity } from "./dataset";

const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const phoneRe = /\+?[\d\s\-().]{7,20}/;
const urlRe = /^https?:\/\/.+/;

const RawEntitySchema = z.object({
  name: z.string().min(1, "name is required"),
  hasWebsite: z.boolean(),
  sourceType: z.string().min(1),
  raw: z.record(z.unknown()),
}).passthrough();

export interface ValidationResult {
  valid: RawEntity[];
  invalid: { entity: RawEntity; errors: string[] }[];
}

export class ApifyValidator {
  validate(entities: RawEntity[]): ValidationResult {
    const valid: RawEntity[] = [];
    const invalid: ValidationResult["invalid"] = [];

    for (const entity of entities) {
      const errors: string[] = [];

      const parsed = RawEntitySchema.safeParse(entity);
      if (!parsed.success) {
        errors.push(...parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`));
      }

      if (entity.contact?.email && !emailRe.test(entity.contact.email)) {
        errors.push(`invalid email: ${entity.contact.email}`);
        entity.contact.email = undefined;
      }

      if (entity.phone && !phoneRe.test(entity.phone)) {
        errors.push(`suspicious phone stripped: ${entity.phone}`);
        entity.phone = null;
      }

      if (entity.websiteUrl && !urlRe.test(entity.websiteUrl)) {
        if (entity.websiteUrl.includes(".")) {
          entity.websiteUrl = `https://${entity.websiteUrl}`;
        } else {
          errors.push(`invalid url stripped: ${entity.websiteUrl}`);
          entity.websiteUrl = null;
          entity.domain = null;
        }
      }

      if (errors.length > 0 && !parsed.success) {
        invalid.push({ entity, errors });
      } else {
        if (errors.length > 0) {
          // Soft errors (stripped fields) â€” still valid.
        }
        valid.push(entity);
      }
    }

    return { valid, invalid };
  }
}
