import { useState, useEffect } from "react";

const STORAGE_KEY = "polychat_chat_font_size";
const DEFAULT_SIZE = "1rem";

export function useChatFontSize() {
  const [fontSize, _setFontSize] = useState(DEFAULT_SIZE);

  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) _setFontSize(saved);
  }, []);

  function setFontSize(v: string) {
    _setFontSize(v);
    localStorage.setItem(STORAGE_KEY, v);
  }

  return { fontSize, setFontSize };
}
