# Money Persistence — BSON long (Phase 3)

Status: decided by the Owner and implemented. Scope: persistence layer only. The Domain `Money` contract is unchanged.
No business schema, repository or migration exists. This is not the Index & Migration Foundation.

Verified against Mongoose **9.13.1** (MongoDB driver 7.9.1, bson 7.3.4).

## 1. Decision

| Layer | Representation |
|---|---|
| Domain, DTO, Service, API, Client | `Money = { amount: number, currency: "TOMAN" }`. `amount` is a safe integer. |
| Mongoose Schema | `BigInt` SchemaType (`moneySchema`) |
| MongoDB (BSON) | **long (int64)** |
| Between mapper and database | `bigint` (only there) |

## 2. Why BSON long

- Money is an integer amount of Toman. An integer type matches the contract. There is no fraction and no scale.
- long holds every safe integer (±(2^53 − 1)) exactly, with room to spare (±(2^63 − 1)). A future need for larger amounts does not need a data migration.
- The server compares and sorts long values numerically and exactly. `$type` shows `"long"`, so the stored type can be checked.

Not selected:

| Type | Reason |
|---|---|
| int32 | Range is only ±2 147 483 647 (about 2.1 billion Toman). Totals, wallet balances and sums can exceed it. A silent overflow in money is not acceptable. |
| double | Floating point. It cannot represent every integer above 2^53 and invites fractions. The project rule says money is never a float. The driver also picks the type from the value (a JS number 5 becomes int32, 2^40 becomes double). The type would depend on the amount. |
| Decimal128 | Designed for decimal fractions. This contract has none. It costs more, needs a special JS type, and adds a conversion with no benefit for integers. |

## 3. Conversion and validation (persistence boundary)

Code: `src/lib/repositories/mongoose/money.ts`. No MongoDB logic is in `src/lib/money`.

- **Write:** `toPersistedMoney(money)` → `PersistedMoney` (frozen `{ amount: bigint, currency }`).
  It validates with the existing `money()` function. It rejects a non-object, a non-number amount (string, bigint, null), a fraction, NaN, Infinity, an unsafe integer, and an unsupported or **missing** currency (no default). Errors are `MoneyError` (`MONEY_INVALID_AMOUNT`, `MONEY_OVERFLOW`, `MONEY_INVALID_CURRENCY`). Messages never contain the value.
- **Read:** `moneyFromPersistence(raw)` → `Money`. It accepts only `{ amount: bigint, currency }`. The amount must satisfy `Number.isSafeInteger(Number(amount))` and convert back exactly. It rejects an int32 or double (a number), a BSON `Long` object (a read path that forgot `useBigInt64`), strings, null, malformed records and an unsupported currency. A wrong stored type fails closed.
- Nothing is rounded, clamped, truncated or coerced. `-0` becomes `0`.
- `PersistedMoney` is a branded type and every instance is registered in a private `WeakSet`. The repository adapter accepts a `bigint` in a create or update **only** inside such a value. A hand-built `{ amount: 5n }`, a copy, a bare bigint or a bigint in a filter is rejected with `ValidationError`.

## 4. Mongoose schema

Code: `src/lib/repositories/mongoose/money-schema.ts` (`moneySchema`, an embedded schema without `_id`).

```ts
const priceSchema = new Schema({ code: String, price: { type: moneySchema, required: true } }, { strictQuery: true });
```

- `amount`: Mongoose `BigInt`. The setter accepts a `bigint` only, so a number or numeric string is not silently cast. The validator limits it to the safe integer range (Mongoose alone accepts any int64).
- `currency`: `String`, `enum` of the supported currencies (TOMAN).
- Update validation: use `runValidators: true` (the adapter does).

## 5. Reading: `useBigInt64`

Behavior verified in Mongoose 9.13.1 and the driver (BSON level, no server needed):

- Default read: a long inside ±2^53 returns as a JS **number**. A larger long returns as a BSON `Long` object. Both hide the stored type.
- With `useBigInt64: true`: **every** BSON long returns as a `bigint`. int32 and double still return as numbers, so the mapper can detect a wrong stored type.
- Mongoose lists `useBigInt64` as a query option for `find`, `findOne` and `findOneAndUpdate`. It forwards the options to the driver. The adapter calls `.setOptions({ useBigInt64: true })` on **every lean read**: `findById`, `getById`, `findOneBy`, `findPage` and the result of `updateById`. A unit test checks this on each path. `countDocuments` returns a number and needs no option.
- `connection.ts` and `transaction.ts` are unchanged. The option is per query, not global.
- Writes: Mongoose casts to `bigint`. The driver serializes a `bigint` as BSON long for every value, also small ones (checked offline: `new Model(...).toObject()` → serialized → `Long`; contrast: a JS number 5 → `Int32`, 2^40 → `Double`).

## 6. BigInt serialization boundary

- The mapper calls `moneyFromPersistence`. DTOs hold ordinary numbers. `JSON.stringify` on a DTO works.
- `mapRecord` rejects a DTO that holds a `bigint` at any depth (`RepositoryOperationError`, "BigIntLeakError"), as it already rejects Documents.
  The walk fails closed: containers nested deeper than 20 levels are rejected (`DtoTooDeepError`), never skipped. Circular references end the walk (each object is visited once). Map and Set contents are checked too.
- No `BigInt.prototype.toJSON` patch. No lossy `Number()` without the exact check. A `bigint` never reaches a Service, Server Action, Route Handler, API payload or Client component.

## 7. Evidence (tests)

- Unit: `tests/money-persistence.test.ts` (conversion, boundaries, rejection, round trip, schema, offline BSON wire type) and `tests/repositories-adapter.test.ts` (`useBigInt64` on every read path, bigint boundary, session, allowlists, leak guard).
- Integration: `tests-integration/money-persistence.integration.test.ts` (real Replica Set via `MONGODB_TEST_URI`; same guards as the other integration tests). It asks the server for the stored type:

```js
col.aggregate([{ $match: { code } }, { $project: { t: { $type: "$price.amount" } } }])   // → "long"
col.countDocuments({ "price.amount": { $type: "long" } })
```

  It checks zero, small, negative, int32 edge, above int32, near the safe boundary, update, transaction commit and rollback, and fail-closed reads of corrupt data. A contrast test shows the driver stores a plain number as `int` or `double`.

## 8. Known limitations and future considerations

- No money filter or sort. The adapter filters on scalar equality only and a `bigint` is rejected there. A domain that needs range queries on money adds a reviewed, specific method.
- Direct use of a Model (outside the adapter) must use `toPersistedMoney` and `useBigInt64` itself. The schema validator still blocks unsafe and non-bigint amounts.
- An aggregation (`$sum`) on long can exceed the safe range. Convert and check with `moneyFromPersistence`. Do not trust a raw aggregate.
- Domain Money is limited to ±(2^53 − 1). If a larger range is ever needed, the Domain type must change (for example to `bigint`). That is a Domain decision, not a storage change.
- No existing data is migrated. There is no business data stored in this format yet. Index and migration tooling is a separate Phase 3 task.
