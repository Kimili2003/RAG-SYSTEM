// import type { Passage, IndexedPassage } from '../types';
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

