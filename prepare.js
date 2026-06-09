// import { PDFLoader } from "@langchain/community/document_loaders/fs/pdf";
// import { RecursiveCharacterTextSplitter } from "@langchain/textsplitters";
// import { OpenAIEmbeddings } from "@langchain/openai";
// import { Pinecone } from "@pinecone-database/pinecone";
// import { PineconeStore } from "@langchain/pinecone";
// import dotenv from "dotenv"
// dotenv.config();


// const embeddings = new OpenAIEmbeddings({
//     model: "text-embedding-3-small",
    
// });


// // const pinecone = new PineconeClient();

// const pinecone = new Pinecone({
//   apiKey: process.env.PINECONE_API_KEY,
// });

// const pineconeIndex = pinecone.Index(process.env.PINECONE_INDEX_NAME)

// const vectorStore = await PineconeStore.fromExistingIndex(embeddings, {
//     pineconeIndex,
//     maxConcurrency: 5,
// });


// // Steps to load the document 
// export async function indexTheDocument(filePath) {

//     // making splitpages false so it comes only pages in one page

//     const loader = new PDFLoader(filePath, { splitPages: false });
//     const doc = await loader.load();

//     // console.log(doc[0].pageContent)


//     const splitter = new RecursiveCharacterTextSplitter({
//         chunkSize: 500,
//         chunkOverlap: 100,
//     });

//     const splitDocs = await splitter.splitText(doc[0].pageContent);

//     const documents= splitDocs.map((chunk)=>{
//         return{
//             pageContent:chunk,
//             metadata:doc[0].metadata,
//         };
//     });

//     await vectorStore.addDocuments(documents); 

// }


// import { PDFLoader } from "@langchain/community/document_loaders/fs/pdf";
// import { RecursiveCharacterTextSplitter } from "@langchain/textsplitters";
// import { OllamaEmbeddings } from "@langchain/ollama";
// import { Pinecone } from "@pinecone-database/pinecone";
// import { PineconeStore } from "@langchain/pinecone";
// import dotenv from "dotenv";

// dotenv.config();


// // 🔥 OLLAMA EMBEDDINGS (FREE)
// const embeddings = new OllamaEmbeddings({
//     model: "nomic-embed-text",
// });


// // Pinecone client
// const pinecone = new Pinecone({
//   apiKey: process.env.PINECONE_API_KEY,
// });

// const pineconeIndex = pinecone.index(process.env.PINECONE_INDEX_NAME);


// // Vector store (same as before)
// export const vectorStore = await PineconeStore.fromExistingIndex(embeddings, {
//     pineconeIndex,
//     maxConcurrency: 5,
// });


// // 📄 Load + index document
// export async function indexTheDocument(filePath) {

//     const loader = new PDFLoader(filePath, { splitPages: false });
//     const doc = await loader.load();

//     const splitter = new RecursiveCharacterTextSplitter({
//         chunkSize: 500,
//         chunkOverlap: 100,
//     });

//     const splitDocs = await splitter.splitText(doc[0].pageContent);

//     const documents = splitDocs.map((chunk) => {
//         return {
//             pageContent: chunk,
//             metadata: doc[0].metadata,
//         };
//     });

//     await vectorStore.addDocuments(documents);
// }

import { PDFLoader } from "@langchain/community/document_loaders/fs/pdf";
import { RecursiveCharacterTextSplitter } from "@langchain/textsplitters";
import { OllamaEmbeddings } from "@langchain/ollama";
import { Pinecone } from "@pinecone-database/pinecone";
import { PineconeStore } from "@langchain/pinecone";
import dotenv from "dotenv";

dotenv.config();

const embeddings = new OllamaEmbeddings({
  model: "nomic-embed-text",
});

// Pinecone client
const pinecone = new Pinecone({
  apiKey: process.env.PINECONE_API_KEY,
});

const pineconeIndex = pinecone.index(process.env.PINECONE_INDEX_NAME);

// Vector store
export const vectorStore = await PineconeStore.fromExistingIndex(embeddings, {
  pineconeIndex,
  maxConcurrency: 5,
});

export async function indexTheDocument(filePath) {
  const loader = new PDFLoader(filePath, { splitPages: false });
  const docs = await loader.load();

  const splitter = new RecursiveCharacterTextSplitter({
    chunkSize: 500,
    chunkOverlap: 100,
  });

  const chunks = await splitter.splitText(docs[0].pageContent);

  const documents = chunks.map((chunk) => ({
    pageContent: chunk,
    metadata: docs[0].metadata,
  }));

  await vectorStore.addDocuments(documents);

  return true;
}