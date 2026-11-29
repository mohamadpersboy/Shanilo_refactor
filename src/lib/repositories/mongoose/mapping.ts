import { Document, Types } from "mongoose";
import { RepositoryOperationError } from "@/lib/repositories/errors";

/**
 * Explicit DTO mapping. A mapper turns one plain ("lean") database record into one DTO.
 * The mapper is written by hand for each domain. There is no automatic `toObject()` copy,
 * so a new database field never reaches the Service layer by accident.
 */
export type DtoMapper<TRaw, TDto> = (raw: Readonly<TRaw>) => TDto;

/** A raw record from a lean query. `_id` is always present. */
export type LeanRecord<TRaw> = TRaw & { readonly _id: Types.ObjectId };

const OBJECT_ID_PATTERN = /^[0-9a-f]{24}$/i;

/** True if the text can be an ObjectId. Used to reject bad ids before any database call. */
export function isObjectIdString(value: unknown): value is string {
  return typeof value === "string" && OBJECT_ID_PATTERN.test(value);
}

/** Convert a raw `_id` to its string form. For use inside mappers. */
export function idToString(id: unknown): string {
  if (id instanceof Types.ObjectId) return id.toHexString();
  if (isObjectIdString(id)) return id;
  throw new RepositoryOperationError("InvalidIdError");
}

/** True for a Mongoose Document or an object that looks like one. */
export function isPersistenceObject(value: unknown): boolean {
  if (value === null || typeof value !== "object") return false;
  return value instanceof Document || "$__" in value || "$isNew" in value;
}

/**
 * Check the whole value tree for persistence objects (Document, subdocument).
 * Arrays and plain objects are walked. `Date` and `ObjectId` are leaf values and are allowed.
 */
function containsPersistenceObject(value: unknown, depth = 0): boolean {
  if (value === null || typeof value !== "object") return false;
  if (isPersistenceObject(value)) return true;
  if (depth > 20) return false;
  if (value instanceof Date || value instanceof Types.ObjectId) return false;
  const children = Array.isArray(value) ? value : Object.values(value);
  return children.some((child) => containsPersistenceObject(child, depth + 1));
}

/** Containers (objects, arrays, Map, Set) may nest at most this deep in a DTO. The root container is level 1. */
const MAX_DTO_DEPTH = 20;

/**
 * Check the whole value tree for a `bigint`. A DTO must hold ordinary numbers only (Money amounts are
 * converted with `moneyFromPersistence`). `JSON.stringify` throws on a `bigint`, and a lossy `Number()`
 * conversion is not allowed, so a `bigint` in a DTO is a programming error.
 *
 * Fail closed:
 * - A `bigint` is found at any level up to `MAX_DTO_DEPTH`.
 * - A container nested deeper than `MAX_DTO_DEPTH` is rejected (`DtoTooDeepError`). It is never skipped,
 *   because a `bigint` below the limit would pass the boundary unseen.
 * - The depth limit is checked on every path, also for an object that was already visited by a shallower path.
 * - A circular reference ends the walk: each object's children are walked once (`WeakSet`). A `bigint` inside a
 *   cycle is still found on the first visit.
 * - Map keys and values and Set values are checked too (`Object.values` does not see them).
 */
function assertNoBigInt(root: unknown): void {
  const seen = new WeakSet<object>();

  const visit = (value: unknown, level: number): void => {
    if (typeof value === "bigint") throw new RepositoryOperationError("BigIntLeakError");
    if (value === null || typeof value !== "object") return;
    if (value instanceof Date || value instanceof Types.ObjectId) return;
    // The depth limit comes BEFORE the `seen` check. It applies to every path. An object first visited through a
    // shallow path must still be rejected when another path reaches it beyond the limit.
    if (level >= MAX_DTO_DEPTH) throw new RepositoryOperationError("DtoTooDeepError"); // this is container number level + 1
    if (seen.has(value)) return;
    seen.add(value);
    const children: Iterable<unknown> =
      value instanceof Map
        ? [...value.keys(), ...value.values()]
        : value instanceof Set
          ? value
          : Array.isArray(value)
            ? value
            : Object.values(value);
    for (const child of children) visit(child, level + 1);
  };

  visit(root, 0);
}

/**
 * Run the mapper on a lean record and verify the result.
 * - The input must not be a Document (the adapter always uses lean queries).
 * - The output must not contain a Document or subdocument anywhere.
 * - The output must not contain a `bigint` anywhere (persistence-only type). Nesting deeper than
 *   `MAX_DTO_DEPTH` containers is rejected, never skipped.
 * A violation is a programming error. It throws `RepositoryOperationError` (no data in the message).
 */
export function mapRecord<TRaw, TDto>(raw: TRaw, mapper: DtoMapper<TRaw, TDto>): TDto {
  if (isPersistenceObject(raw)) throw new RepositoryOperationError("DocumentLeakError");
  const dto = mapper(raw);
  if (containsPersistenceObject(dto)) throw new RepositoryOperationError("DocumentLeakError");
  assertNoBigInt(dto);
  return dto;
}
