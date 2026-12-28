import express, { type Request, type Response } from "express";
import {getEmbeddings, getChatmodel, getOpenAI} from "../services/ModelService.ts";
import type {
    chat_model_input,
    OpenAI_input,
    OpenAI_output
} from "../types.ts";

const router = express.Router();

type EmbedRequest = {
    model: string;
    input: string;
}

type EmbedResponse = {
    model: string;
    embeddings: number[][];
};

type ChatResponse = {
    model: string;
    message: {
        role: string;
        content: string;
    };
};

type ErrorResponse = {
    error: string;
};

router.post("/vector", async (
    req: Request<{}, unknown, EmbedRequest>,
    res: Response<EmbedResponse | ErrorResponse>
) => {

    const model = "nomic-embed-text:v1.5";
    const input = req.body.input;

    try{
        const result = await getEmbeddings(model, input);
        res.send(result);
    } catch (error) {
        res.status(500).json({
            error: "An error occurred while fetching embeddings",
        });
        return;
    }
});

router.post("/Qwn-gen", async (
    req: Request<{}, unknown, chat_model_input>,
    res: Response<ChatResponse | ErrorResponse>,
)=>{
    const model = req.body.model;
    const messages = req.body.messages;
    const stream = req.body.stream;
    const think = req.body.think;

    try{
        const result = await getChatmodel({model, messages, stream, think});
        res.send(result);
    }
    catch(error){
        res.status(500).json({
            error: "An error occurred while fetching embeddings",
        });
        return;
    }
});

router.post("/Open-gen", async (
    req: Request<{}, unknown, OpenAI_input>,
    res: Response<string | ErrorResponse>
)=> {
    const input = req.body;
    try {
        input.model = "gpt-6-luna";
        input.stream = false;
        input.reasoning_effort = "none";
        const result = await getOpenAI(input) as OpenAI_output;
        res.send(result.choices.concat().map(choice => choice.message.content).join("\n"));
    } catch (error) {
        res.status(500).json({
            error: "An error occurred while fetching embeddings",
        });
        return;
    }
});

// router.post("/chat", async (
//     req: Request<{}, unknown, ChatResponse>,
//     res: Response<ChatResponse | ErrorResponse>,
// )=>{
//     const model = req.body.model;
// })




export default router;