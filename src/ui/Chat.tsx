import { useState } from 'react';
import { ChevronDown, ChevronUp, MessageSquare, Send } from 'lucide-react';
import { ChatMessage } from '../types/game';

interface ChatProps {
  messages: ChatMessage[];
  collapsed: boolean;
  onToggleCollapse: () => void;
  onSendMessage: (text: string) => void;
}

export function Chat({ messages, collapsed, onToggleCollapse, onSendMessage }: ChatProps) {
  const [draft, setDraft] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed) return;
    onSendMessage(trimmed);
    setDraft('');
  };

  return (
    <div
      className={`rpg-panel rounded-md pointer-events-auto overflow-hidden ${
        collapsed ? 'w-32 sm:w-64' : 'w-56 sm:w-72'
      }`}
    >
      <button
        type="button"
        tabIndex={-1}
        onClick={(e) => {
          e.currentTarget.blur();
          onToggleCollapse();
        }}
        className="w-full flex items-center justify-between px-2.5 sm:px-3 py-1.5 text-[11px] sm:text-xs font-semibold text-[#e8c67c] hover:bg-white/5 transition-colors"
      >
        <span className="flex items-center gap-1.5 truncate">
          <MessageSquare className="w-3.5 h-3.5 shrink-0" />
          Chronicle
        </span>
        {collapsed ? <ChevronUp className="w-3.5 h-3.5 shrink-0" /> : <ChevronDown className="w-3.5 h-3.5 shrink-0" />}
      </button>

      {!collapsed && (
        <div className="border-t border-[#d4a24c]/20">
          <div className="h-32 overflow-y-auto px-2.5 py-2 space-y-1.5 text-xs rpg-scroll">
            {messages.map((m) => (
              <div key={m.id} className="leading-snug text-[#ded6c6]">
                <span className="font-mono-num text-[10px] text-[#8d8578] mr-1.5">{m.timestamp}</span>
                <span
                  className={
                    m.channel === 'Combat'
                      ? 'text-[#f87171] font-semibold mr-1'
                      : m.channel === 'Quest'
                        ? 'text-[#fbbf24] font-semibold mr-1'
                        : m.channel === 'Loot'
                          ? 'text-[#4ade80] font-semibold mr-1'
                          : 'text-[#60a5fa] font-semibold mr-1'
                  }
                >
                  [{m.sender}]
                </span>
                <span>{m.text}</span>
              </div>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="flex items-center border-t border-[#d4a24c]/20 px-2 py-1 gap-1">
            <input
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Write battle note..."
              aria-label="Battle chat input"
              className="flex-1 bg-transparent text-xs text-[#f3ead8] placeholder-[#7d766b] focus:outline-none py-1"
            />
            <button
              type="submit"
              aria-label="Send battle note"
              className="p-1 text-[#d4a24c] hover:text-[#ffe099] transition-colors"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
