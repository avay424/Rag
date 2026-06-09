// import express from "express";
// import cors from "cors";
// import { vectorStore } from "./prepare.js";
// import Groq from "groq-sdk";
// import dotenv from "dotenv";

// dotenv.config();

// const app = express();
// app.use(cors());
// app.use(express.json());

// const client = new Groq({
//     apiKey: process.env.GROQ_API_KEY,
// });

// app.post("/chat", async (req, res) => {
//     const { question } = req.body;

//     const relevantChunks = await vectorStore.similaritySearch(question, 3);
//     const context = relevantChunks.map(c => c.pageContent).join("\n\n");

//    const systemPrompt = `
// You are a helpful assistant.

// INSTRUCTIONS:
// - Answer in a simple, natural paragraph format
// - Do NOT use headings, bullets, or numbering
// - Do NOT format like a document or report
// - Do NOT add extra sections
// - Keep the answer short, clear, and human-like
// - If the answer comes from context, summarize it naturally in 2–4 lines
// `;
//     const userQuery = `
// Question: ${question}

// Context:
// ${context}

// Return answer strictly in the required format only.
// `;

//     const response = await client.chat.completions.create({
//         model: "llama-3.3-70b-versatile",
//         temperature: 0,
//         messages: [
//             { role: "system", content: systemPrompt },
//             { role: "user", content: userQuery }
//         ],
//     });

//     res.json({
//         answer: response.choices[0].message.content,
//     });
// });

// app.listen(3000, () => {
//     console.log("Server running on http://localhost:3000");
// });


import express from "express";
import cors from "cors";
import multer from "multer";
import dotenv from "dotenv";
import Groq from "groq-sdk";
import { vectorStore, indexTheDocument } from "./prepare.js";

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

const upload = multer({ dest: "uploads/" });


const client = new Groq({
  apiKey: process.env.GROQ_API_KEY,
});




app.post("/upload", upload.single("file"), async (req, res) => {
  try {
    await indexTheDocument(req.file.path);
    res.json({ message: "PDF indexed successfully" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});


app.post("/chat", async (req, res) => {
  try {
    const { question } = req.body;

    const results = await vectorStore.similaritySearch(question, 3);

    const context = results.map((r) => r.pageContent).join("\n\n");

    const systemPrompt = `
You are a helpful assistant. Answer only using provided context.
Keep response simple, natural and short.
`;

    const userPrompt = `
Question: ${question}

Context:
${context}
`;

    const response = await client.chat.completions.create({
      model: "llama-3.3-70b-versatile",
      temperature: 0,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
    });

    res.json({
      answer: response.choices[0].message.content,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});



app.listen(3000, () => {
  console.log("Server running on http://localhost:3000");
});






