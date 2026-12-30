import {
    QuestionSchema,
    TopKSchema,
    GeneratedAnswerSchema,
    type IndexedPassage,
    type ValidationResult
} from "../../types.ts";

import { validateAnswer } from "./Validator.ts";
import { generateAnswer } from "./GenerationService.ts";
import { retrieve } from "./RetrievalService.ts";

export async function ask(
    question: string,
    index: IndexedPassage[],
    topK: number = 2
): Promise<ValidationResult> {

    // 1. Validate the input using Zod
    const query = QuestionSchema.safeParse(question);
    const k = TopKSchema.safeParse(topK);

    if (!k.success) {
        throw new RangeError("topK must be a positive integer");
    }

    // 2. Define reusable return values
    const abstained: ValidationResult = {
        status: "abstained",
        answer: null,
        source_id: null
    };

    const invalidResponse: ValidationResult = {
        status: "invalid_response",
        answer: null,
        source_id: null
    };

    // 3. Check the question and index
    if (!query.success || index.length === 0) {
        return abstained;
    }

    // 4. Retrieve the top K relevant passages
    const results = await retrieve(query.data, index, k.data);

    if (results.length === 0) {
        return abstained;
    }

    // 5. Construct the prompt and generate an answer
    const rawAnswer = await generateAnswer(query.data, results);

    // 6. Parse the raw LLM response
    let parsed: unknown;

    try {
        parsed = JSON.parse(rawAnswer);
    } catch {
        return invalidResponse;
    }

    // 7. Validate the response structure using Zod
    const checked = GeneratedAnswerSchema.safeParse(parsed);

    if (!checked.success) {
        return invalidResponse;
    }

    // 8. Verify the supporting evidence
    return validateAnswer(checked.data, results);
}