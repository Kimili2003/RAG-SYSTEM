export interface emb_model_return {
    model: string;
    embeddings: number[][];
}

export interface emb_model_input {
    model: string;
    input: string;
}

export interface chat_model_input {
    model: string;
    messages: { role: string; content: string }[];
    stream: boolean;
    think: boolean;
}

export interface OpenAI_input {
    model: string;
    messages: {
        role: "system" | "user" | "assistant";
        content: string;
    }[];
    stream?: boolean;
    reasoning_effort?: "none" | "low" | "medium" | "high";
}

export interface OpenAI_output {
    model: string;
    choices: {
        message: {
            role: string;
            content: string | null;
        };
        finish_reason: string;
    }[];
}