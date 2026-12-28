import type {GeneratedAnswer, SearchResult, ValidationResult} from "../../types.ts";

// validation is going to make sure we get the ideal response from LLM to return to the user
export function validateAnswer(
    answer: GeneratedAnswer,
    results: SearchResult[]
): ValidationResult {

    const text = answer.answer.trim();
    const sourceId = answer.source_id.trim();

    // Step 1: Check abstention
    if (!text && !sourceId) {
        return {
            status: "abstained",
            answer: null,
            source_id: null
        };
    }

    // Step 2: Verify both conditions in the same passage
    const supported = text !== "" && sourceId !== "" &&
        results.some(result =>
            result.passage.id === sourceId &&
            result.passage.text.includes(text)
        );

    // Step 3: Invalid grounding
    if (!supported) {
        return {
            status: "invalid_grounding",
            answer: null,
            source_id: null
        };
    }

    // Step 4: Valid answer
    return {
        status: "answered",
        answer: text,
        source_id: sourceId
    };
}