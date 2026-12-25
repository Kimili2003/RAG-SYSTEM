# RAG system

Retrieval-augmented generation (RAG) lets a model answer questions using your documents. The pipeline searches by **vector** and sends the matching **text** to the model as evidence.

## System map

🟦 **`pipline`** owns the documents, vectors and retrieval logic.  
🟩 **`model_request`** runs the Express API at `http://localhost:3000/api/model` and calls the models.

### 1 · Indexing — working

| 🟦 `pipline` | HTTP | 🟩 `model_request` | Local API | Model |
| :---: | :---: | :---: | :---: | :---: |
| `embed(text)` | **→** | `POST /vector` | **→** | **Nomic** |
| | | | | **↓** |
| **Normalize and store** | **←** | `embeddings` array | **←** | **768 values** |

### 2 · Answering a question — planned integration

| 🟦 `pipline` | HTTP | 🟩 `model_request` | Cloud API | Model |
| :---: | :---: | :---: | :---: | :---: |
| **Question + retrieved text** | **→** | `POST /Open-gen` | **→** | **OpenAI** |
| | | | | **↓** |
| **Check the source** | **←** | Plain text | **←** | **Draft answer** |

The bridge already exposes the two routes shown above. The pipeline can build an in-memory index today. It still needs to retrieve passages, call the generation route and verify the answer.

## Quick start

Run these commands from the repository root. You need npm, Ollama and Node.js with native TypeScript support. The examples use Node.js 23.6.0. The folder is spelled `pipline` in this repository.

### Initialize once

Open the Ollama app or run `ollama serve` in a separate terminal. Skip this step if Ollama is already running.

```bash
npm --prefix model_request install express@5
npm --prefix pipline install
ollama pull nomic-embed-text:v1.5
```

The bridge imports Express but its current package manifest omits it. The first command adds that dependency. Indexing runs locally without an OpenAI key.

### Terminal 1 · Start the API bridge

```bash
npm --prefix model_request start
```

Leave this terminal open after `Server running on port 3000` appears. If the bridge is already running, reuse it.

### Terminal 2 · Run the pipeline

```bash
(cd pipline && node --import tsx tests/indexing.ts)
```

The test prints three indexed passages about France, Germany and Italy. Each record contains an ID, the original text and a vector. The process exits after printing the results. The pipeline is a library, so it does not need a second HTTP server.

To use OpenAI for generation, set `OPENAI_API_KEY` in `model_request/.env` before starting the bridge. Keep that file out of Git.

## Indexing · Follow one passage

> **D1** · The service desk opens at 08:30.

Read from top to bottom. The arrows show when data crosses from one module to the other. The passage ID stays in `pipline`. Ollama runs the `nomic-embed-text:v1.5` model locally.

| 🟦 `pipline` | Connection | 🟩 `model_request` |
| :---: | :---: | :---: |
| **①** `buildIndex(passages)` | | |
| ↓ | | |
| **②** `indexPassage(D1)` | | |
| ↓ | | |
| **③** `embed(D1.text)` | **Text →** | **④** `POST /api/model/vector` |
| | | ↓ |
| | | **⑤** `getEmbeddings()` calls Ollama |
| | | ↓ |
| **⑦** Read `embeddings[0]` | **← JSON** | **⑥** Return the model response |
| ↓ | | |
| **⑧** `normalize(vector)` | | |
| ↓ | | |
| **⑨** Append `IndexedPassage` | | |

The result keeps the ID, original text and unit vector together. `buildIndex()` repeats this process for each passage in input order.

| ID | Original text | Dimensions | Vector length |
| :--- | :--- | ---: | ---: |
| D1 | The service desk opens at 08:30. | 768 | 1.000 |

The index lives in memory until the process exits.

## Retrieval and generation · Planned

> **Question** · When does the service desk open?

| Step | 🟦 `pipline` | Connection | 🟩 `model_request` |
| :---: | :--- | :---: | :--- |
| **1** | Select the collection version | | |
| **2** | Embed the question | **→** | `POST /vector` calls Nomic |
| **3** | Normalize the question vector | **←** | Return the embedding |
| **4** | Rank passages by dot product and select the top matches | | |
| **5** | Send the question and matched passages | **→** | `getOpenAI()` calls OpenAI |
| **6** | Check the draft against the retrieved text | **←** | Return the draft answer |

| Does the cited passage support the answer? | Result |
| :--- | :--- |
| **Yes** → D1 contains the opening time | Return **08:30** and cite **D1**. |
| **No** → The passages lack an opening time | Report insufficient evidence. |

**Why use the same embedding model?** The question and the passages need to share a vector space. With normalized vectors, their dot product equals cosine similarity.

**Optional cache** · After step 3, a valid semantic cache hit can skip steps 4–6. Store verified answers under the collection ID and version. If D1 changes to 09:00, new questions use the new index and skip the old cached answer.

## API reference

| Route | Request fields | Response |
| :--- | :--- | :--- |
| `POST /api/model/vector` | `input` as text | JSON containing an `embeddings` array |
| `POST /api/model/Open-gen` | `model` and `messages` | Plain answer text |

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| `ECONNREFUSED` on port 3000 | Start the bridge in terminal 1. |
| `HTTP 500` from `/vector` | Run `ollama list` and check that `nomic-embed-text:v1.5` is installed. |
| `Cannot find package 'express'` | Run the first initialization command from the repository root. |
| `EADDRINUSE` on port 3000 | Check whether the bridge is already running before starting a second copy. |
