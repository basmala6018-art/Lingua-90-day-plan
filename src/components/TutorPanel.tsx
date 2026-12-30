import React, { useEffect, useRef, useState } from 'react';
import { Loader2, Send, Trash2, X } from 'lucide-react';
import { PHASE_MAP, getResolvedDayLesson } from '../data/curriculum';
import type { ChatMessage, LearnerState, PersonalizedRoadmap } from '../types/learning';

interface TutorPanelProps {
  state: LearnerState;
  roadmap?: PersonalizedRoadmap | null;
  messages: ChatMessage[];
  onAddMessage: (msg: ChatMessage) => void;
  onClearMessages: () => void;
  variant: 'page' | 'drawer';
  onCloseDrawer?: () => void;
  initialDraft?: string;
  onDraftConsumed?: () => void;
}

export const TutorPanel: React.FC<TutorPanelProps> = ({
  state,
  roadmap = null,
  messages,
  onAddMessage,
  onClearMessages,
  variant,
  onCloseDrawer,
  initialDraft,
  onDraftConsumed,
}) => {
  const lesson = getResolvedDayLesson(state.currentDay, roadmap);
  const phase = PHASE_MAP[lesson.phase];
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const sendMessage = async (textToSend: string, actionTag?: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed || loading) return;
    setError(null);

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: trimmed,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      actionTag,
    };
    onAddMessage(userMsg);
    setInput('');
    setLoading(true);

    try {
      const history = [...messages.slice(-8), userMsg].map((m) => ({
        role: m.role,
        content: m.content,
      }));
      const res = await fetch('/api/gemini/tutor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          day: lesson.day,
          phase: phase.name,
          level: state.cefrLevel,
          topic: `${lesson.title} — ${lesson.grammarTopic}`,
          message: trimmed,
          history,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'Could not reach your AI Tutor.');
      }

      const assistantMsg: ChatMessage = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        content: String(data.reply ?? '').trim(),
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        provider: data.provider === 'deepseek' ? 'deepseek' : 'gemini',
        fallbackUsed: Boolean(data.fallbackUsed),
      };
      onAddMessage(assistantMsg);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to connect to the tutor service right now.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialDraft && initialDraft.trim()) {
      void sendMessage(initialDraft.trim(), 'Quick help');
      onDraftConsumed?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialDraft]);

  const quickActions = [
    {
      label: 'Explain today’s topic',
      prompt: `Explain "${lesson.grammarTopic}" (Day ${lesson.day}) in simple plain English with 2 natural examples.`,
    },
    {
      label: 'Extra 3-question quiz',
      prompt: `Give me a quick 3-question practice quiz on "${lesson.grammarTopic}" suitable for CEFR ${state.cefrLevel}. Don't reveal the answers yet.`,
    },
    {
      label: 'Check a sentence',
      prompt: 'Can you help me check a sentence I wrote? Wait for me to share it, then correct it gently and show a more natural version.',
    },
    {
      label: 'Roleplay warmup',
      prompt: `Start a short 3-turn English roleplay for Day ${lesson.day} (${lesson.title}) at CEFR ${state.cefrLevel}. Go first with one friendly line.`,
    },
  ];

  const isDrawer = variant === 'drawer';

  return (
    <div
      className={`flex flex-col ${
        isDrawer
          ? 'h-full bg-white'
          : 'rounded-3xl border border-slate-200 bg-white h-[calc(100vh-14rem)] min-h-[540px] max-h-[780px]'
      }`}
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-5 py-4 shrink-0">
        <div className="min-w-0">
          <h2 className="font-display text-lg font-semibold text-slate-900 truncate">AI English Tutor</h2>
          <p className="text-xs text-slate-500 truncate tabular-nums">
            Day {lesson.day} · {phase.name} · CEFR {state.cefrLevel}
          </p>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {messages.length > 0 && (
            <button
              type="button"
              onClick={onClearMessages}
              aria-label="Clear conversation"
              className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          )}
          {isDrawer && onCloseDrawer && (
            <button
              type="button"
              onClick={onCloseDrawer}
              aria-label="Close AI Tutor"
              className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors"
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>
      </div>

      {/* Quick actions */}
      <div className="flex items-center gap-2 overflow-x-auto border-b border-slate-100 px-5 py-3 shrink-0">
        {quickActions.map((action) => (
          <button
            key={action.label}
            type="button"
            disabled={loading}
            onClick={() => void sendMessage(action.prompt, action.label)}
            className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-800 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
          >
            {action.label}
          </button>
        ))}
      </div>

      {/* Message list */}
      <div className="flex-1 overflow-y-auto px-5 py-5 space-y-4">
        {messages.length === 0 && (
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 space-y-2">
            <p className="font-display text-sm font-semibold text-slate-900">
              Ready to practice Day {lesson.day}: {lesson.title}
            </p>
            <p className="text-sm leading-relaxed text-slate-600">
              Ask me to explain <span className="font-medium text-slate-900">{lesson.grammarTopic}</span> in simple terms, paste any sentence for gentle corrections, or tap a quick action above to generate custom practice exercises.
            </p>
          </div>
        )}

        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
          >
            <div
              className={`max-w-[88%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                msg.role === 'user'
                  ? 'bg-indigo-600 text-white'
                  : 'border border-slate-200 bg-slate-50 text-slate-800'
              }`}
            >
              {msg.content}
            </div>
            <span className="mt-1 px-1 text-[11px] text-slate-400 tabular-nums">
              {msg.timestamp}
              {msg.fallbackUsed && msg.provider === 'deepseek' ? ' · via DeepSeek fallback' : ''}
            </span>
          </div>
        ))}

        {loading && (
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin text-indigo-600" aria-hidden="true" />
            <span>Thinking...</span>
          </div>
        )}

        {error && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-sm text-amber-900">
            {error}
          </div>
        )}

        <div ref={endRef} />
      </div>

      {/* Composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void sendMessage(input);
        }}
        className="flex items-center gap-2.5 border-t border-slate-200 px-4 py-3 shrink-0"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about grammar, vocabulary, or paste a sentence..."
          className="h-11 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-100"
        />
        <button
          type="submit"
          disabled={!input.trim() || loading}
          aria-label="Send message"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
        >
          <Send className="h-4 w-4" aria-hidden="true" />
        </button>
      </form>
    </div>
  );
};
