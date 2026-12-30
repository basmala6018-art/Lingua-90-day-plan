import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Eye,
  EyeOff,
  Headphones,
  Loader2,
  MessageSquare,
  Mic,
  MicOff,
  Pause,
  PenTool,
  Play,
  SlidersHorizontal,
  Square,
  Volume2,
} from 'lucide-react';
import { getResolvedDayLesson } from '../data/curriculum';
import { getDailyDrills } from '../data/drills';
import { useSpeechSynthesis } from '../hooks/useSpeechSynthesis';
import type {
  LearnerState,
  PersonalizedRoadmap,
  SkillType,
  VocabDefinition,
} from '../types/learning';

interface WritingFeedback {
  clarityScore: number;
  grammarNotes: string[];
  toneFeedback: string;
  correctedVersion: string;
  upgradedPhrasing: string;
  summary: string;
  provider?: 'gemini' | 'deepseek';
  fallbackUsed?: boolean;
}

interface SpeakingFeedback {
  fluencyScore: number;
  fluencyTips: string[];
  naturalUpgrade: string;
  keyPhrases: string[];
  encouragement: string;
  provider?: 'gemini' | 'deepseek';
  fallbackUsed?: boolean;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}
interface SpeechRecognitionResultLike {
  0: SpeechRecognitionAlternativeLike;
}
interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}
interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

interface DrillsViewProps {
  state: LearnerState;
  roadmap?: PersonalizedRoadmap | null;
  activeSkill: SkillType;
  onSelectSkill: (skill: SkillType) => void;
  onCompleteDrill: (day: number, skill: SkillType) => void;
  onOpenTutorDrawer: (prompt: string) => void;
}

const SKILL_TABS: { id: SkillType; label: string; icon: React.FC<{ className?: string }> }[] = [
  { id: 'reading', label: 'Reading', icon: BookOpen },
  { id: 'writing', label: 'Writing', icon: PenTool },
  { id: 'speaking', label: 'Speaking', icon: Mic },
  { id: 'listening', label: 'Listening', icon: Headphones },
  { id: 'accent', label: 'Accent', icon: Volume2 },
];

export const DrillsView: React.FC<DrillsViewProps> = ({
  state,
  roadmap = null,
  activeSkill,
  onSelectSkill,
  onCompleteDrill,
  onOpenTutorDrawer,
}) => {
  const lesson = getResolvedDayLesson(state.currentDay, roadmap);
  const bundle = useMemo(() => getDailyDrills(state.currentDay, state.cefrLevel), [state.currentDay, state.cefrLevel]);
  const dayProgress = state.completedDrills[lesson.day] ?? {};

  // Reading state
  const [selectedVocab, setSelectedVocab] = useState<VocabDefinition | null>(bundle.reading.vocabulary[0] ?? null);
  const [readingAnswers, setReadingAnswers] = useState<Record<string, number>>({});

  // Writing state
  const [writingText, setWritingText] = useState('');
  const [writingLoading, setWritingLoading] = useState(false);
  const [writingError, setWritingError] = useState<string | null>(null);
  const [writingFeedback, setWritingFeedback] = useState<WritingFeedback | null>(null);

  // Speaking state
  const [transcript, setTranscript] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const [showModelAnswer, setShowModelAnswer] = useState(false);
  const [speakingLoading, setSpeakingLoading] = useState(false);
  const [speakingError, setSpeakingError] = useState<string | null>(null);
  const [speakingFeedback, setSpeakingFeedback] = useState<SpeakingFeedback | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  // Listening & native Web Speech API TTS state
  const tts = useSpeechSynthesis();
  const [showVoiceSettings, setShowVoiceSettings] = useState(false);
  const [showTranscript, setShowTranscript] = useState(false);
  const [listeningAnswers, setListeningAnswers] = useState<Record<string, number>>({});

  const isMainAudioActive = tts.isSpeaking && tts.activeSourceId === 'listening-main';

  useEffect(() => {
    setSelectedVocab(bundle.reading.vocabulary[0] ?? null);
    setReadingAnswers({});
    setListeningAnswers({});
    setShowTranscript(false);
    setShowModelAnswer(false);
    setWritingFeedback(null);
    setSpeakingFeedback(null);
    tts.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bundle]);

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
    };
  }, []);

  const speakText = (text: string, speedMultiplier = 1.0, trackMainPlayer = false) => {
    tts.speak(text, {
      rate: trackMainPlayer ? tts.rate : Math.min(2.0, Math.max(0.5, tts.rate * speedMultiplier)),
      pitch: tts.pitch,
      browserOnly: !trackMainPlayer,
      sourceId: trackMainPlayer ? 'listening-main' : 'inline-clip',
    });
  };

  const toggleMainAudioPause = () => {
    tts.togglePause();
  };

  const stopMainAudio = () => {
    tts.stop();
  };

  const handleWritingFeedback = async () => {
    setWritingError(null);
    if (writingText.trim().length < 8) {
      setWritingError('Please write at least one full sentence before requesting feedback.');
      return;
    }
    setWritingLoading(true);
    try {
      const res = await fetch('/api/gemini/writing', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          level: state.cefrLevel,
          day: lesson.day,
          prompt: bundle.writing.prompt,
          text: writingText.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Could not analyze writing right now.');
      setWritingFeedback(data as WritingFeedback);
      onCompleteDrill(lesson.day, 'writing');
    } catch (err) {
      setWritingError(err instanceof Error ? err.message : 'Unable to reach Gemini right now.');
    } finally {
      setWritingLoading(false);
    }
  };

  const toggleSpeakingRecord = () => {
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) {
      setSpeakingError('Speech recognition is unavailable in this browser. You can type your spoken answer below.');
      return;
    }

    if (isRecording && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsRecording(false);
      return;
    }

    setSpeakingError(null);
    const recognition = new SpeechRec();
    recognition.lang = 'en-US';
    recognition.continuous = true;
    recognition.interimResults = false;
    recognition.onresult = (event) => {
      let result = '';
      for (let i = 0; i < event.results.length; i += 1) {
        result += `${event.results[i][0].transcript} `;
      }
      setTranscript((prev) => `${prev.trim()} ${result.trim()}`.trim());
    };
    recognition.onerror = () => {
      setIsRecording(false);
      setSpeakingError('Microphone capture stopped. Check microphone permissions or type your answer.');
    };
    recognition.onend = () => setIsRecording(false);

    recognitionRef.current = recognition;
    setIsRecording(true);
    recognition.start();
  };

  const handleSpeakingFeedback = async () => {
    setSpeakingError(null);
    if (transcript.trim().length < 5) {
      setSpeakingError('Record or type a short spoken response first.');
      return;
    }
    setSpeakingLoading(true);
    try {
      const res = await fetch('/api/gemini/speaking', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          level: state.cefrLevel,
          scenario: bundle.speaking.roleplayPrompt,
          transcript: transcript.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Could not evaluate speaking right now.');
      setSpeakingFeedback(data as SpeakingFeedback);
      onCompleteDrill(lesson.day, 'speaking');
    } catch (err) {
      setSpeakingError(err instanceof Error ? err.message : 'Unable to reach Gemini right now.');
    } finally {
      setSpeakingLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-indigo-700 tabular-nums">
            Day {lesson.day} · CEFR {state.cefrLevel} · {lesson.grammarTopic}
          </p>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-slate-900">
            Five Skill Drills
          </h1>
        </div>
        <button
          type="button"
          onClick={() =>
            onOpenTutorDrawer(
              `Give me one extra quick practice question for the "${activeSkill}" skill on Day ${lesson.day} (${lesson.grammarTopic}).`
            )
          }
          className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <MessageSquare className="h-3.5 w-3.5 text-indigo-600" aria-hidden="true" />
          Generate Extra {activeSkill.charAt(0).toUpperCase() + activeSkill.slice(1)} Drill
        </button>
      </div>

      {/* Horizontal Segmented Skill Bar */}
      <div className="flex items-center gap-1 overflow-x-auto rounded-2xl bg-slate-100 p-1">
        {SKILL_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeSkill === tab.id;
          const done = Boolean(dayProgress[tab.id]);
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelectSkill(tab.id)}
              className={`flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl px-3.5 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-white text-indigo-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {done ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" aria-hidden="true" />
              ) : (
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              )}
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* READING DRILL */}
      {activeSkill === 'reading' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 rounded-3xl border border-slate-200 bg-white p-6 sm:p-7 space-y-5">
            <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
              <span className="font-medium text-indigo-700">Reading Passage</span>
              <span className="tabular-nums">CEFR {bundle.reading.cefr}</span>
            </div>
            <h2 className="font-display text-2xl font-bold text-slate-900">{bundle.reading.title}</h2>
            <p className="text-base leading-[1.75] text-slate-700">{bundle.reading.passage}</p>

            <div className="border-t border-slate-100 pt-5">
              <p className="text-xs font-semibold text-slate-700 mb-3">Tap a word to define</p>
              <div className="flex flex-wrap gap-2">
                {bundle.reading.vocabulary.map((item) => {
                  const isActive = selectedVocab?.word === item.word;
                  return (
                    <button
                      key={item.word}
                      type="button"
                      onClick={() => setSelectedVocab(item)}
                      className={`rounded-lg border px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                        isActive
                          ? 'border-indigo-600 bg-indigo-50 text-indigo-800'
                          : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300'
                      }`}
                    >
                      {item.word}
                    </button>
                  );
                })}
              </div>

              {selectedVocab && (
                <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-1.5">
                  <div className="flex items-baseline justify-between gap-3">
                    <div className="flex flex-wrap items-baseline gap-2">
                      <span className="font-display text-base font-bold text-slate-900">{selectedVocab.word}</span>
                      <span className="font-mono text-xs text-slate-500">{selectedVocab.phonetic}</span>
                      <span className="text-xs italic text-slate-500">{selectedVocab.partOfSpeech}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => speakText(selectedVocab.word, 0.9)}
                      aria-label={`Listen to ${selectedVocab.word}`}
                      className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-indigo-600 hover:bg-indigo-50 shrink-0"
                    >
                      <Volume2 className="h-4 w-4" />
                    </button>
                  </div>
                  <p className="text-sm text-slate-700">{selectedVocab.definition}</p>
                  <p className="text-xs text-slate-500 italic">“{selectedVocab.example}”</p>
                </div>
              )}
            </div>
          </div>

          <div className="lg:col-span-5 rounded-3xl border border-slate-200 bg-white p-6 space-y-5">
            <h3 className="font-display text-lg font-semibold text-slate-900">Comprehension Check</h3>
            {bundle.reading.questions.map((q, qIdx) => {
              const picked = readingAnswers[q.id];
              const isCorrect = picked === q.correctIndex;
              return (
                <div key={q.id} className="space-y-2.5 pb-4 border-b border-slate-100 last:border-b-0 last:pb-0">
                  <p className="text-sm font-medium text-slate-900">
                    {qIdx + 1}. {q.question}
                  </p>
                  <div className="space-y-2">
                    {q.options.map((opt, oIdx) => {
                      const chosen = picked === oIdx;
                      return (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => setReadingAnswers((prev) => ({ ...prev, [q.id]: oIdx }))}
                          className={`w-full min-h-[44px] rounded-xl border px-3.5 py-2.5 text-left text-sm transition-colors ${
                            chosen && oIdx === q.correctIndex
                              ? 'border-emerald-500 bg-emerald-50 text-emerald-900 font-medium'
                              : chosen
                              ? 'border-amber-400 bg-amber-50 text-amber-900'
                              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                  {picked !== undefined && (
                    <p className={`text-xs leading-relaxed ${isCorrect ? 'text-emerald-700' : 'text-amber-800'}`}>
                      {isCorrect ? 'Correct: ' : 'Tip: '}
                      {q.explanation}
                    </p>
                  )}
                </div>
              );
            })}
            <button
              type="button"
              onClick={() => onCompleteDrill(lesson.day, 'reading')}
              className="w-full h-11 rounded-xl bg-indigo-600 text-sm font-semibold text-white hover:bg-indigo-700 transition-colors"
            >
              {dayProgress.reading ? 'Reading Drill Completed' : 'Mark Reading Complete'}
            </button>
          </div>
        </div>
      )}

      {/* WRITING DRILL */}
      {activeSkill === 'writing' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 rounded-3xl border border-slate-200 bg-white p-6 sm:p-7 space-y-5">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span className="font-medium text-indigo-700">Daily Writing Task</span>
              <span aria-hidden="true">·</span>
              <span>{bundle.writing.targetTone}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{bundle.writing.suggestedLength}</span>
            </div>
            <p className="text-base leading-relaxed text-slate-800">{bundle.writing.prompt}</p>

            <ul className="space-y-1.5 text-sm text-slate-600 list-disc pl-5">
              {bundle.writing.focusChecklist.map((tip) => (
                <li key={tip}>{tip}</li>
              ))}
            </ul>

            <div>
              <div className="flex items-center justify-between mb-2">
                <label htmlFor="daily-writing-input" className="text-xs font-medium text-slate-700">
                  Your draft
                </label>
                <button
                  type="button"
                  onClick={() => setWritingText(bundle.writing.starterSentence)}
                  className="text-xs font-medium text-indigo-600 hover:text-indigo-800"
                >
                  Insert starter sentence
                </button>
              </div>
              <textarea
                id="daily-writing-input"
                rows={6}
                value={writingText}
                onChange={(e) => setWritingText(e.target.value)}
                placeholder="Write naturally here—don't worry about minor mistakes..."
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-100"
              />
              <div className="mt-2 flex items-center justify-between text-xs text-slate-500">
                <span className="tabular-nums">
                  {writingText.trim() ? writingText.trim().split(/\s+/).length : 0} words
                </span>
                <button
                  type="button"
                  onClick={() => onCompleteDrill(lesson.day, 'writing')}
                  className="font-medium text-slate-600 hover:text-emerald-700"
                >
                  {dayProgress.writing ? 'Marked complete' : 'Mark complete manually'}
                </button>
              </div>
            </div>

            {writingError && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-sm text-amber-900">
                {writingError}
              </div>
            )}

            <button
              type="button"
              onClick={handleWritingFeedback}
              disabled={writingLoading}
              className="inline-flex h-12 w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-indigo-600 px-6 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50 transition-colors"
            >
              {writingLoading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              {writingLoading ? 'Reviewing your draft...' : 'Get Instant Writing Feedback'}
            </button>
          </div>

          <div className="lg:col-span-5 rounded-3xl border border-slate-200 bg-white p-6 space-y-4">
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="font-display text-lg font-semibold text-slate-900">AI Coach Feedback</h3>
              {writingFeedback?.fallbackUsed && writingFeedback.provider === 'deepseek' && (
                <span className="text-xs text-slate-400">via DeepSeek fallback</span>
              )}
            </div>
            {!writingFeedback ? (
              <p className="text-sm leading-relaxed text-slate-500">
                Submit your draft to get tailored feedback on grammar, clarity, tone, a corrected version, and more natural upgraded phrasing for CEFR {state.cefrLevel}.
              </p>
            ) : (
              <div className="space-y-4 text-sm">
                <div className="flex items-baseline justify-between border-b border-slate-100 pb-3">
                  <span className="text-slate-600">Clarity Score</span>
                  <span className="font-display text-2xl font-bold text-indigo-700 tabular-nums">
                    {writingFeedback.clarityScore}/100
                  </span>
                </div>
                <p className="leading-relaxed text-slate-700">{writingFeedback.summary}</p>
                <div>
                  <p className="text-xs font-semibold text-slate-900 mb-1">Grammar & Usage</p>
                  <ul className="space-y-1 text-slate-600 list-disc pl-4">
                    {writingFeedback.grammarNotes.map((note) => (
                      <li key={note}>{note}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <p className="text-xs font-semibold text-slate-900 mb-1">Tone</p>
                  <p className="text-slate-600">{writingFeedback.toneFeedback}</p>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5">
                  <p className="text-xs font-semibold text-slate-700 mb-1">Corrected Version</p>
                  <p className="text-slate-800 leading-relaxed">{writingFeedback.correctedVersion}</p>
                </div>
                <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3.5">
                  <p className="text-xs font-semibold text-emerald-800 mb-1">Natural Upgraded Phrasing</p>
                  <p className="text-emerald-950 leading-relaxed">{writingFeedback.upgradedPhrasing}</p>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* SPEAKING DRILL */}
      {activeSkill === 'speaking' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 rounded-3xl border border-slate-200 bg-white p-6 sm:p-7 space-y-5">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span className="font-medium text-indigo-700">Speaking Roleplay</span>
              <span aria-hidden="true">·</span>
              <span>{bundle.speaking.scenarioTitle}</span>
            </div>
            <p className="text-base leading-relaxed text-slate-800">{bundle.speaking.roleplayPrompt}</p>

            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-600">Partner says:</span>
                <button
                  type="button"
                  onClick={() => speakText(bundle.speaking.partnerLine.replace(/"/g, ''), 0.95)}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-indigo-600 hover:bg-indigo-50"
                >
                  <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Listen
                </button>
              </div>
              <p className="text-sm italic text-slate-800 leading-relaxed">{bundle.speaking.partnerLine}</p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={toggleSpeakingRecord}
                className={`inline-flex h-12 items-center justify-center gap-2 rounded-xl px-5 text-sm font-semibold transition-colors ${
                  isRecording
                    ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                    : 'bg-indigo-600 text-white hover:bg-indigo-700'
                }`}
              >
                {isRecording ? (
                  <>
                    <MicOff className="h-4 w-4" aria-hidden="true" />
                    Stop Recording
                  </>
                ) : (
                  <>
                    <Mic className="h-4 w-4" aria-hidden="true" />
                    Start Speech Capture
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => setShowModelAnswer((v) => !v)}
                className="inline-flex h-12 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                {showModelAnswer ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                {showModelAnswer ? 'Hide Model Answer' : 'View Model Answer'}
              </button>
            </div>

            <div>
              <label htmlFor="speaking-transcript" className="block text-xs font-medium text-slate-700 mb-2">
                Captured transcript (editable)
              </label>
              <textarea
                id="speaking-transcript"
                rows={4}
                value={transcript}
                onChange={(e) => setTranscript(e.target.value)}
                placeholder="Tap Start Speech Capture and speak aloud, or type your response here..."
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-100"
              />
            </div>

            {speakingError && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-sm text-amber-900">
                {speakingError}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleSpeakingFeedback}
                disabled={speakingLoading}
                className="inline-flex h-11 items-center gap-2 rounded-xl bg-slate-900 px-5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
              >
                {speakingLoading && <Loader2 className="h-4 w-4 animate-spin" />}
                {speakingLoading ? 'Evaluating fluency...' : 'Evaluate My Response'}
              </button>
              <button
                type="button"
                onClick={() => onCompleteDrill(lesson.day, 'speaking')}
                className="text-xs font-medium text-slate-600 hover:text-emerald-700"
              >
                {dayProgress.speaking ? 'Speaking completed' : 'Mark complete manually'}
              </button>
            </div>

            {showModelAnswer && (
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-emerald-800">Model Answer</p>
                  <button
                    type="button"
                    onClick={() => speakText(bundle.speaking.modelAnswer, 0.95)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-emerald-800 hover:underline"
                  >
                    <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Play audio
                  </button>
                </div>
                <p className="text-sm leading-relaxed text-emerald-950">{bundle.speaking.modelAnswer}</p>
              </div>
            )}
          </div>

          <div className="lg:col-span-5 rounded-3xl border border-slate-200 bg-white p-6 space-y-5">
            <div>
              <h3 className="font-display text-lg font-semibold text-slate-900">Fluency Tips</h3>
              <ul className="mt-3 space-y-2 text-sm text-slate-600 list-disc pl-5">
                {bundle.speaking.fluencyTips.map((tip) => (
                  <li key={tip}>{tip}</li>
                ))}
              </ul>
            </div>

            <div className="border-t border-slate-100 pt-4">
              <p className="text-xs font-semibold text-slate-700 mb-2">Useful phrases to weave in</p>
              <div className="flex flex-wrap gap-2 text-xs text-slate-700">
                {bundle.speaking.targetPhrases.map((phrase, idx) => (
                  <React.Fragment key={phrase}>
                    <span className="font-medium text-indigo-700">{phrase}</span>
                    {idx < bundle.speaking.targetPhrases.length - 1 && (
                      <span className="text-slate-300" aria-hidden="true">·</span>
                    )}
                  </React.Fragment>
                ))}
              </div>
            </div>

            {speakingFeedback && (
              <div className="border-t border-slate-100 pt-4 space-y-3 text-sm">
                <div className="flex items-baseline justify-between gap-2">
                  <div className="flex items-baseline gap-2">
                    <span className="font-semibold text-slate-900">Fluency Review</span>
                    {speakingFeedback.fallbackUsed && speakingFeedback.provider === 'deepseek' && (
                      <span className="text-xs text-slate-400">via DeepSeek fallback</span>
                    )}
                  </div>
                  <span className="font-display text-xl font-bold text-emerald-700 tabular-nums">
                    {speakingFeedback.fluencyScore}/100
                  </span>
                </div>
                <p className="text-slate-700">{speakingFeedback.encouragement}</p>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <p className="text-xs font-semibold text-slate-700 mb-1">Natural Upgrade</p>
                  <p className="text-slate-900">{speakingFeedback.naturalUpgrade}</p>
                </div>
                <ul className="space-y-1 text-slate-600 list-disc pl-4">
                  {speakingFeedback.fluencyTips.map((tip) => (
                    <li key={tip}>{tip}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      )}

      {/* LISTENING DRILL */}
      {activeSkill === 'listening' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 rounded-3xl border border-slate-200 bg-white p-6 sm:p-7 space-y-5">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span className="font-medium text-indigo-700">Audio-First Listening</span>
              <span aria-hidden="true">·</span>
              <span>{bundle.listening.speakerContext}</span>
            </div>
            <h2 className="font-display text-2xl font-bold text-slate-900">{bundle.listening.title}</h2>
            <p className="text-sm text-slate-600">{bundle.listening.playbackRateHint}</p>

            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 space-y-4">
              {!tts.isSupported && !tts.aiVoiceEnabled && (
                <p className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
                  Built-in browser speech playback is not supported in this browser. Enable AI Voice in Voice settings, open the optional transcript below, or try Chrome, Edge, or Safari.
                </p>
              )}

              {tts.error && (
                <p className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
                  {tts.error}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-3">
                {!isMainAudioActive ? (
                  <button
                    type="button"
                    disabled={!tts.isSupported && !tts.aiVoiceEnabled}
                    onClick={() => speakText(bundle.listening.audioScript, 1.0, true)}
                    className="inline-flex h-12 items-center gap-2 rounded-xl bg-indigo-600 px-5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    {tts.isLoading && tts.activeSourceId === 'listening-main' ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        Loading Audio
                      </>
                    ) : (
                      <>
                        <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                        Play Audio
                      </>
                    )}
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={toggleMainAudioPause}
                      className="inline-flex h-12 items-center gap-2 rounded-xl bg-indigo-600 px-5 text-sm font-semibold text-white hover:bg-indigo-700"
                    >
                      {tts.isPaused ? (
                        <>
                          <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                          Resume
                        </>
                      ) : (
                        <>
                          <Pause className="h-4 w-4" aria-hidden="true" />
                          Pause
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={stopMainAudio}
                      className="inline-flex h-12 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-100"
                    >
                      <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                      Stop
                    </button>
                  </>
                )}

                <div className="inline-flex items-center gap-1 rounded-xl bg-white border border-slate-200 p-1">
                  {([0.76, 1.0] as const).map((presetRate) => (
                    <button
                      key={presetRate}
                      type="button"
                      onClick={() => tts.setRate(presetRate)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-medium tabular-nums transition-colors ${
                        Math.abs(tts.rate - presetRate) < 0.03
                          ? 'bg-indigo-50 text-indigo-700'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {presetRate < 0.9 ? '0.76× Slow' : '1.0× Normal'}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => setShowVoiceSettings((v) => !v)}
                  className={`inline-flex h-9 items-center gap-1.5 rounded-xl border px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    showVoiceSettings
                      ? 'border-indigo-300 bg-indigo-50 text-indigo-700'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                  Voice
                </button>
              </div>

              {showVoiceSettings && (
                <div className="space-y-4 border-t border-slate-200 pt-4 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-0.5">
                        {(['en-US', 'en-GB'] as const).map((option) => (
                          <button
                            key={option}
                            type="button"
                            onClick={() => tts.setAccent(option)}
                            className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
                              tts.accent === option
                                ? 'bg-indigo-50 text-indigo-700'
                                : 'text-slate-600 hover:text-slate-900'
                            }`}
                          >
                            {option === 'en-US' ? 'US English' : 'UK English'}
                          </button>
                        ))}
                      </div>

                      <div className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-0.5">
                        {(['female', 'male'] as const).map((option) => (
                          <button
                            key={option}
                            type="button"
                            onClick={() => tts.setGender(option)}
                            className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
                              tts.gender === option
                                ? 'bg-indigo-50 text-indigo-700'
                                : 'text-slate-600 hover:text-slate-900'
                            }`}
                          >
                            {option === 'female' ? 'Female (Kore)' : 'Male (Charon)'}
                          </button>
                        ))}
                      </div>

                      <button
                        type="button"
                        onClick={() => tts.setAiVoiceEnabled(!tts.aiVoiceEnabled)}
                        className={`rounded-lg border px-2.5 py-1.5 font-medium transition-colors ${
                          tts.aiVoiceEnabled
                            ? 'border-indigo-200 bg-indigo-50 text-indigo-700'
                            : 'border-slate-200 bg-white text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {tts.aiVoiceEnabled ? 'AI Voice + Fallback' : 'Browser Only'}
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => tts.previewVoice()}
                      disabled={tts.isLoading && tts.activeSourceId === 'voice-preview'}
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-60"
                    >
                      {tts.isLoading && tts.activeSourceId === 'voice-preview' ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                      ) : (
                        <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      Preview Voice
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="sm:col-span-1 space-y-1.5">
                      <label htmlFor="tts-voice-select" className="block font-medium text-slate-700">
                        Device Fallback Voice
                      </label>
                      <select
                        id="tts-voice-select"
                        value={tts.selectedVoiceURI}
                        onChange={(e) => tts.setSelectedVoiceURI(e.target.value)}
                        disabled={tts.voices.length === 0}
                        className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-800 focus:border-indigo-500 focus:outline-none disabled:opacity-60"
                      >
                        {tts.voices.length === 0 ? (
                          <option value="">Browser default English voice</option>
                        ) : (
                          tts.voices.map((voice) => (
                            <option key={voice.voiceURI} value={voice.voiceURI}>
                              {voice.name} ({voice.lang})
                            </option>
                          ))
                        )}
                      </select>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <label htmlFor="tts-rate-slider" className="font-medium text-slate-700">
                          Speed
                        </label>
                        <span className="font-mono text-slate-600 tabular-nums">
                          {tts.rate.toFixed(2)}×
                        </span>
                      </div>
                      <input
                        id="tts-rate-slider"
                        type="range"
                        min={0.6}
                        max={1.4}
                        step={0.04}
                        value={tts.rate}
                        onChange={(e) => tts.setRate(Number(e.target.value))}
                        className="w-full accent-indigo-600"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <label htmlFor="tts-pitch-slider" className="font-medium text-slate-700">
                          Pitch
                        </label>
                        <span className="font-mono text-slate-600 tabular-nums">
                          {tts.pitch.toFixed(2)}
                        </span>
                      </div>
                      <input
                        id="tts-pitch-slider"
                        type="range"
                        min={0.7}
                        max={1.3}
                        step={0.02}
                        value={tts.pitch}
                        onChange={(e) => tts.setPitch(Number(e.target.value))}
                        className="w-full accent-indigo-600"
                      />
                    </div>
                  </div>
                </div>
              )}

              <button
                type="button"
                onClick={() => setShowTranscript((v) => !v)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-600 hover:text-indigo-800"
              >
                {showTranscript ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                {showTranscript ? 'Hide transcript' : 'Show optional transcript'}
              </button>

              {showTranscript && (
                <p className="border-t border-slate-200 pt-3 text-sm leading-relaxed text-slate-700">
                  {bundle.listening.audioScript}
                </p>
              )}
            </div>
          </div>

          <div className="lg:col-span-5 rounded-3xl border border-slate-200 bg-white p-6 space-y-5">
            <h3 className="font-display text-lg font-semibold text-slate-900">Listening Check</h3>
            {bundle.listening.questions.map((q, qIdx) => {
              const picked = listeningAnswers[q.id];
              const isCorrect = picked === q.correctIndex;
              return (
                <div key={q.id} className="space-y-2.5 pb-4 border-b border-slate-100 last:border-b-0 last:pb-0">
                  <p className="text-sm font-medium text-slate-900">
                    {qIdx + 1}. {q.question}
                  </p>
                  <div className="space-y-2">
                    {q.options.map((opt, oIdx) => {
                      const chosen = picked === oIdx;
                      return (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => setListeningAnswers((prev) => ({ ...prev, [q.id]: oIdx }))}
                          className={`w-full min-h-[44px] rounded-xl border px-3.5 py-2.5 text-left text-sm transition-colors ${
                            chosen && oIdx === q.correctIndex
                              ? 'border-emerald-500 bg-emerald-50 text-emerald-900 font-medium'
                              : chosen
                              ? 'border-amber-400 bg-amber-50 text-amber-900'
                              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                  {picked !== undefined && (
                    <p className={`text-xs leading-relaxed ${isCorrect ? 'text-emerald-700' : 'text-amber-800'}`}>
                      {isCorrect ? 'Correct: ' : 'Tip: '}
                      {q.explanation}
                    </p>
                  )}
                </div>
              );
            })}
            <button
              type="button"
              onClick={() => onCompleteDrill(lesson.day, 'listening')}
              className="w-full h-11 rounded-xl bg-indigo-600 text-sm font-semibold text-white hover:bg-indigo-700 transition-colors"
            >
              {dayProgress.listening ? 'Listening Drill Completed' : 'Mark Listening Complete'}
            </button>
          </div>
        </div>
      )}

      {/* ACCENT DRILL */}
      {activeSkill === 'accent' && (
        <div className="space-y-6">
          <div className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-7">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-indigo-700">International English Clarity</p>
                <h2 className="mt-1 font-display text-2xl font-bold text-slate-900">
                  {bundle.accent.focusTitle}
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-600 max-w-2xl">
                  {bundle.accent.intonationGuide}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onCompleteDrill(lesson.day, 'accent')}
                className="inline-flex h-11 items-center justify-center rounded-xl bg-indigo-600 px-5 text-sm font-semibold text-white hover:bg-indigo-700 whitespace-nowrap shrink-0"
              >
                {dayProgress.accent ? 'Accent Completed' : 'Mark Accent Complete'}
              </button>
            </div>

            <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-4">
              {bundle.accent.minimalPairs.map((pair) => (
                <div key={pair.id} className="rounded-2xl border border-slate-200 bg-slate-50 p-5 space-y-4">
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => speakText(pair.wordA, 0.85)}
                      className="flex flex-col items-start rounded-xl border border-slate-200 bg-white p-3.5 hover:border-indigo-300 transition-colors"
                    >
                      <span className="text-xs font-mono text-indigo-700">{pair.soundA}</span>
                      <span className="mt-1 font-display text-lg font-bold text-slate-900">{pair.wordA}</span>
                      <span className="font-mono text-xs text-slate-500">{pair.ipaA}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => speakText(pair.wordB, 0.85)}
                      className="flex flex-col items-start rounded-xl border border-slate-200 bg-white p-3.5 hover:border-emerald-300 transition-colors"
                    >
                      <span className="text-xs font-mono text-emerald-700">{pair.soundB}</span>
                      <span className="mt-1 font-display text-lg font-bold text-slate-900">{pair.wordB}</span>
                      <span className="font-mono text-xs text-slate-500">{pair.ipaB}</span>
                    </button>
                  </div>
                  <p className="text-xs leading-relaxed text-slate-600">{pair.tip}</p>
                  <button
                    type="button"
                    onClick={() => speakText(pair.sampleSentence, 0.9)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-600 hover:text-indigo-800"
                  >
                    <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                    “{pair.sampleSentence}”
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="rounded-3xl border border-slate-200 bg-white p-6 space-y-4">
              <h3 className="font-display text-lg font-semibold text-slate-900">Word Stress Patterns</h3>
              {bundle.accent.stressPatterns.map((item) => (
                <div key={item.word} className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-2">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {item.syllables.map((syl, idx) => (
                        <span
                          key={`${item.word}-${idx}`}
                          className={`rounded-md px-2.5 py-1 text-sm font-mono ${
                            idx === item.stressedIndex
                              ? 'bg-indigo-600 text-white font-semibold'
                              : 'bg-white border border-slate-200 text-slate-600'
                          }`}
                        >
                          {syl}
                        </span>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() => speakText(item.word, 0.85)}
                      aria-label={`Hear ${item.word}`}
                      className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-indigo-600 hover:bg-indigo-50 shrink-0"
                    >
                      <Volume2 className="h-4 w-4" />
                    </button>
                  </div>
                  <p className="font-mono text-xs text-slate-500">{item.ipa}</p>
                  <p className="text-xs text-slate-600">{item.note}</p>
                </div>
              ))}
            </div>

            <div className="rounded-3xl border border-slate-200 bg-white p-6 space-y-4">
              <h3 className="font-display text-lg font-semibold text-slate-900">Phoneme Breakdown</h3>
              {bundle.accent.phonemeBreakdown.map((ph) => (
                <div key={ph.symbol} className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-1.5">
                  <div className="flex items-baseline gap-2.5">
                    <span className="font-mono text-lg font-semibold text-indigo-700">{ph.symbol}</span>
                    <span className="font-display text-sm font-semibold text-slate-900">{ph.name}</span>
                  </div>
                  <p className="text-xs leading-relaxed text-slate-600">{ph.mouthGuide}</p>
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {ph.examples.map((ex) => (
                      <button
                        key={ex}
                        type="button"
                        onClick={() => speakText(ex, 0.85)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:border-indigo-300 hover:text-indigo-700"
                      >
                        <Volume2 className="h-3 w-3" aria-hidden="true" />
                        {ex}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
