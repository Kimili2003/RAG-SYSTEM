import {buildIndex} from "../src/services/IndexingService.ts";
import type {Passage} from "../types.ts";
import {IndexedPassage} from "../types.ts";
const passages: Passage[] = [
    { id: "1", text: "The capital of France is Paris." },
    { id: "2", text: "The capital of Germany is Berlin." },
    { id: "3", text: "The capital of Italy is Rome." }
];
let test_returns: IndexedPassage[] = []
test_returns = await buildIndex(passages);

console.log(test_returns);

//success