import {IndexedPassage, ValidationResult} from "../../types.ts"
import {validateAnswer} from "./Validator.ts"
import {generateAnswer} from "./GenerationService.ts"
import {retrieve} from "./RetrievalService.ts"

export async function ask(
    question: string,
    index: IndexedPassage[],
    topK: number = 2
): Promise<ValidationResult> {
    // 1. Validate the question and topK.
    if (question === "") {
        return {
            status: "abstained",
            answer: null,
            source_id: null
        }
    }
    // 2. Call retrieve() to obtain relevant passages.
    const retrieve_output = await retrieve(question, index, topK)
    // 3. Return abstained if there are no retrieved passages.
    if (!retrieve_output) {
        return {
            status: "abstained",
            answer: null,
            source_id: null
        }
    }
    // 4. Call generateAnswer() with the question and retrieval results.
    const answer = await generateAnswer(question, retrieve_output)
    // 5. Parse the returned string using JSON.parse().
    const parsed = JSON.parse(answer);
    // 7. Verify that answer and source_id are strings. and call verification
    return validateAnswer(parsed, retrieve_output)
}