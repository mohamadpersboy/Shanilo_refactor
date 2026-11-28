import { MoneyError, isCurrency, money, type Currency, type Money } from "@/lib/money";

/**
 * Persistence boundary for Money (BSON long).
 *
 * Domain: `Money = { amount: number (safe integer), currency: "TOMAN" }`. It stays unchanged.
 * Persistence: `{ amount: bigint, currency }`. Mongoose stores a `bigint` as BSON long (int64).
 * The conversion is explicit and lossless. It never rounds, clamps, truncates or coerces.
 *
 * - Write: `toPersistedMoney(money)`. The only way to build a `PersistedMoney`.
 * - Read: `moneyFromPersistence(raw)`. The only way back to a Domain `Money`.
 * - A `bigint` exists only between these two functions and the database. It never reaches a DTO.
 *
 * Errors are the existing `MoneyError` codes. Messages are fixed and never contain the value.
 * See docs/repositories/money-persistence.md.
 */

declare const persistedMoneyBrand: unique symbol;

/** A validated money value in its persistence form. Only `toPersistedMoney` can create it. */
export type PersistedMoney = Readonly<{ amount: bigint; currency: Currency }> & {
  readonly [persistedMoneyBrand]: true;
};

/** Values created by `toPersistedMoney`. This is how the adapter knows a `bigint` passed the boundary. */
const issued = new WeakSet<object>();

/** True only for a value created by `toPersistedMoney`. A hand-built `{ amount: 5n }` is not. */
export function isPersistedMoney(value: unknown): value is PersistedMoney {
  return typeof value === "object" && value !== null && issued.has(value);
}

/**
 * Domain `Money` → persistence value.
 * Throws `MoneyError` for a non-object, a fractional, NaN, Infinity, unsafe or non-number amount,
 * and for an unsupported currency (validation is the existing `money()` function).
 */
export function toPersistedMoney(value: Money): PersistedMoney {
  if (typeof value !== "object" || value === null) {
    throw new MoneyError("MONEY_INVALID_AMOUNT", "Money value must be an object");
  }
  // `money()` defaults a missing currency to TOMAN. At this boundary a missing currency is an error, not a default.
  if (!isCurrency(value.currency)) throw new MoneyError("MONEY_INVALID_CURRENCY", "Unsupported currency");
  const valid = money(value.amount, value.currency);
  const persisted = Object.freeze({ amount: BigInt(valid.amount), currency: valid.currency });
  issued.add(persisted);
  return persisted as PersistedMoney;
}

/**
 * Persistence record → Domain `Money`.
 * Accepts only `{ amount: bigint, currency }`. A BSON int32, double, or Long object (a read path that forgot
 * `useBigInt64`) is rejected, so a wrong storage type or a missing read option fails closed.
 * The amount must satisfy `Number.isSafeInteger(Number(amount))` and convert back exactly.
 */
export function moneyFromPersistence(value: unknown): Money {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new MoneyError("MONEY_INVALID_AMOUNT", "Persisted money value is malformed");
  }
  const { amount, currency } = value as { amount?: unknown; currency?: unknown };
  if (!isCurrency(currency)) throw new MoneyError("MONEY_INVALID_CURRENCY", "Unsupported currency");
  if (typeof amount !== "bigint") {
    throw new MoneyError("MONEY_INVALID_AMOUNT", "Persisted money amount must be a bigint (BSON long)");
  }
  const asNumber = Number(amount);
  if (!Number.isSafeInteger(asNumber) || BigInt(asNumber) !== amount) {
    throw new MoneyError("MONEY_OVERFLOW", "Persisted money amount is outside the safe integer range");
  }
  return money(asNumber, currency);
}
