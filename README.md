# RAG system

This TypeScript RAG system ranks passages by cosine similarity, asks OpenAI for a short answer and checks that the cited passage contains the answer. The [collection service](#collection-data-model) lets callers replace an index while existing readers keep their original version.

## System map

🟦 **`pipline`** manages versioned indexes, retrieves passages, builds prompts and checks citations.  
🟩 **`model_request`** exposes an Express API at `http://localhost:3000/api/model`. It handles model calls and credentials.

| Stage | 🟦 `pipline` | HTTP | 🟩 `model_request` | Model |
| :--- | :--- | :---: | :--- | :--- |
| **1 · Index** | Send each passage | **Text →** | `POST /vector` | Nomic via Ollama |
| | Normalize and store each vector | **← JSON** | Return embeddings | |
| **2 · Retrieve** | Send the question | **Text →** | `POST /vector` | Nomic via Ollama |
| | Normalize, score and rank | **← JSON** | Return the query vector | |
| **3 · Generate** | Send the question and evidence | **Prompt →** | `POST /Open-gen` | OpenAI |
| | Verify the answer and citation | **← Text** | Return the draft | |

## Quick start

Run the commands from the repository root. The examples use Node.js 23.6.0, npm and Ollama. The folder is spelled `pipline` in this repository. Indexing and retrieval work without an OpenAI key.

### Install once

Start the Ollama app or run `ollama serve` in a separate terminal. If Ollama is already running, reuse it.

```bash
npm --prefix model_request install
npm --prefix pipline install
ollama pull nomic-embed-text:v1.5
```

### Terminal 1 · Start the API bridge

```bash
npm --prefix model_request start
```

Wait for `Server running on port 3000` and **leave this terminal open**. If the bridge is already running, skip this command.

### Terminal 2 · Run the retrieval demo

```bash
(cd pipline && node --import tsx tests/retrieval.ts)
```

In WebStorm, start the bridge before running `pipline/tests/retrieval.ts`. The demo builds its own index, so there is no need to run the indexing test first.

## What the demo returns

[The retrieval demo](pipline/tests/retrieval.ts) indexes six passages and asks **“what is python?”** with `topK = 3`. These scores came from a local run with `nomic-embed-text:v1.5`, rounded to four decimal places.

| Rank | Passage ID | Passage text | Cosine similarity |
| ---: | :---: | :--- | ---: |
| 1 | `5` | Python is a programming language. | **0.8186** |
| 2 | `6` | I use a programming language. | 0.4736 |
| 3 | `3` | The capital of Italy is Rome. | 0.4456 |

**Why did the Italy passage appear?** The retriever returns the three highest scores without applying a minimum similarity threshold. Only the first passage directly answers the question. A high rank alone cannot establish that a passage supports an answer.

## Collection data model

A **collection** is a named group of passages, such as `library`. A **snapshot** pairs one version of that collection with its complete search index. [CollectionService](pipline/src/services/CollectionService.ts) uses a `Map<string, CollectionSnapshot>` to keep the latest snapshot for each collection ID in memory.

### Snapshot definition

The [TypeScript definitions](pipline/types.ts) show what a snapshot contains.

```typescript
export interface Passage {
    id: string;
    text: string;
}

export interface IndexedPassage extends Passage {
    embedding: number[];
}

export interface CollectionSnapshot {
    readonly collectionId: string;
    readonly version: number;
    readonly index: readonly IndexedPassage[];
}
```

| Field | Meaning |
| :--- | :--- |
| `collectionId` | Identifies the collection. A passage ID identifies one passage inside it. |
| `version` | Starts at 1 and advances by one after each successful replacement of **this collection**. |
| `index` | Holds the passages and normalized embeddings built for this version. An empty array means the collection exists but has no evidence. |

TypeScript's `readonly` protects the snapshot fields and array structure at compile time. The passage objects and embedding arrays are still mutable. Treat them as read-only to preserve earlier snapshots.

### CollectionService methods

| Method | Behavior |
| :--- | :--- |
| `createCollection(id, passages)` | Builds and returns the first snapshot. Rejects the request if the ID already exists or another caller creates it during indexing. |
| `publishCollection(id, passages)` | Replaces the entire index of an existing collection and returns its next snapshot. Pass `[]` to clear the evidence. |
| `getSnapshot(id)` | Returns the current snapshot or throws if the ID is unknown. |
| `hasCollection(id)` | Returns a boolean. The current `hasSnapshot(id)` method performs the same lookup. |
| `getGlobalVersion()` | Starts at 0 and counts successful creations and publications across all collections in this service instance. |

### Example · Update library hours

With the bridge and Ollama running, put this example in `pipline/tests/collection-demo.ts` and run `(cd pipline && node --import tsx tests/collection-demo.ts)` from the repository root. It only calls the embedding model.

```typescript
import { CollectionService } from "../src/services/CollectionService.ts";

const collections = new CollectionService();
const first = await collections.createCollection("library", [
    { id: "hours", text: "The library opens at 08:30." }
]);

await collections.publishCollection("library", [
    { id: "hours", text: "The library opens at 09:00." }
]);

const latest = collections.getSnapshot("library");
console.log(first.version, first.index[0]?.text);   // 1 The library opens at 08:30.
console.log(latest.version, latest.index[0]?.text); // 2 The library opens at 09:00.
```

**Concurrent updates.** The service builds a replacement before swapping the map entry. If another writer publishes to the same collection during indexing, the slower writer rejects its update. Failed builds also leave the published snapshot untouched. A reader holding `first` can finish using version 1, even though new lookups return version 2.

Each service instance keeps only the latest snapshot per ID. Snapshots and version counters disappear when the process exits. Capture a snapshot once per request and use that same index throughout. The current `ask()` signature expects a mutable array. Pass `await ask(question, [...latest.index])` to copy the array while sharing the passage objects.

## How the pipeline works

### 1 · Index the passages

[buildIndex()](pipline/src/services/IndexingService.ts) processes each passage in order. The ID stays in the pipeline while the text goes to the bridge.

| 🟦 `pipline` | Connection | 🟩 `model_request` |
| :---: | :---: | :---: |
| `indexPassage(passage)` | | |
| ↓ | | |
| `embed(passage.text)` | **Text →** | `POST /api/model/vector` |
| | | ↓ |
| | | `getEmbeddings()` calls Ollama |
| Read `embeddings[0]` | **← JSON** | Return the model response |
| ↓ | | |
| Normalize the vector | | |
| ↓ | | |
| Store `{ id, text, embedding }` | | |

Each [IndexedPassage](pipline/types.ts) contains the original text, its ID and a 768-dimensional unit vector. The index lives in memory until the process exits.

### 2 · Retrieve the top matches

The [retrieval service](pipline/src/services/RetrievalService.ts) takes a question, an existing index and the number of results to keep.

```typescript
const index = await buildIndex(passages);
const results = await retrieve("what is python?", index, 3);

for (const { passage, similarity } of results) {
    console.log(passage.id, passage.text, similarity.toFixed(4));
}
```

1. [embed()](pipline/src/clients/ModelClient.ts) sends the question to the same model used for the passages.
2. [normalize()](pipline/src/utils/vector.ts) divides each component by the vector length. For unit vectors, the dot product equals cosine similarity.
3. `dotProduct()` scores the question against every indexed passage.
4. `retrieve()` sorts scores from highest to lowest and returns the first `topK` entries as `SearchResult[]`. Each entry contains `{ passage, similarity }`.

Build the index once and reuse it for multiple questions in the same process. This demo makes seven embedding requests — six for passages and one for the question. Each additional question needs one more embedding request.

### 3 · Generate and validate an answer

[ask()](pipline/src/services/RagService.ts) retrieves the top two passages by default. It sends the question, passage IDs and text to the OpenAI route. It parses the returned text as JSON and uses Zod to check that `answer` and `source_id` are strings.

The [validator](pipline/src/services/Validator.ts) returns `answered` when the cited passage is among the retrieved results and contains the answer. This checks the quote, but a matching quote can still answer the wrong question. Two empty strings mean `abstained`. An unsupported citation yields `invalid_grounding`, and malformed JSON or incorrectly typed fields yield `invalid_response`.

## API reference

| Route | JSON request fields | Response |
| :--- | :--- | :--- |
| `POST /api/model/vector` | `input` as text | JSON containing an `embeddings` array |
| `POST /api/model/Open-gen` | `messages` as an array of role/content objects | Model text containing the requested JSON |

The [router](model_request/src/routes/model_request.ts) selects the embedding model. [ModelService](model_request/src/services/ModelService.ts) calls Ollama on port 11434 or OpenAI. For OpenAI generation, set `OPENAI_API_KEY` in `model_request/.env` before starting the bridge. Keep the file out of Git.

## Troubleshooting

| Symptom | What to check |
| :--- | :--- |
| `ECONNREFUSED ::1:3000` or `127.0.0.1:3000` | The client could not reach the bridge. Start it in terminal 1, wait for the startup message and rerun the demo in terminal 2. |
| `EADDRINUSE` on port 3000 | Check whether the bridge is already running before starting another copy. |
| `HTTP 500` from `/vector` | Run `ollama list`. Check that Ollama is running and `nomic-embed-text:v1.5` is installed. |
| `Cannot find package 'express'` | Run `npm --prefix model_request install` from the repository root. |
| `embedding: [Array]` in the results | Node.js shortened the nested array for display. Log `results[0]?.passage.embedding.length` to check its size. |

### Additional checks

```bash
npm --prefix pipline run check
(cd pipline && node --import tsx --test tests/collection.test.ts tests/core-rag.test.mts)
(cd pipline && node --import tsx tests/indexing.ts)
```

The first command checks TypeScript. The second runs the [collection](pipline/tests/collection.test.ts) and [core RAG](pipline/tests/core-rag.test.mts) tests with simulated HTTP responses. The third runs a three-passage indexing example with the bridge running.
