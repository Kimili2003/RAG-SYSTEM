import type { Passage, IndexedPassage } from "../../types.ts";
import { embed } from "../clients/ModelClient.ts";

// normalization math formula
function normalize(vector: number[]): number[] {
    let sum = 0;
    // Step 1: Calculate the sum of squares
    for (const value of vector) {
        sum += value * value;
    }
    // Step 2: Calculate magnitude
    const magnitude = Math.sqrt(sum);

    if (magnitude === 0 || !Number.isFinite(magnitude)) {
        throw new Error("Invalid vector");
    }

    // Step 3: Divide every element by magnitude
    const result: number[] = [];

    for (const value of vector) {
        result.push(value / magnitude);
    }

    return result;
}

// we call the embed model to convert the text into vector and then normalize it
export async function indexPassage(
    passage: Passage
): Promise<IndexedPassage> {
    // convert into vector
    const vector = await embed(passage.text);
    // normalized to vector
    const normalizedVector = normalize(vector);
    // give back IndexedPassage
    return {
        id: passage.id,
        text: passage.text,
        embedding: normalizedVector
    };
}

// we get passages list then process passage(convert into vector then normalize the vector)
export async function buildIndex(
    passages: Passage[]
): Promise<IndexedPassage[]> {
    const indexedPassages: IndexedPassage[] = [];
    for (const passage of passages) {
        const indexedPassage = await indexPassage(passage);
        indexedPassages.push(indexedPassage);
    }
    return indexedPassages;
}