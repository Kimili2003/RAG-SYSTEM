// import type { Passage, IndexedPassage } from '../types';
import type { Message } from "../../types.ts";
// expect return: [(768 demanded vector)]
export async function embed(text: string): Promise<number[]> {
    const response = await fetch('http://localhost:3000/api/model/vector', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({
            input: text
        })
    });

    if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
    }

    const data = await response.json();
    return data.embeddings[0]; // we only extruct the list of vector
}

// call generate model
// expect output: string ()model answer
// the model expected POST REQUEST body example:
// {
//     "model": "gpt-6-luna",
//     "messages": [
//         {
//             "role": "system",
//             "content": "Answer using only the provided context."
//         },
//         {
//             "role": "user",
//             "content": "Context: [5] Python is a programming language.\nQuestion: What is Python?"
//         }
//     ]
// }
export async function generate(useInput: Message[]): Promise<string> {
    const response = await fetch('http://localhost:3000/api/model/generate', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({
            messages: useInput
        })
    });

    if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
    }

    return response.text(); // we only extruct the list of vector
}
