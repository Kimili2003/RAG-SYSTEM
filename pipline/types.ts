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

export interface GeneratedAnswer{
    answer: string;
    source_id: string;
}

export interface ValidationResult {
    status: "answered" | "abstained" | "invalid_grounding";
    answer: string | null;
    source_id: string | null;
}