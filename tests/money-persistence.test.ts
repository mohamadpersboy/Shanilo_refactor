import { describe, expect, it } from "vitest";
import { Long } from "mongodb";
import { BSON } from "mongodb";
import { Schema, SchemaTypes, model } from "mongoose";
import { MoneyError, money, type Money } from "@/lib/money";
import {
  isPersistedMoney,
  moneyFromPersistence,
  toPersistedMoney,
} from "@/lib/repositories/mongoose/money";
import { moneySchema } from "@/lib/repositories/mongoose/money-schema";
import { mapRecord } from "@/lib/repositories/mongoose/mapping";
import { RepositoryOperationError } from "@/lib/repositories/errors";

const MAX = Number.MAX_SAFE_INTEGER;
const MIN = Number.MIN_SAFE_INTEGER;
const T = "TOMAN" as const;

function codeOf(fn: () => unknown): string {
  try {
    fn();
  } catch (e) {
    if (e instanceof MoneyError) return e.moneyCode;
    throw e;
  }
  return "NO_ERROR";
}

describe("toPersistedMoney (Domain number → bigint)", () => {
  it.each([1, 100, 123_456_789, 2 ** 31, 2 ** 40, MAX])("converts the safe positive integer %d exactly", (n) => {
    const p = toPersistedMoney(money(n));
    expect(p.amount).toBe(BigInt(n));
    expect(typeof p.amount).toBe("bigint");
    expect(p.currency).toBe(T);
  });

  it("converts zero (and -0 becomes 0n)", () => {
    expect(toPersistedMoney(money(0)).amount).toBe(0n);
    expect(toPersistedMoney({ amount: -0, currency: T }).amount).toBe(0n);
  });

  it("converts negative amounts (the Money contract allows them for differences)", () => {
    expect(toPersistedMoney(money(-5_000)).amount).toBe(-5000n);
    expect(toPersistedMoney(money(-(2 ** 40))).amount).toBe(-(2n ** 40n));
  });

  it("accepts the exact safe boundaries", () => {
    expect(toPersistedMoney(money(MAX)).amount).toBe(9007199254740991n);
    expect(toPersistedMoney(money(MIN)).amount).toBe(-9007199254740991n);
  });

  it.each([
    ["MAX_SAFE_INTEGER + 1", MAX + 1],
    ["MIN_SAFE_INTEGER - 1", MIN - 1],
    ["2^63", 2 ** 63],
    ["1e300", 1e300],
  ])("rejects the unsafe integer %s with MONEY_OVERFLOW", (_l, n) => {
    expect(codeOf(() => toPersistedMoney({ amount: n, currency: T }))).toBe("MONEY_OVERFLOW");
  });

  it.each([1.5, 0.1, -2.25, 2 ** 51 + 0.5])("rejects the fractional number %s", (n) => {
    expect(codeOf(() => toPersistedMoney({ amount: n, currency: T }))).toBe("MONEY_INVALID_AMOUNT");
  });

  it.each([Number.NaN, Infinity, -Infinity])("rejects %s", (n) => {
    expect(codeOf(() => toPersistedMoney({ amount: n, currency: T }))).toBe("MONEY_INVALID_AMOUNT");
  });

  it.each([["a string", "5"], ["a bigint", 5n], ["null", null], ["undefined", undefined], ["an object", {}]])(
    "rejects %s as the amount (no coercion)",
    (_l, v) => {
      expect(codeOf(() => toPersistedMoney({ amount: v as number, currency: T }))).toBe("MONEY_INVALID_AMOUNT");
    },
  );

  it.each(["USD", "IRR", "toman", "", null, undefined, 5])("rejects the unsupported currency %j", (c) => {
    expect(codeOf(() => toPersistedMoney({ amount: 1, currency: c as never }))).toBe("MONEY_INVALID_CURRENCY");
  });

  it.each([null, undefined, 5, "5", []])("rejects a non-object input %j", (v) => {
    expect(() => toPersistedMoney(v as unknown as Money)).toThrow(MoneyError);
  });

  it("returns a frozen value that the boundary recognises. A hand-built value is not recognised", () => {
    const p = toPersistedMoney(money(10));
    expect(Object.isFrozen(p)).toBe(true);
    expect(isPersistedMoney(p)).toBe(true);
    expect(isPersistedMoney({ amount: 10n, currency: T })).toBe(false);
    expect(isPersistedMoney({ ...p })).toBe(false);
    expect(isPersistedMoney(null)).toBe(false);
    expect(isPersistedMoney(10n)).toBe(false);
  });

  it("never puts the rejected value in the error message", () => {
    const secret = 123456789.123;
    try {
      toPersistedMoney({ amount: secret, currency: T });
    } catch (e) {
      expect((e as Error).message).not.toContain("123456789");
    }
  });
});

describe("moneyFromPersistence (bigint → Domain number)", () => {
  it.each([0n, 1n, -1n, 2n ** 31n, -(2n ** 31n), 2n ** 40n, BigInt(MAX), BigInt(MIN)])(
    "converts %s to an ordinary number",
    (b) => {
      const m = moneyFromPersistence({ amount: b, currency: T });
      expect(typeof m.amount).toBe("number");
      expect(m.amount).toBe(Number(b));
      expect(m.currency).toBe(T);
      expect(Object.isFrozen(m)).toBe(true);
    },
  );

  it.each([
    ["MAX_SAFE + 1", BigInt(MAX) + 1n],
    ["MIN_SAFE - 1", BigInt(MIN) - 1n],
    ["2^63 - 1 (largest int64)", 2n ** 63n - 1n],
    ["-2^63 (smallest int64)", -(2n ** 63n)],
    ["2^53 + 1 (rounds in Number)", 2n ** 53n + 1n],
  ])("rejects the unsafe stored value %s with MONEY_OVERFLOW", (_l, b) => {
    expect(codeOf(() => moneyFromPersistence({ amount: b, currency: T }))).toBe("MONEY_OVERFLOW");
  });

  it.each([
    ["an int32 or double stored as a number", 5],
    ["a fractional number", 1.5],
    ["a numeric string", "5"],
    ["a BSON Long object (a read without useBigInt64)", Long.fromNumber(5)],
    ["null", null],
    ["undefined", undefined],
    ["a boolean", true],
    ["an object", { $numberLong: "5" }],
  ])("rejects a malformed amount: %s", (_l, amount) => {
    expect(codeOf(() => moneyFromPersistence({ amount, currency: T }))).toBe("MONEY_INVALID_AMOUNT");
  });

  it.each([
    ["null", null],
    ["undefined", undefined],
    ["a number", 5],
    ["a bare bigint", 5n],
    ["a string", "5"],
    ["an empty array", []],
    ["an array holding a bigint", [5n]],
  ])("rejects a malformed record: %s", (_l, v) => {
    expect(codeOf(() => moneyFromPersistence(v))).toBe("MONEY_INVALID_AMOUNT");
  });

  it("rejects a missing amount or an unsupported or missing currency", () => {
    expect(codeOf(() => moneyFromPersistence({ currency: T }))).toBe("MONEY_INVALID_AMOUNT");
    expect(codeOf(() => moneyFromPersistence({ amount: 5n, currency: "USD" }))).toBe("MONEY_INVALID_CURRENCY");
    expect(codeOf(() => moneyFromPersistence({ amount: 5n }))).toBe("MONEY_INVALID_CURRENCY");
  });
});

describe("round trip and precision", () => {
  const samples = [0, 1, -1, 100, 99_950, 2 ** 31 - 1, 2 ** 31, -(2 ** 31) - 1, 2 ** 32, 2 ** 40 + 1, MAX - 1, MAX, MIN + 1, MIN];

  it.each(samples)("number → bigint → number is exact for %d", (n) => {
    const back = moneyFromPersistence(toPersistedMoney(money(n)));
    expect(back.amount).toBe(n);
    expect(Object.is(back.amount, n === 0 ? 0 : n)).toBe(true);
    expect(BigInt(back.amount)).toBe(BigInt(n));
  });

  it("keeps the last digit near the 2^53 boundary (a double would lose it)", () => {
    const n = 9007199254740989; // MAX_SAFE_INTEGER - 2
    expect(moneyFromPersistence(toPersistedMoney(money(n))).amount).toBe(n);
    expect(toPersistedMoney(money(n)).amount).toBe(9007199254740989n);
  });

  it("survives a real BSON encode and decode as long (offline, no database)", () => {
    for (const n of samples) {
      const wire = BSON.deserialize(BSON.serialize({ amount: toPersistedMoney(money(n)).amount }), {
        useBigInt64: true,
      });
      expect(moneyFromPersistence({ amount: wire.amount, currency: T }).amount).toBe(n);
    }
  });
});

describe("serialization boundary (no bigint leak)", () => {
  it("a DTO built with moneyFromPersistence has numbers only and JSON.stringify works", () => {
    const dto = mapRecord({ price: { amount: 2n ** 40n, currency: T } }, (r) => ({
      price: moneyFromPersistence(r.price),
    }));
    expect(typeof dto.price.amount).toBe("number");
    expect(JSON.stringify(dto)).toBe(`{"price":{"amount":1099511627776,"currency":"TOMAN"}}`);
  });

  it("a mapper that leaves a bigint in the DTO is rejected, at any depth", () => {
    expect(() => mapRecord({}, () => ({ amount: 5n }))).toThrow(RepositoryOperationError);
    expect(() => mapRecord({}, () => ({ a: { b: [{ c: 1n }] } }))).toThrow(RepositoryOperationError);
  });

  it("the code does not patch BigInt.prototype.toJSON", () => {
    expect((BigInt.prototype as unknown as { toJSON?: unknown }).toJSON).toBeUndefined();
    expect(() => JSON.stringify({ a: 1n })).toThrow(TypeError);
  });
});

describe("moneySchema (Mongoose)", () => {
  const Holder = model("MoneyPersistenceSchemaTest", new Schema({ price: { type: moneySchema, required: true } }));

  async function errorPaths(amount: unknown, currency?: unknown): Promise<string[]> {
    const price = arguments.length > 1 ? { amount, currency } : { amount, currency: T };
    const error = await new Holder({ price }).validate().then(
      () => null,
      (e: { errors?: Record<string, unknown> }) => e,
    );
    return error ? Object.keys(error.errors ?? {}) : [];
  }

  it("uses the Mongoose BigInt SchemaType for the amount", () => {
    const path = moneySchema.path("amount");
    expect(path.instance).toBe("BigInt");
    expect(path).toBeInstanceOf(SchemaTypes.BigInt);
    expect(moneySchema.path("currency").instance).toBe("String");
  });

  it("does not use Double, Number or Decimal128 for the amount", () => {
    const path = moneySchema.path("amount");
    expect(path).not.toBeInstanceOf(SchemaTypes.Number);
    expect(path).not.toBeInstanceOf(SchemaTypes.Decimal128);
  });

  it("has no _id on the embedded value", () => {
    expect(moneySchema.options._id).toBe(false);
  });

  it.each([0n, 5n, -5n, BigInt(MAX), BigInt(MIN)])("accepts the bigint %s", async (b) => {
    expect(await errorPaths(b)).toEqual([]);
    const doc = new Holder({ price: { amount: b, currency: T } });
    expect(doc.toObject().price.amount).toBe(b);
  });

  it.each([
    ["MAX_SAFE + 1", BigInt(MAX) + 1n],
    ["MIN_SAFE - 1", BigInt(MIN) - 1n],
    ["2^62", 2n ** 62n],
    ["2^63 (above int64)", 2n ** 63n],
    ["2^70", 2n ** 70n],
  ])("rejects the unsafe amount %s", async (_l, b) => {
    expect(await errorPaths(b)).toContain("price.amount");
  });

  it.each([
    ["a number", 5],
    ["a fractional number", 1.5],
    ["NaN", Number.NaN],
    ["Infinity", Infinity],
    ["a numeric string", "5"],
    ["a text string", "abc"],
    ["an empty string", ""],
    ["a boolean", true],
    ["an object", {}],
    ["an array", [1]],
    ["null", null],
    ["undefined", undefined],
  ])("rejects %s as the amount", async (_l, v) => {
    expect(await errorPaths(v)).toContain("price.amount");
  });

  it.each(["USD", "IRR", "toman", "", null, undefined, 5])("rejects the currency %j", async (c) => {
    expect(await errorPaths(5n, c)).toContain("price.currency");
  });

  it("requires the whole embedded value", async () => {
    const error = await new Holder({}).validate().then(() => null, (e: { errors: Record<string, unknown> }) => e);
    expect(Object.keys(error?.errors ?? {})).toContain("price");
  });

  it("validates updates too: findOneAndUpdate with runValidators rejects an unsafe amount", async () => {
    const q = Holder.findOneAndUpdate({}, { $set: { price: { amount: 2n ** 60n, currency: T } } }, { runValidators: true });
    const internal = q as unknown as {
      _castUpdate(update: unknown): unknown;
      validate(update: unknown, options: unknown, isOverwriting: boolean): Promise<void>;
    };
    await expect(internal.validate(internal._castUpdate(q.getUpdate()), {}, false)).rejects.toThrow();
  });

  it("casts an update without a session or a connection, to a bigint", () => {
    const q = Holder.findOneAndUpdate({}, { $set: { price: toPersistedMoney(money(9)) } });
    const cast = (q as unknown as { _castUpdate(u: unknown): unknown })._castUpdate(q.getUpdate()) as {
      $set: { price: { amount: unknown } };
    };
    expect(cast.$set.price.amount).toBe(9n);
  });

  it("writes BSON long on the wire, never double or int32 (offline proof, no database)", () => {
    const values = [0, 1, -1, 2 ** 31, 2 ** 40, MAX, MIN];
    for (const n of values) {
      const doc = new Holder({ price: toPersistedMoney(money(n)) });
      const wire = BSON.deserialize(BSON.serialize(doc.toObject()), { promoteValues: false }) as {
        price: { amount: { constructor: { name: string } } };
      };
      expect(wire.price.amount.constructor.name).toBe("Long");
    }
    // Contrast: a plain number is NOT stored as long. This is why `number` never crosses the boundary.
    const plain = BSON.deserialize(BSON.serialize({ amount: 5 }), { promoteValues: false }) as {
      amount: { constructor: { name: string } };
    };
    expect(plain.amount.constructor.name).toBe("Int32");
    const big = BSON.deserialize(BSON.serialize({ amount: 2 ** 40 }), { promoteValues: false }) as {
      amount: { constructor: { name: string } };
    };
    expect(big.amount.constructor.name).toBe("Double");
  });
});
