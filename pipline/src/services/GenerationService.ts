import {SearchResult} from "../../types.ts";
import {buildPrompt} from "./PromptBuilder.ts"
import {generate} from "../clients/ModelClient.ts"

// Question & SearchResult array: -> generateAnswer -> buildPrompt -> Message array -> generate -> API bridge -> Generated Answer
export async function generateAnswer(
    question: string,
    results: SearchResult[]
): Promise<string>{
    // 1. Call buildPrompt() to construct Message[].
    // buildPrompt -> Message array
    const whole_prompt = buildPrompt(question, results);
    // 2. Pass those messages to generate().
    // generate -> API bridge -> Generated Answer
    return await generate(whole_prompt);
}