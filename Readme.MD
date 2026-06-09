
import { PDFLoader } from "@langchain/community/document_loaders/fs/pdf";
import { RecursiveCharacterTextSplitter } from "@langchain/textsplitters";
import { OllamaEmbeddings } from "@langchain/ollama";
import { Pinecone } from "@pinecone-database/pinecone";
import { PineconeStore } from "@langchain/pinecone";
import dotenv from "dotenv";

dotenv.config();


// =====================================================
// STEP 1: Create the Embedding Model
// -----------------------------------------------------
// Computers cannot understand plain text directly.
// The embedding model converts every chunk of text into
// a list of numbers (called a vector).
//
// Example:
// "Company offers 6 sick leaves"
// ↓
// [0.21, -0.83, 0.67, ....]
//
// These vectors are what Pinecone stores and searches.
// =====================================================

const embeddings = new OllamaEmbeddings({
  model: "nomic-embed-text",
});


// =====================================================
// STEP 2: Connect to Pinecone
// -----------------------------------------------------
// Pinecone is your vector database.
// It stores all of the vectors created from your PDF.
//
// Later, when the user asks a question,
// Pinecone finds the vectors most similar
// to the question.
// =====================================================

const pinecone = new Pinecone({
  apiKey: process.env.PINECONE_API_KEY,
});

const pineconeIndex = pinecone.index(process.env.PINECONE_INDEX_NAME);


// =====================================================
// STEP 3: Create the Vector Store
// -----------------------------------------------------
// LangChain connects the embedding model with Pinecone.
//
// Whenever we call:
//
// vectorStore.addDocuments()
//
// LangChain automatically:
//
// Text
//   ↓
// Embedding Model
//   ↓
// Vector
//   ↓
// Pinecone
// =====================================================

export const vectorStore = await PineconeStore.fromExistingIndex(
  embeddings,
  {
    pineconeIndex,
    maxConcurrency: 5,
  }
);


// =====================================================
// STEP 4: Index the PDF
// -----------------------------------------------------
// This function prepares the PDF so that users
// can ask questions later.
// =====================================================

export async function indexTheDocument(filePath) {

  // ----------------------------------------------
  // 4.1 Load the PDF
  // ----------------------------------------------
  // Reads the PDF and extracts its text.
  //
  // PDF
  //   ↓
  // Plain Text
  // ----------------------------------------------

  const loader = new PDFLoader(filePath, {
    splitPages: false,
  });

  const docs = await loader.load();



  // ----------------------------------------------
  // 4.2 Chunk the Text
  // ----------------------------------------------
  // LLMs cannot efficiently search very large text.
  //
  // So we split the document into smaller pieces
  // called chunks.
  //
  // Example:
  //
  // Entire PDF
  //
  // ↓
  //
  // Chunk 1
  // Chunk 2
  // Chunk 3
  // Chunk 4
  //
  // Each chunk is about 500 characters.
  // ----------------------------------------------

  const splitter = new RecursiveCharacterTextSplitter({
    chunkSize: 500,
    chunkOverlap: 100,
  });

  const chunks = await splitter.splitText(docs[0].pageContent);



  // ----------------------------------------------
  // 4.3 Convert Chunks into LangChain Documents
  // ----------------------------------------------
  // PineconeStore expects Document objects.
  //
  // So each chunk becomes:
  //
  // {
  //    pageContent: "...",
  //    metadata: {...}
  // }
  // ----------------------------------------------

  const documents = chunks.map((chunk) => ({
    pageContent: chunk,
    metadata: docs[0].metadata,
  }));



  // ----------------------------------------------
  // 4.4 Store in Pinecone
  // ----------------------------------------------
  // This is the most important step.
  //
  // LangChain does ALL of this automatically:
  //
  // Document
  //     ↓
  // Embedding Model
  //     ↓
  // Vector
  //     ↓
  // Pinecone
  //
  // You never manually create vectors.
  // LangChain does it internally.
  // ----------------------------------------------

  await vectorStore.addDocuments(documents);

  return true;
}







import express from "express";
import cors from "cors";
import multer from "multer";
import dotenv from "dotenv";
import Groq from "groq-sdk";
import { vectorStore, indexTheDocument } from "./prepare.js";

dotenv.config();


// ======================================================
// STEP 1: Create Express Server
// ------------------------------------------------------
// Express is the backend server.
//
// React (frontend)
//        │
//        ▼
// Express Server
//        │
//        ▼
// Pinecone + Groq
//
// The frontend sends requests here.
// ======================================================

const app = express();

app.use(cors());
app.use(express.json());


// ======================================================
// STEP 2: Configure File Upload
// ------------------------------------------------------
// Multer allows users to upload PDFs.
//
// React
//    │
// Upload PDF
//    │
//    ▼
// uploads/
// ======================================================

const upload = multer({
  dest: "uploads/",
});


// ======================================================
// STEP 3: Connect to Groq
// ------------------------------------------------------
// Groq is the Large Language Model (LLM).
//
// It DOES NOT know your PDF.
//
// It only answers based on the context
// we send to it.
//
// Question + Retrieved Context
//             │
//             ▼
//          Groq LLM
//             │
//             ▼
//          Final Answer
// ======================================================

const client = new Groq({
  apiKey: process.env.GROQ_API_KEY,
});


// ======================================================
// STEP 4: Upload and Index PDF
// ------------------------------------------------------
// When the user uploads a PDF:
//
// 1. Receive PDF
// 2. Save temporarily
// 3. Call prepare.js
// 4. Chunk the document
// 5. Create embeddings
// 6. Store vectors in Pinecone
//
// This happens only once per uploaded PDF.
// ======================================================

app.post("/upload", upload.single("file"), async (req, res) => {

  try {

    await indexTheDocument(req.file.path);

    res.json({
      message: "PDF indexed successfully",
    });

  } catch (err) {

    res.status(500).json({
      error: err.message,
    });

  }

});


// ======================================================
// STEP 5: Answer User Questions
// ------------------------------------------------------
// This endpoint runs every time the user asks
// something in the chat.
//
// User
//   │
// Question
//   │
//   ▼
// Pinecone Search
//   │
// Relevant Chunks
//   │
//   ▼
// Groq
//   │
// Final Answer
// ======================================================

app.post("/chat", async (req, res) => {

  try {

    const { question } = req.body;



    // --------------------------------------------------
    // STEP 5.1 Search Pinecone
    // --------------------------------------------------
    // Convert the user's question into an embedding.
    //
    // Pinecone compares that embedding with all stored
    // document embeddings.
    //
    // It returns the most similar chunks.
    // --------------------------------------------------

    const results = await vectorStore.similaritySearch(
      question,
      3
    );



    // --------------------------------------------------
    // STEP 5.2 Build Context
    // --------------------------------------------------
    // Combine all retrieved chunks into one text.
    //
    // Example:
    //
    // Chunk 1
    // Chunk 2
    // Chunk 3
    //
    // ↓
    //
    // One large context string
    // --------------------------------------------------

    const context = results
      .map((r) => r.pageContent)
      .join("\n\n");



    // --------------------------------------------------
    // STEP 5.3 Create System Prompt
    // --------------------------------------------------
    // This tells the LLM HOW it should behave.
    //
    // It defines the assistant's role.
    // --------------------------------------------------

    const systemPrompt = `
You are a helpful assistant.

Answer only using the provided context.

Keep the response simple, natural and short.
`;



    // --------------------------------------------------
    // STEP 5.4 Create User Prompt
    // --------------------------------------------------
    // Send BOTH:
    //
    // 1. User's Question
    // 2. Retrieved Context
    //
    // to the LLM.
    //
    // The model answers only from this context.
    // --------------------------------------------------

    const userPrompt = `
Question:
${question}

Context:
${context}
`;



    // --------------------------------------------------
    // STEP 5.5 Ask the LLM
    // --------------------------------------------------
    // The LLM now has:
    //
    // ✓ Instructions
    // ✓ User Question
    // ✓ Relevant Context
    //
    // It generates the final answer.
    // --------------------------------------------------

    const response = await client.chat.completions.create({

      model: "llama-3.3-70b-versatile",

      temperature: 0,

      messages: [

        {
          role: "system",
          content: systemPrompt,
        },

        {
          role: "user",
          content: userPrompt,
        },

      ],

    });



    // --------------------------------------------------
    // STEP 5.6 Send Answer Back
    // --------------------------------------------------
    // Server
    //   │
    // Answer
    //   │
    // React
    //   │
    // Chat UI
    // --------------------------------------------------

    res.json({

      answer: response.choices[0].message.content,

    });

  }

  catch (err) {

    res.status(500).json({
      error: err.message,
    });

  }

});


// ======================================================
// STEP 6: Start Server
// ------------------------------------------------------
// Backend is now listening for requests.
//
// React
//      │
//      ▼
// localhost:3000
// ======================================================

app.listen(3000, () => {

  console.log("Server running on http://localhost:3000");

});




import { useState, useRef, useEffect } from "react";
import axios from "axios";

export default function App() {

  // =====================================================
  // STEP 1: Create State Variables
  // -----------------------------------------------------
  // React state stores the data needed by the UI.
  //
  // file      -> Selected PDF
  // question  -> User's current question
  // messages  -> Chat history
  // loading   -> Shows "Thinking..."
  // =====================================================

  const [file, setFile] = useState(null);
  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);



  // =====================================================
  // STEP 2: Reference to Chat Window
  // -----------------------------------------------------
  // useRef lets us directly access the chat container.
  //
  // We use it for automatic scrolling whenever a new
  // message is added.
  // =====================================================

  const chatRef = useRef(null);



  // =====================================================
  // STEP 3: Auto Scroll
  // -----------------------------------------------------
  // Whenever messages change,
  // automatically scroll to the bottom.
  //
  // This makes the chat behave like ChatGPT.
  // =====================================================

  useEffect(() => {

    if (chatRef.current) {

      chatRef.current.scrollTop =
        chatRef.current.scrollHeight;

    }

  }, [messages, loading]);



  // =====================================================
  // STEP 4: Upload PDF
  // -----------------------------------------------------
  // Flow:
  //
  // User selects PDF
  //          │
  //          ▼
  // Create FormData
  //          │
  //          ▼
  // Send POST request to backend
  //          │
  //          ▼
  // Backend indexes PDF
  // =====================================================

  const uploadPDF = async () => {

    if (!file) {

      return alert("Please select a PDF");

    }

    const formData = new FormData();

    formData.append("file", file);

    try {

      await axios.post(
        "http://localhost:3000/upload",
        formData
      );

      alert("📄 PDF uploaded successfully!");

    }

    catch (err) {

      alert("Upload failed");

    }

  };



  // =====================================================
  // STEP 5: Ask Question
  // -----------------------------------------------------
  // Flow:
  //
  // User types question
  //         │
  //         ▼
  // Add user's message to chat
  //         │
  //         ▼
  // Send question to backend
  //         │
  //         ▼
  // Backend searches Pinecone
  //         │
  //         ▼
  // Groq generates answer
  //         │
  //         ▼
  // Receive answer
  //         │
  //         ▼
  // Display answer
  // =====================================================

  const askQuestion = async () => {

    if (!question.trim()) return;

    const userMsg = question;



    // ---------------------------------------------
    // Add user's message immediately
    // ---------------------------------------------

    setMessages((prev) => [

      ...prev,

      {
        role: "user",
        text: userMsg,
      },

    ]);



    setQuestion("");

    setLoading(true);



    try {

      const res = await axios.post(

        "http://localhost:3000/chat",

        {

          question: userMsg,

        }

      );



      // ------------------------------------------
      // Add assistant's reply
      // ------------------------------------------

      setMessages((prev) => [

        ...prev,

        {

          role: "bot",

          text: res.data.answer,

        },

      ]);

    }

    catch (err) {

      setMessages((prev) => [

        ...prev,

        {

          role: "bot",

          text: "⚠️ Error fetching response",

        },

      ]);

    }



    setLoading(false);

  };



  // =====================================================
  // STEP 6: Render UI
  // -----------------------------------------------------
  // The UI has two major sections:
  //
  // Left Side
  // ----------
  // Upload PDF
  //
  // Right Side
  // ----------
  // Chat Interface
  //
  // =====================================================

  return (

    <div className="h-screen flex bg-gray-950 text-white">

      {/* ===================================================
          LEFT SIDEBAR
          ---------------------------------------------------
          User uploads PDF here.
          =================================================== */}

      <div className="w-80 border-r border-gray-800 p-4 flex flex-col gap-4">

        <h1 className="text-xl font-bold">

          📄 RAG Assistant

        </h1>

        <div className="bg-gray-900 p-3 rounded-xl flex flex-col gap-2">

          <p className="text-sm text-gray-400">

            Upload PDF

          </p>

          <input

            type="file"

            onChange={(e) =>

              setFile(e.target.files[0])

            }

          />

          <button

            onClick={uploadPDF}

            className="bg-blue-600 px-3 py-2 rounded"

          >

            Upload & Index

          </button>

        </div>

      </div>



      {/* ===================================================
          RIGHT SIDE
          ---------------------------------------------------
          Chat interface
          =================================================== */}

      <div className="flex-1 flex flex-col">

        {/* Header */}

        <div className="border-b border-gray-800 p-4">

          <h2>

            Chat with your PDF

          </h2>

        </div>



        {/* ===========================================
            Chat Messages
            =========================================== */}

        <div

          ref={chatRef}

          className="flex-1 overflow-y-auto p-6"

        >

          {

            messages.length === 0 &&

            <p>

              Ask anything from your document 📄

            </p>

          }

          {

            messages.map((msg, i) => (

              <div key={i}>

                {msg.text}

              </div>

            ))

          }

          {

            loading &&

            <p>

              Thinking...

            </p>

          }

        </div>



        {/* ===========================================
            Input Area
            =========================================== */}

        <div className="border-t border-gray-800 p-4 flex gap-3">

          <input

            value={question}

            onChange={(e) =>

              setQuestion(e.target.value)

            }

            onKeyDown={(e) =>

              e.key === "Enter" && askQuestion()

            }

            placeholder="Ask something..."

            className="flex-1"

          />

          <button

            onClick={askQuestion}

          >

            Send

          </button>

        </div>

      </div>

    </div>

  );

}






// pacakages name

//1. INitialize projject
// npm init -y


// 2.Backend Dependeies
// npm install express cors multer dotenv groq-sdk axios


//3. Langchain core + rag stack
// npm install langchain
// npm install @langchain/community
// npm install @langchain/textsplitters
// npm install @langchain/ollama
// npm install @langchain/pinecone --legacy-peer-deps

//4. vector database (pinecone)
// npm install @pinecone-database/pinecone

// 5.Frontend
// npm create vite@latest frontend
// cd frontend
// npm install

// 6.Frontend Dependencies
// npm install axios
// npm install -D tailwindcss@3 postcss autoprefixer
// npx tailwindcss init -p


// 7.Legacy Peers
// npm install @langchain/pinecone --legacy-peer-deps
// npm install groq-sdk --legacy-peer-deps
// npm install express cors multer dotenv --legacy-peer-deps