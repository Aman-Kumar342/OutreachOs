import { Inject, Injectable } from "@nestjs/common";
import { and, asc, eq, sum } from "drizzle-orm";
import type { BudgetGuard } from "@atlas/connectors";
import { BudgetExceededError } from "@atlas/connectors";
import { DRIZZLE } from "../drizzle/drizzle.constants";
import type { Db } from "@atlas/db";
import { schema } from "@atlas/db";

@Injectable()
export class BudgetGuardService {
  constructor(@Inject(DRIZZLE) private readonly db: Db) {}

  getGuard(): BudgetGuard {
    const db = this.db;
    const periodStart = () => {
      const d = new Date();
      return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1))
        .toISOString()
        .slice(0, 10);
    };

    return {
      /**
       * Atomically RESERVE the estimate. Runs inside a transaction that takes a row
       * lock on the org (SELECT ... FOR UPDATE), so concurrent checks for the same
       * org serialize — each sees the others' reservations before deciding. This
       * closes the check→record TOCTOU that let parallel jobs collectively overspend
       * a non-rolling credit. The reservation row (units = 0) is settled to the real
       * cost by record().
       */
      async check(orgId, connector, estimateCents) {
        // Lock-free cap PROBE first — orgs with no cap (the common case) neither take the org-row
        // lock nor serialize, so the throughput cliff only applies to genuinely capped connectors.
        const [probe] = await db
          .select({ budgetCaps: schema.organizations.budgetCaps })
          .from(schema.organizations)
          .where(eq(schema.organizations.id, orgId))
          .limit(1);
        const probeMax = ((probe?.budgetCaps ?? {}) as Record<string, number | undefined>)[`${connector}_cents`];
        if (typeof probeMax !== "number") return true; // no cap → no reservation, no lock

        // Capped: serialize under the org-row lock and reserve atomically (closes the TOCTOU).
        await db.transaction(async (tx) => {
          const [org] = await tx
            .select({ budgetCaps: schema.organizations.budgetCaps })
            .from(schema.organizations)
            .where(eq(schema.organizations.id, orgId))
            .for("update")
            .limit(1);
          const max = ((org?.budgetCaps ?? {}) as Record<string, number | undefined>)[`${connector}_cents`];
          if (typeof max !== "number") return; // cap removed between probe and lock

          const [row] = await tx
            .select({ total: sum(schema.usageLedger.costCents) })
            .from(schema.usageLedger)
            .where(
              and(
                eq(schema.usageLedger.organizationId, orgId),
                eq(schema.usageLedger.period, periodStart()),
                eq(schema.usageLedger.connector, connector as any),
              ),
            );
          const used = Number(row?.total ?? 0);
          const est = toCents(estimateCents);
          if (used + est > max) {
            throw new BudgetExceededError(connector, "budget.check",
              `would exceed cap: used=${used} + est=${est} > cap=${max}`);
          }
          await tx.insert(schema.usageLedger).values({
            organizationId: orgId,
            period: periodStart(),
            connector: connector as any,
            costCents: BigInt(est),
            units: 0n, // 0 = unsettled reservation
          });
        });
        return true;
      },

      /**
       * Settle the actual spend: reconcile ONE open reservation for this (org, connector,
       * period) to the real cost, under FOR UPDATE SKIP LOCKED so two concurrent settles
       * can't grab the same row (no lost update → no leaked reservation). If none open
       * (the no-cap path), insert a settled row so usage is still tracked.
       */
      async record(orgId, connector, costCents) {
        const cents = toCents(costCents);
        const settled = await db.transaction(async (tx) => {
          const [open] = await tx
            .select({ id: schema.usageLedger.id })
            .from(schema.usageLedger)
            .where(
              and(
                eq(schema.usageLedger.organizationId, orgId),
                eq(schema.usageLedger.period, periodStart()),
                eq(schema.usageLedger.connector, connector as any),
                eq(schema.usageLedger.units, 0n),
              ),
            )
            .orderBy(asc(schema.usageLedger.createdAt))
            .limit(1)
            .for("update", { skipLocked: true });
          if (!open) return false;
          await tx
            .update(schema.usageLedger)
            .set({ costCents: BigInt(cents), units: 1n })
            .where(eq(schema.usageLedger.id, open.id));
          return true;
        });
        if (!settled && cents > 0) {
          await db.insert(schema.usageLedger).values({
            organizationId: orgId,
            period: periodStart(),
            connector: connector as any,
            costCents: BigInt(cents),
            units: 1n,
          });
        }
      },
    };
  }
}

/** Coerce to a safe non-negative integer cent count — never NaN/Infinity (BigInt would throw). */
function toCents(n: unknown): number {
  const v = Number(n);
  return Number.isFinite(v) && v > 0 ? Math.round(v) : 0;
}
