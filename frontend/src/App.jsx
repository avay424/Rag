// import { useState } from "react";
// import axios from "axios";

// export default function App() {
//   const [question, setQuestion] = useState("");
//   const [messages, setMessages] = useState([]);
//   const [loading, setLoading] = useState(false);

//   const sendMessage = async () => {
//     if (!question.trim()) return;

//     const userMessage = { role: "user", text: question };

//     setMessages((prev) => [...prev, userMessage]);
//     setQuestion("");
//     setLoading(true);

//     try {
//       const res = await axios.post("http://localhost:3000/chat", {
//         question,
//       });

//       const botMessage = { role: "bot", text: res.data.answer };

//       setMessages((prev) => [...prev, botMessage]);
//     } catch (err) {
//       setMessages((prev) => [
//         ...prev,
//         { role: "bot", text: "Error: unable to get response" },
//       ]);
//     }

//     setLoading(false);
//   };

//   return (
//     <div style={styles.container}>
//       <h2 style={styles.header}>RAG Chatbot 🤖</h2>

//       <div style={styles.chatBox}>
//         {messages.map((msg, i) => (
//           <div
//             key={i}
//             style={{
//               ...styles.message,
//               alignSelf: msg.role === "user" ? "flex-end" : "flex-start",
//               backgroundColor:
//                 msg.role === "user" ? "#DCF8C6" : "#FFFFFF",
//             }}
//           >
//             <b>{msg.role === "user" ? "You" : "Bot"}:</b>{" "}
//             {msg.text}
//           </div>
//         ))}

//         {loading && (
//           <div style={{ ...styles.message, backgroundColor: "#fff3cd" }}>
//             Bot is typing...
//           </div>
//         )}
//       </div>

//       <div style={styles.inputBox}>
//         <input
//           value={question}
//           onChange={(e) => setQuestion(e.target.value)}
//           placeholder="Ask something..."
//           style={styles.input}
//           onKeyDown={(e) => e.key === "Enter" && sendMessage()}
//         />

//         <button onClick={sendMessage} style={styles.button}>
//           Send
//         </button>
//       </div>
//     </div>
//   );
// }

// const styles = {
//   container: {
//     height: "100vh",
//     display: "flex",
//     flexDirection: "column",
//     alignItems: "center",
//     backgroundColor: "#f0f2f5",
//     fontFamily: "Arial",
//   },

//   header: {
//     margin: "20px",
//     color: "#333",
//   },

//   chatBox: {
//     width: "60%",
//     height: "70vh",
//     overflowY: "auto",
//     backgroundColor: "#fff",
//     padding: "15px",
//     borderRadius: "10px",
//     display: "flex",
//     flexDirection: "column",
//     gap: "10px",
//     boxShadow: "0 0 10px rgba(0,0,0,0.1)",
//   },

//   message: {
//     padding: "10px",
//     borderRadius: "10px",
//     maxWidth: "70%",
//     boxShadow: "0 1px 3px rgba(0,0,0,0.1)",
//     wordWrap: "break-word",
//   },

//   inputBox: {
//     marginTop: "10px",
//     width: "60%",
//     display: "flex",
//     gap: "10px",
//   },

//   input: {
//     flex: 1,
//     padding: "10px",
//     borderRadius: "8px",
//     border: "1px solid #ccc",
//     outline: "none",
//   },

//   button: {
//     padding: "10px 20px",
//     backgroundColor: "#007bff",
//     color: "white",
//     border: "none",
//     borderRadius: "8px",
//     cursor: "pointer",
//   },
// };

import { useState, useRef, useEffect } from "react";
import axios from "axios";

export default function App() {
  const [file, setFile] = useState(null);
  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);

  const chatRef = useRef(null);

  // Auto scroll
  useEffect(() => {
    if (chatRef.current) {
      chatRef.current.scrollTop = chatRef.current.scrollHeight;
    }
  }, [messages, loading]);

  // Upload PDF
  const uploadPDF = async () => {
    if (!file) return alert("Please select a PDF");

    const formData = new FormData();
    formData.append("file", file);

    try {
      await axios.post("http://localhost:3000/upload", formData);
      alert("📄 PDF uploaded successfully!");
    } catch (err) {
      alert("Upload failed");
    }
  };

  // Ask question
  const askQuestion = async () => {
    if (!question.trim()) return;

    const userMsg = question;
    setMessages((prev) => [...prev, { role: "user", text: userMsg }]);
    setQuestion("");
    setLoading(true);

    try {
      const res = await axios.post("http://localhost:3000/chat", {
        question: userMsg,
      });

      setMessages((prev) => [
        ...prev,
        { role: "bot", text: res.data.answer },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        { role: "bot", text: "⚠️ Error fetching response" },
      ]);
    }

    setLoading(false);
  };

  return (
    <div className="h-screen flex bg-gray-950 text-white">

      
      <div className="w-80 border-r border-gray-800 p-4 flex flex-col gap-4">
        <h1 className="text-xl font-bold">📄 RAG Assistant</h1>

    
        <div className="bg-gray-900 p-3 rounded-xl flex flex-col gap-2">
          <p className="text-sm text-gray-400">Upload PDF</p>

          <input
            type="file"
            className="text-sm"
            onChange={(e) => setFile(e.target.files[0])}
          />

          <button
            onClick={uploadPDF}
            className="bg-blue-600 hover:bg-blue-700 px-3 py-2 rounded-lg text-sm"
          >
            Upload & Index
          </button>
        </div>

        <div className="text-xs text-gray-500 mt-auto">
          Powered by RAG + Pinecone + Groq
        </div>
      </div>

    
      <div className="flex-1 flex flex-col">

        
        <div className="border-b border-gray-800 p-4">
          <h2 className="font-semibold">Chat with your PDF</h2>
        </div>

    
        <div
          ref={chatRef}
          className="flex-1 overflow-y-auto p-6 space-y-4"
        >
          {messages.length === 0 && (
            <div className="text-gray-500 text-center mt-20">
              Ask anything from your document 📄
            </div>
          )}

          {messages.map((msg, i) => (
            <div
              key={i}
              className={`flex ${
                msg.role === "user" ? "justify-end" : "justify-start"
              }`}
            >
              <div
                className={`max-w-[70%] px-4 py-3 rounded-2xl text-sm leading-relaxed shadow-md ${
                  msg.role === "user"
                    ? "bg-blue-600 text-white"
                    : "bg-gray-800 text-gray-100"
                }`}
              >
                {msg.text}
              </div>
            </div>
          ))}

          {loading && (
            <div className="flex gap-2 text-gray-400 text-sm">
              <span className="animate-pulse">●</span>
              <span className="animate-pulse delay-150">●</span>
              <span className="animate-pulse delay-300">●</span>
              Thinking...
            </div>
          )}
        </div>

    
        <div className="border-t border-gray-800 p-4 flex gap-3">
          <input
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ask something from your PDF..."
            className="flex-1 bg-gray-900 border border-gray-700 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
            onKeyDown={(e) => e.key === "Enter" && askQuestion()}
          />

          <button
            onClick={askQuestion}
            className="bg-green-600 hover:bg-green-700 px-6 py-3 rounded-xl text-sm font-medium"
          >
            Send
          </button>
        </div>
      </div>
    </div>
  );
}