import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { randomBytes } from "node:crypto";
import type { Connection, Model } from "mongoose";
import { getTestDatabaseEnv } from "../tests/support/test-env";

// Real MongoDB test of BSON long Money persistence. It needs MONGODB_TEST_URI (a dedicated test Replica Set).
// It never reads MONGODB_URI for the connection. It refuses to run if both are equal.
// It uses ONE temporary collection with a test-only Model defined in this file. It drops only that collection.
// The Model is not a business schema. It exists only to exercise the Money persistence boundary.

const TEST_URI = getTestDatabaseEnv(process.env).MONGODB_TEST_URI;
const COLLECTION = `__shanilo_it_money_${randomBytes(6).toString("hex")}`;

interface Raw {
  code: string;
  price: import("@/lib/repositories/mongoose/money").PersistedMoney;
}
interface Dto {
  id: string;
  code: string;
  price: { amount: number; currency: "TOMAN" };
}

let db: typeof import("@/lib/db/connection");
let tx: typeof import("@/lib/db/transaction");
let types: typeof import("@/lib/repositories/types");
let appErrors: typeof import("@/lib/errors");
let moneyLib: typeof import("@/lib/money");
let persist: typeof import("@/lib/repositories/mongoose/money");
let conn: Connection;
let TestModel: Model<Raw>;
let repo: import("@/lib/repositories/mongoose/adapter").MongooseAdapter<Raw, Dto, "code", "code" | "price", "price">;

beforeAll(async () => {
  vi.stubEnv("MONGODB_URI", TEST_URI);
  vi.resetModules();
  db = await import("@/lib/db/connection");
  tx = await import("@/lib/db/transaction");
  types = await import("@/lib/repositories/types");
  appErrors = await import("@/lib/errors");
  moneyLib = await import("@/lib/money");
  persist = await import("@/lib/repositories/mongoose/money");
  const { moneySchema } = await import("@/lib/repositories/mongoose/money-schema");
  const { createMongooseAdapter } = await import("@/lib/repositories/mongoose/adapter");
  const { idToString } = await import("@/lib/repositories/mongoose/mapping");
  const { Schema, model } = await import("mongoose");

  conn = await db.connectToDatabase();
  // Safety guard: write only into a database whose name says "test".
  if (!/test/i.test(conn.name)) {
    await db.disconnectDatabase();
    throw new Error(`Refusing to write: database name "${conn.name}" does not contain "test".`);
  }

  const schema = new Schema<Raw>(
    { code: { type: String, required: true }, price: { type: moneySchema, required: true } },
    { strictQuery: true },
  );
  TestModel = model<Raw>(`MoneyIt${randomBytes(4).toString("hex")}`, schema, COLLECTION);
  await TestModel.createCollection();

  repo = createMongooseAdapter({
    model: TestModel,
    mapper: (r): Dto => ({ id: idToString(r._id), code: r.code, price: persist.moneyFromPersistence(r.price) }),
    fields: {
      projection: ["code", "price"],
      filterable: ["code"],
      creatable: ["code", "price"],
      updatable: ["price"],
    },
  });
});

afterAll(async () => {
  try {
    if (conn && conn.readyState === 1) await conn.collection(COLLECTION).drop().catch(() => {});
  } finally {
    await db?.disconnectDatabase();
    vi.unstubAllEnvs();
  }
});

const col = () => conn.collection(COLLECTION);
const rawCount = (filter: Record<string, unknown> = {}) => col().countDocuments(filter);

/** The BSON type the SERVER reports for the stored amount. This is the evidence that the amount is "long". */
async function storedAmountType(code: string): Promise<string[]> {
  const rows = await col()
    .aggregate<{ t: string }>([{ $match: { code } }, { $project: { _id: 0, t: { $type: "$price.amount" } } }])
    .toArray();
  return rows.map((r) => r.t);
}

const P = (n: number) => persist.toPersistedMoney(moneyLib.money(n));
const MAX = Number.MAX_SAFE_INTEGER;

describe("real MongoDB: money is stored as BSON long", () => {
  const cases: [string, number][] = [
    ["zero", 0],
    ["a small positive value (fits int32)", 5],
    ["a small negative value", -5],
    ["the largest int32", 2 ** 31 - 1],
    ["just above the int32 range", 2 ** 31],
    ["far above the int32 range", 2 ** 40 + 1],
    ["near the safe boundary", MAX - 1],
    ["the safe maximum", MAX],
    ["the safe minimum", -MAX],
  ];

  it.each(cases)("stores %s as long and reads it back exactly as a number", async (label, n) => {
    const code = `long-${label}`;
    const created = await repo.create({ code, price: P(n) }, types.NO_SESSION);

    // Evidence: the server says "long" (not "int", "double" or "decimal").
    expect(await storedAmountType(code)).toEqual(["long"]);
    expect(await rawCount({ code, "price.amount": { $type: "long" } })).toBe(1);
    expect(await rawCount({ code, "price.amount": { $type: ["int", "double", "decimal"] } })).toBe(0);

    // Exact round trip through a lean read with useBigInt64.
    for (const dto of [
      created,
      await repo.getById(created.id, types.NO_SESSION),
      (await repo.findOneBy({ code }, types.NO_SESSION))!,
    ]) {
      expect(typeof dto.price.amount).toBe("number");
      expect(dto.price.amount).toBe(n);
      expect(BigInt(dto.price.amount)).toBe(BigInt(n));
      expect(dto.price.currency).toBe("TOMAN");
      expect(() => JSON.stringify(dto)).not.toThrow();
    }
  });

  it("an update stores long too, and keeps the exact value", async () => {
    const created = await repo.create({ code: "long-update", price: P(1) }, types.NO_SESSION);
    for (const n of [2 ** 40, MAX, -7, 0]) {
      const updated = await repo.updateById(created.id, { price: P(n) }, types.NO_SESSION);
      expect(updated.price.amount).toBe(n);
      expect(typeof updated.price.amount).toBe("number");
      expect(await storedAmountType("long-update")).toEqual(["long"]);
    }
  });

  it("pages return numbers", async () => {
    await repo.create({ code: "long-page", price: P(2 ** 40) }, types.NO_SESSION);
    const page = await repo.findPage({ page: 1, pageSize: 100 }, types.NO_SESSION, { code: "long-page" });
    expect(page.total).toBe(1);
    expect(page.items.map((i) => typeof i.price.amount)).toEqual(["number"]);
    expect(page.items[0].price.amount).toBe(2 ** 40);
  });

  it("proves why bigint is needed: a plain JS number is NOT stored as long by the driver", async () => {
    await col().insertOne({ code: "contrast-number", price: { amount: 5, currency: "TOMAN" } });
    await col().insertOne({ code: "contrast-double", price: { amount: 2 ** 40, currency: "TOMAN" } });
    expect(await storedAmountType("contrast-number")).toEqual(["int"]);
    expect(await storedAmountType("contrast-double")).toEqual(["double"]);
  });
});

describe("real MongoDB: unsafe and malformed values never persist", () => {
  it.each([
    ["MAX_SAFE + 1", MAX + 1],
    ["2^63", 2 ** 63],
    ["a fraction", 1.5],
    ["NaN", Number.NaN],
    ["Infinity", Infinity],
  ])("rejects %s before any write (toPersistedMoney)", async (_l, n) => {
    const before = await rawCount();
    expect(() => P(n)).toThrow(moneyLib.MoneyError);
    expect(await rawCount()).toBe(before);
  });

  it("rejects an unsupported currency before any write", () => {
    expect(() => persist.toPersistedMoney({ amount: 1, currency: "USD" as never })).toThrow(moneyLib.MoneyError);
  });

  it("the adapter rejects a hand-built bigint (not issued by toPersistedMoney) before any write", async () => {
    const before = await rawCount();
    const forged = { amount: 5n, currency: "TOMAN" } as never;
    await expect(repo.create({ code: "forged", price: forged }, types.NO_SESSION)).rejects.toBeInstanceOf(appErrors.ValidationError);
    const created = await repo.create({ code: "forged-base", price: P(1) }, types.NO_SESSION);
    await expect(repo.updateById(created.id, { price: forged }, types.NO_SESSION)).rejects.toBeInstanceOf(appErrors.ValidationError);
    expect(await rawCount({ code: "forged" })).toBe(0);
    expect(await rawCount()).toBe(before + 1);
    expect((await repo.getById(created.id, types.NO_SESSION)).price.amount).toBe(1);
  });

  it("the schema rejects a plain number amount that bypasses the converter (nothing is written)", async () => {
    const before = await rawCount();
    const plain = { amount: 5, currency: "TOMAN" } as never;
    await expect(repo.create({ code: "plain-number", price: plain }, types.NO_SESSION)).rejects.toBeInstanceOf(Error);
    expect(await rawCount()).toBe(before);
  });

  it("the schema rejects an unsafe bigint amount that bypasses the converter (nothing is written)", async () => {
    // Build a value the adapter accepts, then try to change it: it is frozen, so a forged unsafe record cannot be issued.
    const issued = P(1);
    expect(() => {
      "use strict";
      (issued as { amount: bigint }).amount = 2n ** 62n;
    }).toThrow(TypeError);
    // Direct Model use (outside the adapter) is still stopped by the schema validator.
    const doc = new TestModel({ code: "schema-unsafe", price: { amount: 2n ** 62n, currency: "TOMAN" } });
    await expect(doc.validate()).rejects.toThrow();
    expect(await rawCount({ code: "schema-unsafe" })).toBe(0);
  });

  it("fails closed when a stored amount is outside the safe range (corrupt data written outside the repository)", async () => {
    await col().insertOne({ code: "corrupt-big", price: { amount: 2n ** 60n, currency: "TOMAN" } });
    expect(await storedAmountType("corrupt-big")).toEqual(["long"]);
    const error = await repo.findOneBy({ code: "corrupt-big" }, types.NO_SESSION).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(moneyLib.MoneyError);
    expect((error as InstanceType<typeof moneyLib.MoneyError>).moneyCode).toBe("MONEY_OVERFLOW");
  });

  it("fails closed when a stored amount is not a long (int32 or double)", async () => {
    await col().insertOne({ code: "corrupt-int", price: { amount: 5, currency: "TOMAN" } });
    await expect(repo.findOneBy({ code: "corrupt-int" }, types.NO_SESSION)).rejects.toBeInstanceOf(moneyLib.MoneyError);
  });

  it("fails closed when a stored currency is unsupported", async () => {
    await col().insertOne({ code: "corrupt-cur", price: { amount: 5n, currency: "USD" } });
    const error = await repo.findOneBy({ code: "corrupt-cur" }, types.NO_SESSION).catch((e: unknown) => e);
    expect((error as InstanceType<typeof moneyLib.MoneyError>).moneyCode).toBe("MONEY_INVALID_CURRENCY");
  });
});

describe("real MongoDB: session propagation with money", () => {
  it("commits money writes together, stored as long", async () => {
    await tx.runInTransaction(async (session) => {
      const ctx = types.repositoryContext(session);
      await repo.create({ code: "money-tx-1", price: P(2 ** 40) }, ctx);
      await repo.create({ code: "money-tx-2", price: P(-3) }, ctx);
    });
    expect(await storedAmountType("money-tx-1")).toEqual(["long"]);
    expect(await storedAmountType("money-tx-2")).toEqual(["long"]);
    expect((await repo.findOneBy({ code: "money-tx-1" }, types.NO_SESSION))!.price.amount).toBe(2 ** 40);
  });

  it("rolls back money create and update when the Service throws", async () => {
    const base = await repo.create({ code: "money-tx-base", price: P(100) }, types.NO_SESSION);
    const failure = new Error("business failure");
    const caught = await tx
      .runInTransaction(async (session) => {
        const ctx = types.repositoryContext(session);
        await repo.create({ code: "money-tx-rolled-back", price: P(5) }, ctx);
        await repo.updateById(base.id, { price: P(999) }, ctx);
        throw failure;
      })
      .catch((e: unknown) => e);
    expect(caught).toBe(failure);
    expect(await rawCount({ code: "money-tx-rolled-back" })).toBe(0);
    expect((await repo.getById(base.id, types.NO_SESSION)).price.amount).toBe(100);
  });

  it("reads with useBigInt64 inside the transaction see uncommitted money. reads without the session do not", async () => {
    await tx.runInTransaction(async (session) => {
      const ctx = types.repositoryContext(session);
      await repo.create({ code: "money-tx-iso", price: P(2 ** 35) }, ctx);
      const inside = await repo.findOneBy({ code: "money-tx-iso" }, ctx);
      expect(inside?.price.amount).toBe(2 ** 35);
      expect(typeof inside?.price.amount).toBe("number");
      expect(await repo.findOneBy({ code: "money-tx-iso" }, types.NO_SESSION)).toBeNull();
    });
  });
});
