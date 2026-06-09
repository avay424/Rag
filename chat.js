import { stdin } from "node:process";
import { vectorStore } from "./prepare.js";
import readline from "node:readline/promises";
import dotenv from "dotenv";
import Groq from "groq-sdk";
dotenv.config();


const client = new Groq({
  apiKey: process.env.GROQ_API_KEY,
});
async function chat() {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });

    while (true) {
        const question = await rl.question("you:");
        if (question === "bye") {
            break;
        }
        const relevantChunks = await vectorStore.similaritySearch(question, 3);
        const context = relevantChunks.map(chunk => chunk.pageContent).join('\n\n');


        const prompt = `You area an assistant for question-answering tasks. Use the following relevant pieces of retrieved context to answer the question. If you dont know the answer, say i dont know.`

        const userQuery = `question:${question}
Relevant context:${context}
Answer:`

        const response = await client.chat.completions.create({
            model: "llama-3.3-70b-versatile",
            messages: [

                {
                    role: "system",
                    content: prompt,

                },
                {
                    role: "user",
                    content: userQuery

                },
            ],

        });


        console.log(`Assistant:${response.choices[0].message.content}`);
        
    }


    rl.close();
}

chat();