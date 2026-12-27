# RAG system

This TypeScript project finds passages that match a question. It embeds the passages and question with the same local model, then ranks them by cosine similarity.

**Working** · Indexing and retrieval run locally. The OpenAI route is available separately.  
**Next** · Connect the retrieved evidence to OpenAI and verify each answer against its source.

## System map

🟦 **`pipline`** builds the in-memory index, scores passages and selects the top matches.  
🟩 **`model_request`** exposes an Express API at `http://localhost:3000/api/model`. It handles model calls and credentials.

| Stage | 🟦 `pipline` | HTTP | 🟩 `model_request` | Model |
| :--- | :--- | :---: | :--- | :--- |
| **1 · Index** | Send each passage | **Text →** | `POST /vector` | Nomic via Ollama |
| | Normalize and store each vector | **← JSON** | Return embeddings | |
| **2 · Retrieve** | Send the question | **Text →** | `POST /vector` | Nomic via Ollama |
| | Normalize, score and rank | **← JSON** | Return the query vector | |
| **3 · Generate** *(planned)* | Send the question and evidence | **Prompt →** | `POST /Open-gen` | OpenAI |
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

### 3 · Generate a grounded answer *(planned)*

The pipeline will pass the question, retrieved text and passage IDs to the OpenAI route. It will check the draft against the cited passage and report insufficient evidence when the passages do not support an answer.

For the demo question, passage **5** supports the answer **“Python is a programming language.”**

## API reference

| Route | JSON request fields | Response |
| :--- | :--- | :--- |
| `POST /api/model/vector` | `input` as text | JSON containing an `embeddings` array |
| `POST /api/model/Open-gen` | `model` and `messages` | Plain answer text |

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
(cd pipline && node --import tsx tests/indexing.ts)
```

The first command checks TypeScript. The second runs a separate three-passage indexing example with the bridge running.
