import { Schema } from "mongoose";
import { CURRENCIES, type Currency } from "@/lib/money";

/**
 * Embedded Mongoose schema for a persisted Money value. It is not a business schema.
 * Use it as a sub-document type: `{ price: { type: moneySchema, required: true } }`.
 *
 * - `amount` uses the Mongoose `BigInt` SchemaType. MongoDB stores it as BSON long (int64), never double.
 * - The setter accepts only a `bigint` (so a `number`, string or boolean is not silently cast).
 * - The validator limits the amount to the JavaScript safe integer range (the Domain Money range).
 *   Mongoose itself accepts any int64. This schema is stricter on purpose.
 * - `currency` must be one of the supported currencies (TOMAN).
 *
 * Reads must use `useBigInt64` (the repository adapter does this). See docs/repositories/money-persistence.md.
 */

export interface MoneyRecord {
  amount: bigint;
  currency: Currency;
}

const MAX_SAFE = BigInt(Number.MAX_SAFE_INTEGER);

function onlyBigInt(value: unknown): bigint {
  if (typeof value !== "bigint") throw new TypeError("Money amount must be a bigint");
  return value;
}

export const moneySchema = new Schema<MoneyRecord>(
  {
    amount: {
      type: BigInt,
      required: true,
      set: onlyBigInt,
      validate: {
        validator: (value: bigint) => value >= -MAX_SAFE && value <= MAX_SAFE,
        message: "Money amount is outside the safe integer range",
      },
    },
    currency: { type: String, required: true, enum: [...CURRENCIES] },
  },
  { _id: false, strict: true, strictQuery: true },
);
