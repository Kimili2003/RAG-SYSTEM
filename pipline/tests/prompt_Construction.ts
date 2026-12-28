import {validateAnswer} from "../src/services/Validator.ts"
import {buildPrompt} from "../src/services/PromptBuilder.ts"
import {generateAnswer} from  "../src/services/GenerationService.ts"
import {generate} from "../src/clients/ModelClient.ts"

const question = "When does the North desk open?";

const results = [
    {
        passage: {
            id: "1",
            text: "The North desk opens at 08:30.",
            embedding: []
        },
        similarity: 0.95
    },
    {
        passage: {
            id: "2",
            text: "The South desk opens at 10:15.",
            embedding: []
        },
        similarity: 0.81
    }
];

// Test 1: Prompt construction
const messages = buildPrompt(question, results);
console.log("Prompt:", messages);

// Simulate the API bridge
const originalFetch = globalThis.fetch;

globalThis.fetch = async () => {
    return new Response(JSON.stringify({
        answer: "08:30",
        source_id: "1"
    }));
};

try {
    // Test 2: Model client
    const response = await generate(messages);
    console.log("Response:", response);

    // Test 3: Generation service
    const rawAnswer = await generateAnswer(question, results);
    console.log("Generated answer:", rawAnswer);

    // Test 4: Validation
    const answer = JSON.parse(rawAnswer);
    const validation = validateAnswer(answer, results);
    console.log("Validation:", validation);

} finally {
    globalThis.fetch = originalFetch;
}