// optional helper for future message styling
import React from "react";
const ChatBubble = ({ sender, text }) => (
  <div className={`msg ${sender}`}>{text}</div>
);
export default ChatBubble;
