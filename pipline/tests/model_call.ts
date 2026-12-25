import {embed} from "../src/clients/ModelClient.ts";

embed("What is the capital of France?").then(embeddings => {
    console.log(embeddings);
}).catch((error: any) => {
    console.error(error);
});