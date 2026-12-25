//actually an API bridge, so far. but I will finish it later (not just the API bridge)

import express from 'express';
import router from './routes/model_request.ts';
const app = express();
app.use(express.json());

const PORT = 3000;

app.use('/api/model', router);

app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});

// ollama run nomic-embed-text:v1.5 "Hello"
// ollama run qwen3.5:9b-q8_0 ""
