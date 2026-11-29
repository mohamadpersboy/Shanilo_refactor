import { describe, expect, it } from "vitest";
import { Schema, Types, model } from "mongoose";
import {
  DEFAULT_PAGE_SIZE,
  MAX_PAGE,
  MAX_PAGE_SIZE,
  NO_SESSION,
  paginationParams,
  repositoryContext,
} from "@/lib/repositories/types";
import {
  DuplicateKeyError,
  RepositoryOperationError,
  isDuplicateKeyError,
  mapRepositoryError,
  recordNotFound,
} from "@/lib/repositories/errors";
import { idToString, isObjectIdString, mapRecord } from "@/lib/repositories/mongoose/mapping";
import { buildPage, toSkipLimit } from "@/lib/repositories/mongoose/pagination";
import {
  AppError,
  DatabaseConnectionError,
  DatabaseTransactionError,
  NotFoundError,
  ValidationError,
  toErrorResponse,
} from "@/lib/errors";

const SECRET = "mongodb://dbuser:s3cretPass@secret-host.internal:27017/shanilo";

function driverError(name: string, code?: number) {
  const error = new Error(`E11000 duplicate key at ${SECRET} dup key: { email: "a@b.c" }`, { cause: new Error(SECRET) });
  error.name = name;
  return Object.assign(error, code === undefined ? {} : { code });
}

describe("RepositoryContext", () => {
  it("has no session by default", () => {
    expect(NO_SESSION.session).toBeUndefined();
    expect(repositoryContext().session).toBeUndefined();
    expect(Object.isFrozen(NO_SESSION)).toBe(true);
  });

  it("carries the explicit session unchanged", () => {
    const session = { id: "fake-session" } as never;
    const ctx = repositoryContext(session);
    expect(ctx.session).toBe(session);
    expect(Object.isFrozen(ctx)).toBe(true);
  });
});

describe("paginationParams", () => {
  it("uses defaults when nothing is given", () => {
    expect(paginationParams()).toEqual({ page: 1, pageSize: DEFAULT_PAGE_SIZE });
    expect(paginationParams({})).toEqual({ page: 1, pageSize: DEFAULT_PAGE_SIZE });
  });

  it("accepts the boundary values", () => {
    expect(paginationParams({ page: 1, pageSize: 1 })).toEqual({ page: 1, pageSize: 1 });
    expect(paginationParams({ page: MAX_PAGE, pageSize: MAX_PAGE_SIZE })).toEqual({
      page: MAX_PAGE,
      pageSize: MAX_PAGE_SIZE,
    });
  });

  it("rejects a page size above the maximum (no silent clamp)", () => {
    expect(() => paginationParams({ pageSize: MAX_PAGE_SIZE + 1 })).toThrow(ValidationError);
    expect(() => paginationParams({ pageSize: 1_000_000 })).toThrow(ValidationError);
  });

  it("rejects a page above the maximum", () => {
    expect(() => paginationParams({ page: MAX_PAGE + 1 })).toThrow(ValidationError);
  });

  it.each([0, -1, 1.5, NaN, Infinity, "2", null, {}, [], true, Number.MAX_SAFE_INTEGER + 1])(
    "rejects invalid value %s",
    (bad) => {
      expect(() => paginationParams({ page: bad })).toThrow(ValidationError);
      expect(() => paginationParams({ pageSize: bad })).toThrow(ValidationError);
    },
  );

  it("returns a frozen object and does not echo the input in the message", () => {
    expect(Object.isFrozen(paginationParams({ page: 2 }))).toBe(true);
    try {
      paginationParams({ pageSize: 987654 });
    } catch (e) {
      expect((e as Error).message).not.toContain("987654");
    }
  });
});

describe("skip and limit, page building", () => {
  it("computes offset from the page", () => {
    expect(toSkipLimit({ page: 1, pageSize: 20 })).toEqual({ skip: 0, limit: 20 });
    expect(toSkipLimit({ page: 3, pageSize: 10 })).toEqual({ skip: 20, limit: 10 });
  });

  it("builds an immutable page with a copied items array", () => {
    const source = [{ a: 1 }, { a: 2 }];
    const page = buildPage(source, { page: 2, pageSize: 2 }, 7);
    expect(page).toEqual({ items: [{ a: 1 }, { a: 2 }], page: 2, pageSize: 2, total: 7 });
    expect(Object.isFrozen(page)).toBe(true);
    expect(Object.isFrozen(page.items)).toBe(true);
    source.push({ a: 3 });
    expect(page.items).toHaveLength(2);
  });
});

describe("error mapping", () => {
  it("maps MongoServerError 11000 to DuplicateKeyError", () => {
    const mapped = mapRepositoryError(driverError("MongoServerError", 11000));
    expect(mapped).toBeInstanceOf(DuplicateKeyError);
    expect(mapped.code).toBe("REPOSITORY_DUPLICATE_KEY");
    expect(mapped.status).toBe(409);
  });

  it("also maps a bulk write duplicate (11000)", () => {
    expect(mapRepositoryError(driverError("MongoBulkWriteError", 11000))).toBeInstanceOf(DuplicateKeyError);
  });

  it("does not treat other codes or other names as duplicate key", () => {
    expect(isDuplicateKeyError(driverError("MongoServerError", 11001))).toBe(false);
    expect(isDuplicateKeyError(driverError("MongoServerError"))).toBe(false);
    expect(isDuplicateKeyError(driverError("SomeOtherError", 11000))).toBe(false);
    expect(isDuplicateKeyError("11000")).toBe(false);
    expect(isDuplicateKeyError({ name: "MongoServerError", code: 11000 })).toBe(false);
  });

  it("maps unknown errors to RepositoryOperationError, not NotFound or DuplicateKey", () => {
    for (const input of [driverError("MongoServerError", 50), driverError("CastError"), new Error("x"), "boom", null, 42]) {
      const mapped = mapRepositoryError(input);
      expect(mapped).toBeInstanceOf(RepositoryOperationError);
      expect(mapped).not.toBeInstanceOf(DuplicateKeyError);
      expect(mapped).not.toBeInstanceOf(NotFoundError);
      expect(mapped.status).toBe(500);
    }
    expect((mapRepositoryError(driverError("MongoServerError", 50)) as RepositoryOperationError).driverErrorName).toBe(
      "MongoServerError",
    );
    expect((mapRepositoryError("boom") as RepositoryOperationError).driverErrorName).toBe("UnknownError");
  });

  it("never leaks driver text, keys, values, host or credentials", () => {
    for (const input of [driverError("MongoServerError", 11000), driverError("MongoNetworkError")]) {
      const mapped = mapRepositoryError(input);
      const text = [mapped.message, JSON.stringify(mapped), mapped.stack?.split("\n")[0] ?? ""].join(" ");
      expect(text).not.toMatch(/s3cretPass|secret-host|27017|dbuser|a@b\.c|E11000|dup key/);
      expect(mapped.cause).toBeUndefined();
      expect(JSON.stringify(toErrorResponse(mapped))).not.toMatch(/s3cretPass|secret-host|E11000/);
    }
  });

  it("passes application errors through unchanged", () => {
    const errors: AppError[] = [
      new NotFoundError("x"),
      new ValidationError("y"),
      new DatabaseConnectionError("connect_failed"),
      new DatabaseTransactionError("commit_failed"),
    ];
    for (const e of errors) expect(mapRepositoryError(e)).toBe(e);
  });

  it("uses the existing NotFoundError for missing records, with a fixed message", () => {
    const e = recordNotFound();
    expect(e).toBeInstanceOf(NotFoundError);
    expect(e.status).toBe(404);
    expect(e.message).toBe("Record not found");
  });

  it("returns a generic 500 response for unknown failures and 409 for duplicates", () => {
    expect(toErrorResponse(mapRepositoryError(new Error("x"))).status).toBe(500);
    expect(toErrorResponse(mapRepositoryError(driverError("MongoServerError", 11000))).status).toBe(409);
  });
});

// A real Mongoose Document, built from a throw-away model. It never connects to a database.
const LeakModel = model("RepoCoreLeakTest", new Schema({ a: Number }));
const makeDocument = () => new LeakModel({ a: 1 });

describe("DTO mapping", () => {
  const id = new Types.ObjectId();

  it("maps a plain record explicitly (extra fields are not copied)", () => {
    const dto = mapRecord({ _id: id, name: "n", secretField: "x", __v: 3 }, (r) => ({ id: idToString(r._id), name: r.name }));
    expect(dto).toEqual({ id: id.toHexString(), name: "n" });
    expect(dto).not.toHaveProperty("secretField");
    expect(dto).not.toHaveProperty("__v");
    expect(Object.getPrototypeOf(dto)).toBe(Object.prototype);
  });

  it("rejects a Mongoose Document as input", () => {
    const doc = makeDocument();
    expect(() => mapRecord(doc, () => ({ ok: true }))).toThrow(RepositoryOperationError);
  });

  it("rejects a mapper that returns a Document, at any depth", () => {
    const doc = makeDocument();
    expect(() => mapRecord({}, () => doc)).toThrow(RepositoryOperationError);
    expect(() => mapRecord({}, () => ({ nested: { list: [doc] } }))).toThrow(RepositoryOperationError);
  });

  it("rejects objects that look like Documents", () => {
    expect(() => mapRecord({}, () => ({ $__: {}, a: 1 }))).toThrow(RepositoryOperationError);
  });

  it("allows Date and ObjectId leaf values", () => {
    expect(() => mapRecord({}, () => ({ at: new Date(), ref: id }))).not.toThrow();
  });

  it("validates ObjectId text", () => {
    expect(isObjectIdString(id.toHexString())).toBe(true);
    for (const bad of ["", "abc", "zzzzzzzzzzzzzzzzzzzzzzzz", "123456789012", { $ne: null }, 5, null]) {
      expect(isObjectIdString(bad)).toBe(false);
    }
    expect(() => idToString("nope")).toThrow(RepositoryOperationError);
  });
});

// Deep and circular bigint detection. The traversal limit is 20 nested containers. Beyond it the DTO is
// rejected (fail closed). It is never skipped, because a bigint below the limit could pass the boundary unseen.
describe("DTO bigint detection: depth limit and cycles", () => {
  const LIMIT = 20;

  /** `levels` nested objects, with `leaf` inside the innermost one. `nest(1, x)` is `{ a: x }`. */
  function nest(levels: number, leaf: unknown): Record<string, unknown> {
    let value: unknown = leaf;
    for (let i = 0; i < levels; i += 1) value = { a: value };
    return value as Record<string, unknown>;
  }

  /** Same, with arrays as the containers. */
  function nestArrays(levels: number, leaf: unknown): unknown[] {
    let value: unknown = leaf;
    for (let i = 0; i < levels; i += 1) value = [value];
    return value as unknown[];
  }

  const run = (dto: unknown) => mapRecord({}, () => dto);

  function failure(dto: unknown): RepositoryOperationError {
    try {
      run(dto);
    } catch (e) {
      expect(e).toBeInstanceOf(RepositoryOperationError);
      return e as RepositoryOperationError;
    }
    throw new Error("expected the DTO to be rejected");
  }

  it("still rejects a shallow nested bigint", () => {
    expect(failure({ a: { b: [{ c: 1n }] } }).driverErrorName).toBe("BigIntLeakError");
    expect(failure(nest(1, 5n)).driverErrorName).toBe("BigIntLeakError");
    expect(failure(nestArrays(3, 5n)).driverErrorName).toBe("BigIntLeakError");
  });

  it("detects a bigint at the depth limit (20 nested containers)", () => {
    expect(failure(nest(LIMIT, 5n)).driverErrorName).toBe("BigIntLeakError");
    expect(failure(nestArrays(LIMIT, 5n)).driverErrorName).toBe("BigIntLeakError");
  });

  it.each([21, 22, 25, 50, 500, 5000])("rejects a bigint nested %d containers deep (never lets it pass)", (levels) => {
    const error = failure(nest(levels, 5n));
    expect(["BigIntLeakError", "DtoTooDeepError"]).toContain(error.driverErrorName);
    expect(() => failure(nestArrays(levels, 5n))).not.toThrow();
  });

  it("rejects a DTO nested beyond the limit even when it holds no bigint (fail closed)", () => {
    expect(failure(nest(LIMIT + 1, 1)).driverErrorName).toBe("DtoTooDeepError");
    expect(failure(nest(100, "x")).driverErrorName).toBe("DtoTooDeepError");
    expect(failure(nestArrays(LIMIT + 1, 1)).driverErrorName).toBe("DtoTooDeepError");
  });

  it("does not crash on extreme nesting (the traversal stops at the limit)", () => {
    expect(failure(nest(100_000, 5n)).driverErrorName).toBe("DtoTooDeepError");
  });

  it("accepts a deeply nested DTO without bigint within the limit and returns it unchanged", () => {
    for (const dto of [nest(LIMIT, 1), nestArrays(LIMIT, "x"), nest(LIMIT, null), nest(LIMIT, new Date(0))]) {
      expect(run(dto)).toBe(dto);
    }
  });

  it("accepts ordinary supported values at any breadth", () => {
    const wide = { list: Array.from({ length: 5000 }, (_, i) => ({ i, id: new Types.ObjectId(), at: new Date(i) })) };
    expect(run(wide)).toBe(wide);
  });

  it("terminates on a circular reference and still finds a bigint in it", () => {
    const a: Record<string, unknown> = { name: "a" };
    a.self = a;
    a.list = [a, { back: a }];
    expect(run(a)).toBe(a); // no bigint: terminates, no stack overflow, no hang

    const b: Record<string, unknown> = { name: "b" };
    b.self = b;
    b.deep = nest(3, 7n);
    expect(failure(b).driverErrorName).toBe("BigIntLeakError");

    const c: unknown[] = [1];
    c.push(c, [2n]);
    expect(failure(c).driverErrorName).toBe("BigIntLeakError");
  });

  it("finds a bigint that sits behind a cycle between two objects", () => {
    const x: Record<string, unknown> = {};
    const y: Record<string, unknown> = { x };
    x.y = y;
    x.leak = { amount: 5n };
    expect(failure(y).driverErrorName).toBe("BigIntLeakError");
  });

  it("checks a shared (non-circular) object once and still catches its bigint", () => {
    const shared = { amount: 5n };
    expect(failure({ first: shared, second: shared }).driverErrorName).toBe("BigIntLeakError");
    const clean = { n: 1 };
    const dto = { first: clean, second: clean };
    expect(run(dto)).toBe(dto);
  });

  describe("a shared object reached by a shallow path and by a path beyond the depth limit", () => {
    // The shallow visit must not hide the deep one. The depth limit applies to every path, not only the first.
    // In `{ shallow: s, deep: nest(n, s) }` the root is level 0 and `s` sits at level n + 1 on the deep path.
    // The limit is 20 containers, so `s` at level 20 (n = 19) is the 21st container and must be rejected.
    const shared = () => ({ id: "shared", amount: 1 });

    it("rejects the deep path even though the object was already visited through the shallow path", () => {
      const s = shared();
      const dto = { shallow: s, deep: nest(LIMIT - 1, s) }; // `shallow` is visited first, so `s` is already "seen"
      expect(failure(dto).driverErrorName).toBe("DtoTooDeepError");
    });

    it("rejects it when the deep path comes first as well", () => {
      const s = shared();
      expect(failure({ deep: nest(LIMIT - 1, s), shallow: s }).driverErrorName).toBe("DtoTooDeepError");
    });

    it("rejects it through arrays, Map values and Set values", () => {
      const s = shared();
      expect(failure({ shallow: [s], deep: nestArrays(LIMIT - 1, s) }).driverErrorName).toBe("DtoTooDeepError");
      expect(failure({ shallow: s, deep: nest(LIMIT - 2, new Map([["k", s]])) }).driverErrorName).toBe("DtoTooDeepError");
      expect(failure({ shallow: s, deep: nest(LIMIT - 2, new Set([s])) }).driverErrorName).toBe("DtoTooDeepError");
    });

    it("rejects it for a shared object that has children of its own", () => {
      const s = { inner: { list: [{ n: 1 }] } };
      expect(failure({ shallow: s, deep: nest(LIMIT - 1, s) }).driverErrorName).toBe("DtoTooDeepError");
    });

    it("accepts the same shared object when the second path stays within the limit", () => {
      const s = shared();
      const dto = { shallow: s, deep: nest(LIMIT - 2, s) }; // `s` at level 19 = the 20th container
      expect(run(dto)).toBe(dto);
    });

    it("still finds a bigint in a shared object reached by two paths", () => {
      const s = { amount: 5n };
      expect(failure({ shallow: s, other: { again: s } }).driverErrorName).toBe("BigIntLeakError");
    });
  });

  it("looks inside Map and Set values", () => {
    expect(failure({ m: new Map([["k", 5n]]) }).driverErrorName).toBe("BigIntLeakError");
    expect(failure({ m: new Map([[5n, "v"]]) }).driverErrorName).toBe("BigIntLeakError");
    expect(failure({ s: new Set([1, 5n]) }).driverErrorName).toBe("BigIntLeakError");
    const ok = { m: new Map([["k", 1]]), s: new Set(["a"]) };
    expect(run(ok)).toBe(ok);
  });
});
