import { describe, expect, it } from "../test-support/expect.mjs";
import { BadRequestError, ConflictError, NotFoundError } from "./contracts.ts";
import { InMemoryArtifactService, InMemoryArtifactStore, sha256, storageKey, validateArtifactInput } from "./artifact-service.ts";

const context = (tenantId: string) => ({ tenantId, subject: "user", scopes: [] });

describe("artifact validation", () => {
  it("validates name, contentType and metadata", () => {
    expect(validateArtifactInput({ name: "  report.pdf  ", contentType: "application/pdf" }).name).toBe("report.pdf");
    expect(validateArtifactInput({ name: "x", contentType: "text/plain" }).contentType).toBe("text/plain");
    expect(() => validateArtifactInput({ name: "", contentType: "text/plain" })).toThrow(BadRequestError);
    expect(() => validateArtifactInput({ name: "x", contentType: "" })).toThrow(BadRequestError);
  });

  it("computes stable sha256 checksums", () => {
    expect(sha256(Buffer.from("hello"))).toBe(sha256(Buffer.from("hello")));
    expect(sha256(Buffer.from("hello"))).not.toBe(sha256(Buffer.from("world")));
  });

  it("builds tenant-namespaced storage keys (FR-003)", () => {
    expect(storageKey("tenant-a", "art-1", 1)).toBe("tenant-a/art-1/v1");
    expect(storageKey("tenant-a", "art-1", 2)).toBe("tenant-a/art-1/v2");
  });
});

describe("InMemoryArtifactStore", () => {
  it("round-trips bytes and isolates tenants (TST-004)", async () => {
    const store = new InMemoryArtifactStore();
    await store.upload("t1", "key/1", Buffer.from("data-t1"), "text/plain");
    await store.upload("t2", "key/1", Buffer.from("data-t2"), "text/plain");
    expect((await store.download("t1", "key/1")).toString()).toBe("data-t1");
    expect((await store.download("t2", "key/1")).toString()).toBe("data-t2");
    await expect(store.download("t1", "missing")).rejects.toThrow(NotFoundError);
  });
});

describe("InMemoryArtifactService", () => {
  it("supports CRUD, versioning, download authorization and tenant isolation (FR-001/003, TST-004)", async () => {
    const service = new InMemoryArtifactService();
    const a = context("tenant-a");
    const b = context("tenant-b");

    const created = await service.create(a, { name: "report.pdf", contentType: "application/pdf", metadata: { owner: "alice" } }, Buffer.from("pdf-bytes-v1"));
    expect(created.name).toBe("report.pdf");
    expect(created.currentVersion).toBe(1);
    expect(created.size).toBeGreaterThan(0);
    expect(created.checksum).toBe(sha256(Buffer.from("pdf-bytes-v1")));

    // Duplicate name in same tenant -> 409
    await expect(service.create(a, { name: "report.pdf", contentType: "application/pdf" }, Buffer.from("x"))).rejects.toThrow(ConflictError);

    // list is tenant-specific
    expect(await service.list(a)).toHaveLength(1);
    expect(await service.list(b)).toHaveLength(0);

    // cross-tenant get hides -> 404
    await expect(service.get(b, created.id)).rejects.toThrow(NotFoundError);

    // update metadata
    const updated = await service.update(a, created.id, { metadata: { owner: "bob" } });
    expect(updated.metadata).toEqual({ owner: "bob" });

    // versioning (FR-001)
    const v2 = await service.uploadVersion(a, created.id, Buffer.from("pdf-bytes-v2"), "second revision");
    expect(v2.version).toBe(2);
    const versions = await service.versions(a, created.id);
    expect(versions).toHaveLength(2);
    expect(versions[1]!.changelog).toBe("second revision");

    // download authorization (FR-003)
    const dl = await service.download(a, created.id);
    expect(dl.body.toString()).toBe("pdf-bytes-v2");

    // download a specific version
    const dl1 = await service.download(a, created.id, 1);
    expect(dl1.body.toString()).toBe("pdf-bytes-v1");

    // cross-tenant download -> 404
    await expect(service.download(b, created.id)).rejects.toThrow(NotFoundError);

    // archive
    await service.remove(a, created.id);
    await expect(service.download(a, created.id)).rejects.toThrow(BadRequestError);
    expect(await service.list(a)).toHaveLength(0);
  });

  it("rejects signed URLs for InMemory store (no S3)", async () => {
    const service = new InMemoryArtifactService();
    const a = context("t");
    const created = await service.create(a, { name: "x", contentType: "text/plain" }, Buffer.from("x"));
    await expect(service.getSignedUrl(a, created.id)).rejects.toThrow(BadRequestError);
  });
});
