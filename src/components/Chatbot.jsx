import React, { useState, useRef, useEffect } from "react";
import { realEstateKnowledgeBase } from "../data/RealEstateKnowledgeBase";
import "../index.css";

/**
 * Floating bottom-right chatbot widget
 */
export default function Chatbot() {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState([
    { sender: "bot", text: "👋 Hi! I’m PropIntel Assistant. Ask me any real estate term!" }
  ]);
  const scrollRef = useRef(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, open]);

  const handleSend = () => {
    const q = input.trim();
    if (!q) return;

    const lower = q.toLowerCase();
    const matchKey = Object.keys(realEstateKnowledgeBase).find(k => lower.includes(k));
    const answer = matchKey
      ? realEstateKnowledgeBase[matchKey]
      : "I don’t have that in my glossary yet. Try asking about 'carpet area', 'RERA', 'super built-up', 'LTV', etc.";

    setMessages(prev => [
      ...prev,
      { sender: "user", text: q },
      { sender: "bot", text: answer }
    ]);
    setInput("");
  };

  const onKeyDown = (e) => {
    if (e.key === "Enter") handleSend();
  };

  return (
    <div className="chatbot-floating-root" style={{ position: "fixed", bottom: 24, right: 24, zIndex: 9999 }}>
      {!open && (
        <button
          className="chatbot-floating-button"
          aria-label="Open chat"
          onClick={() => setOpen(true)}
          title="Chat with PropIntel Assistant"
        >
          💬 Chat
        </button>
      )}

      {open && (
        <div className="chatbot-panel" role="dialog" aria-label="PropIntel Assistant" aria-modal="false">
          <div className="chatbot-header" style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <span>PropIntel Assistant</span>
            <button onClick={() => setOpen(false)} aria-label="Close chat" style={{ border: "none", background: "transparent", cursor: "pointer", fontSize: 18 }}>
              ✖
            </button>
          </div>

          <div className="chatbot-messages" ref={scrollRef}>
            {messages.map((m, i) => (
              <div key={i} style={{
                display: "flex",
                justifyContent: m.sender === "user" ? "flex-end" : "flex-start",
                marginBottom: 8
              }}>
                <div style={{
                  padding: "8px 12px",
                  borderRadius: 12,
                  maxWidth: "80%",
                  background: m.sender === "user" ? "rgba(0,0,0,0.08)" : "rgba(99, 102, 241, 0.08)"
                }}>
                  {m.text}
                </div>
              </div>
            ))}
          </div>

          <div className="chatbot-input">
            <input
              type="text"
              placeholder="Ask about real estate terms…"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={onKeyDown}
            />
            <button onClick={handleSend}>Send</button>
          </div>
        </div>
      )}
    </div>
  );
}
