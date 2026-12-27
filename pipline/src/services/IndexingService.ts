import type { Passage, IndexedPassage } from "../../types.ts";
import { embed } from "../clients/ModelClient.ts";
import {normalize} from "../utils/vector.ts";

// we call the embed model to convert the text into vector and then normalize it
// expect return: {id, text, embedding}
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
// expect return: [{id, text, embedding}, {id, text, embedding}, .... {id, text, embedding}]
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