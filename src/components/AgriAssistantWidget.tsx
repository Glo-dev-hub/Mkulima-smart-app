import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { MessageSquareText, Send, X, ArrowRight, Info } from 'lucide-react';
import {
  queryAgriAssistant,
  SUGGESTED_ASSISTANT_QUESTIONS,
} from '../services/agriAssistant';

interface ChatTurn {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
  disclaimer?: string;
  links?: { label: string; to: string }[];
}

export const AgriAssistantWidget: React.FC = () => {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<ChatTurn[]>([
    {
      id: 'welcome',
      sender: 'assistant',
      text: 'Hello! I am the Mkulima Smart Farm Guide. Ask me about common crop pests, tomato blight, maize planting, dairy cattle, poultry health, or how to use this platform.',
      disclaimer:
        'Rule-based educational guidance only — not a generative AI or clinical diagnosis.',
      links: [
        { label: 'Knowledge Centre', to: '/knowledge' },
        { label: 'Ask an Expert', to: '/consultations' },
      ],
    },
  ]);

  const handleSend = (textToAsk?: string) => {
    const queryText = (textToAsk ?? input).trim();
    if (!queryText) return;

    const reply = queryAgriAssistant(queryText);
    setMessages((prev) => [
      ...prev,
      { id: `u-${Date.now()}`, sender: 'user', text: queryText },
      {
        id: `a-${Date.now() + 1}`,
        sender: 'assistant',
        text: reply.answer,
        disclaimer: reply.disclaimer,
        links: reply.recommendedLinks,
      },
    ]);
    if (!textToAsk) setInput('');
  };

  return (
    <div className="fixed bottom-4 right-4 z-40">
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open Agricultural Guide Assistant"
          className="inline-flex items-center gap-2 rounded-full bg-[#0E3A26] px-4 py-3 text-sm font-semibold text-white shadow-lg hover:bg-[#1A6B3C] transition-colors border border-emerald-700"
        >
          <MessageSquareText className="w-4 h-4 text-[#84CC16]" />
          <span className="hidden sm:inline">Farm Guide</span>
        </button>
      )}

      {open && (
        <div className="w-[calc(100vw-2rem)] sm:w-96 max-h-[80vh] flex flex-col rounded-xl bg-white border border-[#dce4de] shadow-2xl overflow-hidden">
          <div className="flex items-center justify-between bg-[#0E3A26] px-4 py-3 text-white">
            <div>
              <h3 className="text-sm font-bold leading-tight">Mkulima Farm Guide</h3>
              <p className="text-[11px] text-emerald-200">
                Curated Agricultural Reference Assistant
              </p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close Farm Guide"
              className="rounded p-1 text-emerald-100 hover:bg-white/10"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="bg-amber-50 border-b border-amber-200 px-3 py-2 flex items-start gap-2 text-[11px] text-amber-950">
            <Info className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-700" />
            <span>
              Educational guidance from curated rules. Serious crop or livestock illness requires a
              qualified expert via{' '}
              <Link
                to="/consultations"
                onClick={() => setOpen(false)}
                className="underline font-semibold"
              >
                Expert Consultation
              </Link>
              .
            </span>
          </div>

          <div className="flex-1 overflow-y-auto p-3.5 space-y-3 bg-[#f7f9f7] max-h-80">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex flex-col ${m.sender === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`rounded-lg px-3 py-2.5 text-xs leading-relaxed whitespace-pre-line max-w-[90%] ${
                    m.sender === 'user'
                      ? 'bg-[#0E3A26] text-white'
                      : 'bg-white border border-[#dce4de] text-slate-800'
                  }`}
                >
                  {m.text}
                </div>
                {m.links && m.links.length > 0 && (
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {m.links.map((l) => (
                      <Link
                        key={l.to}
                        to={l.to}
                        onClick={() => setOpen(false)}
                        className="inline-flex items-center gap-1 rounded border border-emerald-200 bg-white px-2 py-1 text-[11px] font-semibold text-[#1A6B3C] hover:bg-emerald-50"
                      >
                        {l.label}
                        <ArrowRight className="w-3 h-3" />
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="border-t border-slate-100 bg-white px-3 py-2">
            <p className="text-[11px] font-medium text-slate-500 mb-1.5">Suggested questions</p>
            <div className="flex flex-wrap gap-1.5 mb-2">
              {SUGGESTED_ASSISTANT_QUESTIONS.slice(0, 3).map((s) => (
                <button
                  key={s.label}
                  type="button"
                  onClick={() => handleSend(s.query)}
                  className="rounded border border-[#dce4de] bg-[#f7f9f7] px-2 py-1 text-[11px] font-medium text-[#0E3A26] hover:bg-[#e9f2ec] transition-colors"
                >
                  {s.label}
                </button>
              ))}
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSend();
              }}
              className="flex items-center gap-2"
            >
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask about crops, livestock, or pests..."
                className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-[#1A6B3C] focus:outline-none"
              />
              <button
                type="submit"
                aria-label="Send question"
                className="inline-flex items-center justify-center rounded-lg bg-[#0E3A26] p-2 text-white hover:bg-[#1A6B3C]"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
