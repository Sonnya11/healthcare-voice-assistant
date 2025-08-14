// components/ChatPane.js
import React from "react";

export default function ChatPane({ messages }) {
  return (
    <div className="chat-pane">
      {messages.length === 0 && <div className="placeholder">No conversation yet — record to start.</div>}
      {messages.map((m, i) => (
        <div key={i} className={`chat-msg ${m.role === "user" ? "user" : "bot"}`}>
          <div className="bubble">{m.text}</div>
        </div>
      ))}
    </div>
  );
}
