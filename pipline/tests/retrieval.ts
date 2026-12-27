// start API bridge first

import {retrieve} from "../src/services/RetrievalService.ts";
import {buildIndex} from "../src/services/IndexingService.ts";
import type { Passage } from "../types.ts";

const passages: Passage[] = [
    { id: "1", text: "The capital of France is Paris." },
    { id: "2", text: "The capital of Germany is Berlin." },
    { id: "3", text: "The capital of Italy is Rome." },
    { id: "4", text: "Water freezes at zero degrees Celsius." },
    { id: "5", text: "Python is a programming language." },
    { id: "6", text: "I use a programming language." },
];

const index = await buildIndex(passages);
const question = "what is python?";
const topK = 3;
const results = await retrieve(question, index, topK);

console.log(results);