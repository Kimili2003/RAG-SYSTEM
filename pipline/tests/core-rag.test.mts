/// <reference types="node" />
// Core RAG exercises for the pipline project. No network traffic or credentials needed.
// From pipline, if this file is saved under tests, run the first group with
//   node --import tsx --test --test-name-pattern="Step 1" tests/core-rag.test.mts
// Change 1 to 2 or 3, then run all groups with
//   node --import tsx --test tests/core-rag.test.mts
//
// Step 1   Check inputs before retrieve(). Reject invalid topK with RangeError.
//          Blank question or empty index means abstained, with no HTTP calls.
// Step 2   Treat invalid JSON as invalid_response. Keep HTTP errors separate.
// Step 3   Check both fields at runtime before calling validateAnswer().
//          Well-formed strings still go through the existing citation checks.
// Baseline Keep all the existing working behavior as you make the changes.
// invalid_response is a proposed extension of ValidationResult.status in types.ts.
//
// Only the two HTTP calls are simulated. All RAG functions come from this checkout.
import { test, type TestContext } from "node:test";
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const load = (file: string) => import(pathToFileURL(resolve("src/services", file)).href);
const { buildIndex } = await load("IndexingService.ts");
const { ask } = await load("RagService.ts");

const north = { id: "1", text: "The North desk opens at 08:30." };
const south = { id: "2", text: "The South desk opens at 10:15." };
const library = { id: "3", text: "The library closes at 22:00." };
const question = "When does the North desk open?";
const index = [{ ...north, embedding: [1, 0] }, { ...south, embedding: [0, 1] }];
const valid = { answer: "08:30", source_id: "1" };
const empty = (status: string) => ({ status, answer: null, source_id: null });

function mockBridge(t: TestContext, raw = JSON.stringify(valid), status = 200) {
    const calls = { inputs: [] as string[], prompts: [] as string[] };
    const vectors = new Map([
        [north.text, [3, 0]], [south.text, [3, 4]], [library.text, [0, 4]],
        [question, [2, 0]]
    ]);
    t.mock.method(globalThis, "fetch", async (url: string, init: RequestInit) => {
        assert.equal(init.method, "POST");
        const body = JSON.parse(String(init.body));
        if (url.endsWith("/api/model/vector")) {
            calls.inputs.push(body.input);
            const vector = vectors.get(body.input) ?? [2, 0];
            return Response.json({ embeddings: [vector] });
        }
        assert.ok(url.endsWith("/api/model/Open-gen"), "Unexpected model route");
        assert.equal(body.messages[0].role, "system");
        assert.equal(body.messages[1].role, "user");
        calls.prompts.push(body.messages[1].content);
        return new Response(raw, { status });
    });
    return calls;
}

test("Baseline | buildIndex and ask normalize, rank, select the top two and cite the North desk", async t => {
    const calls = mockBridge(t);
    const built = await buildIndex([library, south, north]);
    assert.deepEqual(built[1].embedding, [0.6, 0.8]);
    const result = await ask(question, built);
    assert.deepEqual(result, { status: "answered", ...valid });
    assert.deepEqual(calls.inputs, [library.text, south.text, north.text, question]);
    assert.equal(calls.prompts.length, 1);
    const prompt = calls.prompts[0]!;
    assert.ok(prompt.includes(question));
    assert.ok(prompt.includes(north.text) && prompt.includes(south.text));
    assert.ok(prompt.indexOf(north.text) < prompt.indexOf(south.text));
    assert.ok(!prompt.includes(library.text));
});

test("Step 1 | an empty index abstains before embedding or generation", async t => {
    const calls = mockBridge(t);
    const result = await ask(question, []);
    assert.deepEqual(calls, { inputs: [], prompts: [] });
    assert.deepEqual(result, empty("abstained"));
});

test("Step 1 | empty or whitespace-only questions skip both model calls", async t => {
    const calls = mockBridge(t);
    for (const text of ["", "  \t\n "]) {
        assert.deepEqual(await ask(text, index), empty("abstained"));
    }
    assert.deepEqual(calls, { inputs: [], prompts: [] });
});

test("Step 1 | invalid topK rejects before any model call", async t => {
    const calls = mockBridge(t);
    for (const k of [0, -1, 1.5, NaN, Infinity]) {
        await assert.rejects(ask(question, index, k), RangeError);
    }
    assert.deepEqual(calls, { inputs: [], prompts: [] });
});

test("Baseline | two empty strings mean the model found no answer", async t => {
    mockBridge(t, '{"answer":"", "source_id":""}');
    assert.deepEqual(await ask(question, index), empty("abstained"));
});

test("Baseline | a quote from one passage cannot use another passage's ID", async t => {
    mockBridge(t, '{"answer":"08:30", "source_id":"2"}');
    assert.deepEqual(await ask(question, index), empty("invalid_grounding"));
});

test("Baseline | a valid quote from outside topK cannot be cited", async t => {
    mockBridge(t, '{"answer":"10:15", "source_id":"2"}');
    assert.deepEqual(await ask(question, index, 1), empty("invalid_grounding"));
});

test("Baseline | one empty field is invalid grounding", async t => {
    mockBridge(t, '{"answer":"08:30", "source_id":""}');
    assert.deepEqual(await ask(question, index), empty("invalid_grounding"));
});

test("Step 2 | malformed JSON returns invalid_response", async t => {
    mockBridge(t, "{broken");
    assert.deepEqual(await ask(question, index), empty("invalid_response"));
});

for (const [name, raw] of [
    ["JSON null", "null"],
    ["missing source_id", '{"answer":"08:30"}'],
    ["numeric source_id", '{"answer":"08:30","source_id":1}'],
    ["non-string answer", '{"answer":["08:30"],"source_id":"1"}'],
] as const) {
    test("Step 3 | " + name + " returns invalid_response", async t => {
        mockBridge(t, raw);
        assert.deepEqual(await ask(question, index), empty("invalid_response"));
    });
}

test("Baseline | a model service failure remains visible to the caller", async t => {
    mockBridge(t, "Service unavailable", 503);
    await assert.rejects(ask(question, index), /503/);
});
