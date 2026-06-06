/**
 * Custom column types not shipped in Drizzle core, and shared column helpers.
 */
import { customType, timestamp } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

/** citext — case-insensitive text. Requires `CREATE EXTENSION citext;` */
export const citext = customType<{ data: string; driverData: string }>({
  dataType() {
    return "citext";
  },
});

/** pgvector — fixed-dimension vector. Requires `CREATE EXTENSION vector;` */
export const vector = (name: string, dim: number) =>
  customType<{ data: number[]; driverData: string }>({
    dataType() {
      return `vector(${dim})`;
    },
    toDriver(value: number[]) {
      return `[${value.join(",")}]`;
    },
    fromDriver(value: string) {
      return JSON.parse(value) as number[];
    },
  })(name);

/** Standard timestamps. */
export const timestamps = {
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .default(sql`now()`),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .default(sql`now()`),
};

export const softDelete = {
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
};
