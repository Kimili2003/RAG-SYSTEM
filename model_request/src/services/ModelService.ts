import type {chat_model_input, emb_model_return, OpenAI_input, OpenAI_output} from "../types.ts";
import { config } from "dotenv";
import { fileURLToPath } from "node:url";

config({
    path: fileURLToPath(new URL("../../.env", import.meta.url))
});


export async function getEmbeddings(model: string, useInput: string): Promise<emb_model_return> {
    const response = await fetch("http://localhost:11434/api/embed", { // we can replace it into a AWS cluster endpoint later
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({
            model: model,
            input: useInput
        })
    });

    if (!response.ok) {
        throw "wrong error";
    }

    const data = await response.json();
    return data;
}

export async function getChatmodel(useInput: chat_model_input) {
    const response = await fetch("http://localhost:11434/api/chat", {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({
            model: useInput.model,
            messages: useInput.messages,
            stream: useInput.stream,
            think: useInput.think
        }),
    });
    if (!response.ok) {
        throw "wrong error";
    }
    const data = await response.json();
    return data;
}

export async function getOpenAI(useInput: OpenAI_input):Promise<OpenAI_output> {

    if (!process.env.OPENAI_API_KEY) {
        throw new Error("Missing OpenAI API key");
    }

    const response = await fetch("https://api.openai.com/v1/chat/completions",
        {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                "Authorization": `Bearer ${process.env.OPENAI_API_KEY}`
            },
            body: JSON.stringify({
                ...useInput,
                stream: false
            })
        }
    );
    if (!response.ok) {
        const error = await response.text();
        throw new Error(`HTTP ${response.status}: ${error}`);
    }

    // check the original return
    const raw = await response.text();

    console.log("Raw HTTP response:", raw);

    const data = JSON.parse(raw) as OpenAI_output;

    console.log("Raw LLM output:", data.choices[0]?.message.content);

    return data;
}
