// normalization math formula
export function normalize(vector: number[]): number[] {
    let sum = 0;
    // Step 1: Calculate the sum of squares
    for (const value of vector) {
        sum += value * value;
    }
    // Step 2: Calculate magnitude
    const magnitude = Math.sqrt(sum);

    if (magnitude === 0 || !Number.isFinite(magnitude)) {
        throw new Error("Invalid vector");
    }

    // Step 3: Divide every element by magnitude
    const result: number[] = [];

    for (const value of vector) {
        result.push(value / magnitude);
    }

    return result;
}