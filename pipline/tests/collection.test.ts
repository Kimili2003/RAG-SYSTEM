/// <reference types="node" />
// Save in pipline/tests. Run from pipline with node --import tsx --test tests/collection.test.ts
import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import { CollectionService } from "../src/services/CollectionService.ts";

const docs = (time: string) => [{ id: "1", text: "Opens at " + time + "." }];
const vector = () => Response.json({ embeddings: [[3, 4]] });

// Intercept HTTP only. buildIndex() and normalization still run.
function fixture(t: TestContext) {
    t.mock.method(globalThis, "fetch", async () => vector());
    return new CollectionService();
}

test("Missing IDs return false, including a Map property name", t => {
    const service = fixture(t);
    assert.equal(service.hasCollection("library"), false);
    assert.equal(service.hasCollection("size"), false);
    assert.throws(() => service.getSnapshot("library"));
});

test("Creation publishes version 1 and rejects duplicates", async t => {
    const service = fixture(t);
    const first = await service.createCollection("library", docs("08:30"));
    assert.equal(service.hasCollection("library"), true);
    assert.equal(first.version, 1);
    assert.equal(first.collectionId, "library");
    assert.deepEqual(first.index[0]?.embedding, [0.6, 0.8]);
    await assert.rejects(service.createCollection("library", docs("09:00")));
    assert.equal(service.getSnapshot("library"), first);
    assert.equal(service.getGlobalVersion(), 1);
});

test("Publishing a missing collection fails without changing globalVersion", async t => {
    const service = fixture(t);
    await assert.rejects(service.publishCollection("library", docs("09:00")));
    assert.equal(service.getGlobalVersion(), 0);
});

test("An update preserves both the old snapshot and unrelated collections", async t => {
    const service = fixture(t);
    const first = await service.createCollection("library", docs("08:30"));
    const other = await service.createCollection("cafe", docs("10:00"));
    const next = await service.publishCollection("library", docs("09:00"));
    assert.equal(first.version, 1);
    assert.equal(first.index[0]?.text, "Opens at 08:30.");
    assert.equal(next.version, 2);
    assert.equal(next.index[0]?.text, "Opens at 09:00.");
    assert.equal(service.getSnapshot("library"), next);
    assert.equal(service.getSnapshot("cafe"), other);
    assert.equal(service.getGlobalVersion(), 3);
});

test("An empty publication removes the evidence and advances the version", async t => {
    const service = fixture(t);
    await service.createCollection("library", docs("08:30"));
    const empty = await service.publishCollection("library", []);
    assert.deepEqual(empty.index, []);
    assert.equal(empty.version, 2);
    assert.equal(service.getGlobalVersion(), 2);
});

test("Failed indexing leaves the current snapshot unchanged", async t => {
    const service = fixture(t);
    const first = await service.createCollection("library", docs("08:30"));
    globalThis.fetch = async () => new Response("Unavailable", { status: 503 });
    await assert.rejects(service.publishCollection("library", docs("09:00")));
    assert.equal(service.getSnapshot("library"), first);
    assert.equal(service.getGlobalVersion(), 1);
});

// Pause the first writer's embedding so the second writer finishes first.
// No timers or external model calls are involved.
for (const operation of ["createCollection", "publishCollection"] as const) {
    test(operation + " rejects a slow writer after a competing write", async t => {
        const service = fixture(t);
        const updating = operation === "publishCollection";
        if (updating) await service.createCollection("library", docs("08:30"));

        let release!: (response: Response) => void;
        const delayed = new Promise<Response>(resolve => { release = resolve; });
        let first = true;
        globalThis.fetch = async () => {
            if (!first) return vector();
            first = false;
            return delayed;
        };

        const slow = service[operation]("library", docs("09:00"));
        const fast = service[operation]("library", docs("10:15"));
        const settled = Promise.allSettled([slow, fast]);
        try {
            await fast;
        } finally {
            release(vector());
        }
        const [oldWrite, newWrite] = await settled;
        assert.equal(newWrite.status, "fulfilled");
        assert.equal(oldWrite.status, "rejected");
        const snapshot = service.getSnapshot("library");
        assert.equal(snapshot.index[0]?.text, "Opens at 10:15.");
        assert.equal(snapshot.version, updating ? 2 : 1);
        assert.equal(service.getGlobalVersion(), updating ? 2 : 1);
    });
}
