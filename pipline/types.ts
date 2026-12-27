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