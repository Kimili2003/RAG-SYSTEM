import z from "zod";


export interface Passage {
    id: string;
    text: string;
}

export interface IndexedPassage extends Passage {
    embedding: number[];
}

export interface SearchResult {
    passage: IndexedPassage;
    similarity: number;
}

export interface Message {
    role: "system" | "user" | "assistant";
    content: string;
}

// running time type
export const QuestionSchema = z.string().trim().min(1);

export const TopKSchema = z.number().int().positive();

export const GeneratedAnswerSchema = z.object({
    answer: z.string(),
    source_id: z.string()
});

export type GeneratedAnswer = z.infer<typeof GeneratedAnswerSchema>;

export interface ValidationResult {
    status:
        | "answered"
        | "abstained"
        | "invalid_grounding"
        | "invalid_response";

    answer: string | null;
    source_id: string | null;
}

export interface CollectionSnapshot {
    readonly collectionId: string;
    readonly version: number;
    readonly index: readonly IndexedPassage[];
}