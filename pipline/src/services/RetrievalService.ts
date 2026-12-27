import {SearchResult, IndexedPassage} from "../../types.ts";
import { embed } from "../clients/ModelClient.ts";
import { normalize } from "../utils/vector.ts";

// cosine similarity for 768 dimension array
// expect return: cosine similarity
function dotProduct(a: number[], b: number[]): number {
    let sum = 0;
    for (let i = 0; i < a.length; i++) {
        sum += a[i] * b[i];
    }
    return sum;
}

// retrieve for the user input question:
// input -> input_vector -> input_vector vs indexed_passage_vector -> similarity -> sort -> topK
// expect return {id, text, embedding}, {id, text, embedding} [top k]
export async function retrieve(question: string, index: IndexedPassage[], topK: number): Promise<SearchResult[]> {
    // Step 1: Embed the question
    const questionVector = await embed(question);
    // step 2: Normalize the query vector.
    const normalizedQuestionVector = normalize(questionVector);
    // step 3: Calculate similarity against every indexed passage. (user input vs question passage embedding vector)
    const results: SearchResult[] = index.map(passage => {
        const similarity = dotProduct(normalizedQuestionVector, passage.embedding);
        return { passage, similarity };
    });
    // step 4: Sort results in descending order.
    const sortedResults = results.sort((a, b) => b.similarity - a.similarity);
    // step 5: Return top K results.
    return sortedResults.slice(0, topK);
}

