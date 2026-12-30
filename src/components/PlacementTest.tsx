import React, { useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, Loader2, Mic, MicOff, X } from 'lucide-react';
import {
  PLACEMENT_QUESTIONS,
  PLACEMENT_WRITING_PROMPT,
  blendCefrLevels,
  calculateCategoryBreakdown,
  calculateMcqLevel,
} from '../data/placement';
import { getResourceById } from '../data/resources';
import { getUnlockDayForLevel } from '../lib/storage';
import type {
  CEFRLevel,
  PersonalizedRoadmap,
  PlacementEvaluation,
  PlacementResult,
} from '../types/learning';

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

interface PlacementTestProps {
  dailyGoalMinutes?: number;
  onComplete: (result: PlacementResult, roadmap: PersonalizedRoadmap | null) => void;
  onSkip: () => void;
  canClose?: boolean;
  freePreviewOnly?: boolean;
}

const WEAK_AREA_OPTIONS = [
  'Grammar accuracy',
  'Speaking confidence',
  'Vocabulary range',
  'Reading speed',
  'Listening comprehension',
  'Accent & clarity',
];

const GOAL_PRESETS = [
  'Speak confidently in daily conversations',
  'Communicate clearly in meetings and interviews',
  'Travel comfortably without translating',
  'Improve grammar and writing precision',
];

const LEVEL_SUMMARIES: Record<CEFRLevel, string> = {
  A1: 'Foundation focus — building reliable everyday sentences, essential vocabulary, and clear speaking habits.',
  A2: 'High-A2 bridge — sharpening past stories, prepositions, questions, and smoother conversation flow.',
  B1: 'Fluency focus — expanding active listening, phrasal verbs, and confident multi-sentence replies.',
  B2: 'Upper-Fluency focus — refining rhythm, diplomacy, idioms, and natural spontaneous speech.',
  C1: 'Mastery focus — polishing nuance, executive clarity, persuasion, and international accent stress.',
};

export const PlacementTest: React.FC<PlacementTestProps> = ({
  dailyGoalMinutes = 20,
  onComplete,
  onSkip,
  canClose = false,
  freePreviewOnly = false,
}) => {
  const [step, setStep] = useState<'intro' | 'questions' | 'writing' | 'evaluating' | 'result'>('intro');
  const [statusLabel, setStatusLabel] = useState('Analyzing your writing & quiz');
  const [questionIndex, setQuestionIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [writingResponse, setWritingResponse] = useState('');
  const [selectedWeakAreas, setSelectedWeakAreas] = useState<string[]>([]);
  const [personalGoal, setPersonalGoal] = useState('');
  const [evalError, setEvalError] = useState<string | null>(null);
  const [roadmapNotice, setRoadmapNotice] = useState<string | null>(null);
  const [finalResult, setFinalResult] = useState<PlacementResult | null>(null);
  const [generatedRoadmap, setGeneratedRoadmap] = useState<PersonalizedRoadmap | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  const currentQuestion = PLACEMENT_QUESTIONS[questionIndex];
  const answeredCount = Object.keys(answers).length;
  const mcqSummary = useMemo(() => calculateMcqLevel(answers), [answers]);
  const categoryBreakdown = useMemo(() => calculateCategoryBreakdown(answers), [answers]);

  const enterWritingStep = () => {
    // Pre-select quiz categories where the learner scored under 70%
    if (selectedWeakAreas.length === 0) {
      const autoWeak: string[] = [];
      for (const item of categoryBreakdown) {
        if (item.percent < 70) {
          if (item.category === 'Grammar') autoWeak.push('Grammar accuracy');
          if (item.category === 'Vocabulary') autoWeak.push('Vocabulary range');
          if (item.category === 'Reading') autoWeak.push('Reading speed');
        }
      }
      if (autoWeak.length === 0) autoWeak.push('Speaking confidence');
      setSelectedWeakAreas(autoWeak);
    }
    setStep('writing');
  };

  const toggleWeakArea = (label: string) => {
    setSelectedWeakAreas((prev) =>
      prev.includes(label) ? prev.filter((item) => item !== label) : [...prev, label]
    );
  };

  const toggleVoiceCapture = () => {
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) {
      setEvalError('Voice dictation is not supported in this browser. Please type your response.');
      return;
    }

    if (isRecording && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsRecording(false);
      return;
    }

    setEvalError(null);
    const recognition = new SpeechRec();
    recognition.lang = 'en-US';
    recognition.interimResults = false;
    recognition.continuous = true;

    recognition.onresult = (event) => {
      let combined = '';
      for (let i = 0; i < event.results.length; i += 1) {
        combined += `${event.results[i][0].transcript} `;
      }
      setWritingResponse((prev) => `${prev.trim()} ${combined.trim()}`.trim());
    };
    recognition.onerror = () => {
      setIsRecording(false);
      setEvalError('Microphone capture stopped. You can keep typing or try again.');
    };
    recognition.onend = () => {
      setIsRecording(false);
    };

    recognitionRef.current = recognition;
    setIsRecording(true);
    recognition.start();
  };

  const buildPersonalizedRoadmap = async ({
    level,
    strengths,
    weakAreas,
    goals,
    writingSummary,
  }: {
    level: CEFRLevel;
    strengths: string[];
    weakAreas: string[];
    goals: string;
    writingSummary: string;
  }): Promise<PersonalizedRoadmap | null> => {
    setStatusLabel('Building your personalized 90-day English roadmap');
    try {
      const res = await fetch('/api/gemini/roadmap', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          level,
          strengths,
          weakAreas,
          goals,
          dailyGoalMinutes,
          writingSummary,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.roadmap) {
        setRoadmapNotice(
          data?.error ||
            'Could not generate a custom AI roadmap right now. Your placement level is saved and you can regenerate it by retaking the test.'
        );
        return null;
      }
      return data.roadmap as PersonalizedRoadmap;
    } catch {
      setRoadmapNotice(
        'Network error while generating your custom roadmap. Your placement level is saved with the standard 90-day plan.'
      );
      return null;
    }
  };

  const handleEvaluate = async (skipAi: boolean) => {
    if (isRecording && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsRecording(false);
    }

    setEvalError(null);
    setRoadmapNotice(null);

    const effectiveGoal =
      personalGoal.trim() ||
      writingResponse.trim() ||
      'Build confident everyday speaking, listening, and accurate grammar.';
    const quizStrengths = categoryBreakdown
      .filter((c) => c.percent >= 70)
      .map((c) => `Strong ${c.category.toLowerCase()} foundation (${c.percent}%)`);
    const effectiveWeakAreas =
      selectedWeakAreas.length > 0 ? selectedWeakAreas : ['Speaking confidence'];

    setStep('evaluating');

    let aiEval: PlacementEvaluation | null = null;
    let finalLevel: CEFRLevel = mcqSummary.level;

    if (!skipAi && writingResponse.trim().length >= 10) {
      setStatusLabel('Analyzing your writing & quiz');
      try {
        const res = await fetch('/api/gemini/placement', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            prompt: PLACEMENT_WRITING_PROMPT,
            response: writingResponse.trim(),
            mcqLevel: mcqSummary.level,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data?.error || 'Could not evaluate your writing right now.');
        }

        aiEval = data as PlacementEvaluation;
        finalLevel = blendCefrLevels(mcqSummary.level, aiEval.cefrEstimate);
      } catch (err) {
        setEvalError(
          err instanceof Error
            ? `${err.message} You can retry or continue with your quiz result (${mcqSummary.level}).`
            : 'Could not reach the evaluation service.'
        );
        setStep('writing');
        return;
      }
    }

    const strengths = [...(aiEval?.strengths ?? []), ...quizStrengths].slice(0, 5);
    const weakAreas = Array.from(
      new Set([...effectiveWeakAreas, ...(aiEval?.improvements ?? [])])
    ).slice(0, 6);

    const roadmap = await buildPersonalizedRoadmap({
      level: finalLevel,
      strengths,
      weakAreas,
      goals: effectiveGoal,
      writingSummary: aiEval?.summary ?? '',
    });

    const result: PlacementResult = {
      level: finalLevel,
      mcqScore: mcqSummary.correctCount,
      mcqTotal: PLACEMENT_QUESTIONS.length,
      mcqLevel: mcqSummary.level,
      categoryBreakdown,
      weakAreas: effectiveWeakAreas,
      goals: effectiveGoal,
      writingPrompt: PLACEMENT_WRITING_PROMPT,
      writingResponse: writingResponse.trim(),
      aiEvaluation: aiEval,
      completedAt: new Date().toISOString(),
    };

    setGeneratedRoadmap(roadmap);
    setFinalResult(result);
    setStep('result');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-sm p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="placement-heading"
    >
      <div className="relative w-full max-w-2xl rounded-3xl border border-slate-200 bg-white shadow-xl my-auto max-h-[92vh] overflow-y-auto">
        {canClose && (
          <button
            type="button"
            onClick={onSkip}
            aria-label="Close placement test"
            className="absolute right-4 top-4 flex h-11 w-11 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        )}

        {step === 'intro' && (
          <div className="p-6 sm:p-10">
            <p className="text-xs font-medium text-indigo-700">Personalized 90-Day Placement</p>
            <h1
              id="placement-heading"
              className="mt-2 font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 text-balance"
            >
              Build your custom 90-day English roadmap
            </h1>
            <p className="mt-3 text-base leading-relaxed text-slate-600 max-w-xl">
              Answer 10 short questions across grammar, vocabulary, and reading, pick your focus areas and 90-day goal, and Gemini will craft a tailored Days 1–90 study plan linked to curated YouTube & TikTok lessons.
            </p>

            <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-4 border-y border-slate-200 py-5 text-sm">
              <div>
                <p className="font-semibold text-slate-900 tabular-nums">10 questions</p>
                <p className="mt-0.5 text-slate-500">Grammar, vocab & reading</p>
              </div>
              <div>
                <p className="font-semibold text-slate-900">Tailored Days 1–90</p>
                <p className="mt-0.5 text-slate-500">Built for your goals & weak spots</p>
              </div>
              <div>
                <p className="font-semibold text-slate-900">Free Days 1–7</p>
                <p className="mt-0.5 text-slate-500">Preview saved to your account</p>
              </div>
            </div>

            <div className="mt-7 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <button
                type="button"
                onClick={() => setStep('questions')}
                className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-6 text-sm font-semibold text-white hover:bg-indigo-700 transition-colors"
              >
                Start Placement Test
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={onSkip}
                className="inline-flex h-12 items-center justify-center rounded-xl px-5 text-sm font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors"
              >
                Skip for now (start at Day 1)
              </button>
            </div>
          </div>
        )}

        {step === 'questions' && (
          <div className="p-6 sm:p-8">
            <div className="flex items-center justify-between gap-4 pr-10">
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <span className="font-medium text-indigo-700">{currentQuestion.category}</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">Target {currentQuestion.level}</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">
                  {questionIndex + 1} / {PLACEMENT_QUESTIONS.length}
                </span>
              </div>
              <span className="text-xs font-medium text-slate-500 tabular-nums">
                {answeredCount} answered
              </span>
            </div>

            <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-indigo-600 transition-all duration-300"
                style={{ width: `${((questionIndex + 1) / PLACEMENT_QUESTIONS.length) * 100}%` }}
              />
            </div>

            {currentQuestion.passage && (
              <div className="mt-6 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm leading-relaxed text-slate-700">
                {currentQuestion.passage}
              </div>
            )}

            <h2
              id="placement-heading"
              className="mt-6 font-display text-xl font-semibold leading-snug text-slate-900"
            >
              {currentQuestion.prompt}
            </h2>

            <div className="mt-5 space-y-2.5">
              {currentQuestion.options.map((option, idx) => {
                const selected = answers[currentQuestion.id] === idx;
                return (
                  <button
                    key={option}
                    type="button"
                    onClick={() =>
                      setAnswers((prev) => ({
                        ...prev,
                        [currentQuestion.id]: idx,
                      }))
                    }
                    className={`w-full min-h-[48px] flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left text-sm transition-colors ${
                      selected
                        ? 'border-indigo-600 bg-indigo-50 text-indigo-900 font-medium'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    <span>{option}</span>
                    {selected && <CheckCircle2 className="h-4 w-4 text-indigo-600 shrink-0" />}
                  </button>
                );
              })}
            </div>

            <div className="mt-7 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() =>
                  questionIndex === 0 ? setStep('intro') : setQuestionIndex((i) => i - 1)
                }
                className="inline-flex h-11 items-center gap-1.5 rounded-xl px-4 text-sm font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                Back
              </button>

              {questionIndex < PLACEMENT_QUESTIONS.length - 1 ? (
                <button
                  type="button"
                  disabled={answers[currentQuestion.id] === undefined}
                  onClick={() => setQuestionIndex((i) => i + 1)}
                  className="inline-flex h-11 items-center gap-2 rounded-xl bg-indigo-600 px-5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                >
                  Next
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              ) : (
                <button
                  type="button"
                  disabled={answers[currentQuestion.id] === undefined}
                  onClick={enterWritingStep}
                  className="inline-flex h-11 items-center gap-2 rounded-xl bg-indigo-600 px-5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                >
                  Goals & Writing Step
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>
        )}

        {step === 'writing' && (
          <div className="p-6 sm:p-8 space-y-5">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                <span className="font-medium text-indigo-700">Step 2 of 2</span>
                <span aria-hidden="true">·</span>
                <span>Tailor Your 90-Day Roadmap</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">Quiz baseline: {mcqSummary.level}</span>
              </div>
              <h2 id="placement-heading" className="mt-2 font-display text-2xl font-bold text-slate-900">
                Personalize your focus & goals
              </h2>
            </div>

            {/* Category score strip */}
            <div className="grid grid-cols-3 gap-2.5 text-xs">
              {categoryBreakdown.map((item) => (
                <div
                  key={item.category}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5"
                >
                  <p className="text-slate-500">{item.category}</p>
                  <p
                    className={`mt-0.5 font-display text-sm font-bold tabular-nums ${
                      item.percent >= 70 ? 'text-emerald-700' : 'text-amber-700'
                    }`}
                  >
                    {item.correct}/{item.total} ({item.percent}%)
                  </p>
                </div>
              ))}
            </div>

            {/* Weak areas multi-select */}
            <div>
              <p className="text-xs font-medium text-slate-700 mb-2">
                Which areas do you want your roadmap to prioritize?
              </p>
              <div className="flex flex-wrap gap-2">
                {WEAK_AREA_OPTIONS.map((area) => {
                  const active = selectedWeakAreas.includes(area);
                  return (
                    <button
                      key={area}
                      type="button"
                      onClick={() => toggleWeakArea(area)}
                      className={`rounded-xl border px-3 py-2 text-xs font-medium transition-colors ${
                        active
                          ? 'border-indigo-600 bg-indigo-50 text-indigo-800'
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {area}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Goal input + quick presets */}
            <div>
              <label htmlFor="placement-goal" className="block text-xs font-medium text-slate-700 mb-1.5">
                Main 90-day goal
              </label>
              <input
                id="placement-goal"
                type="text"
                value={personalGoal}
                onChange={(e) => setPersonalGoal(e.target.value)}
                placeholder="e.g., Speak confidently in job interviews and daily meetings"
                className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-100"
              />
              <div className="mt-2 flex flex-wrap gap-1.5">
                {GOAL_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setPersonalGoal(preset)}
                    className="rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-600 hover:bg-indigo-50 hover:text-indigo-700 transition-colors"
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>

            {/* Short writing/speaking sample */}
            <div>
              <div className="flex items-center justify-between gap-3 mb-1.5">
                <label htmlFor="placement-response" className="text-xs font-medium text-slate-700">
                  Short English sample (optional for AI review)
                </label>
                <button
                  type="button"
                  onClick={toggleVoiceCapture}
                  className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    isRecording
                      ? 'bg-emerald-600 text-white'
                      : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {isRecording ? (
                    <>
                      <MicOff className="h-3.5 w-3.5" aria-hidden="true" />
                      Stop dictation
                    </>
                  ) : (
                    <>
                      <Mic className="h-3.5 w-3.5" aria-hidden="true" />
                      Speak instead
                    </>
                  )}
                </button>
              </div>
              <p className="text-xs text-slate-500 mb-2">{PLACEMENT_WRITING_PROMPT}</p>
              <textarea
                id="placement-response"
                rows={3}
                value={writingResponse}
                onChange={(e) => setWritingResponse(e.target.value)}
                placeholder="Write 2–4 natural sentences here..."
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 p-3.5 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-100"
              />
            </div>

            {evalError && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-sm text-amber-900">
                {evalError}
              </div>
            )}

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-1">
              <button
                type="button"
                onClick={() => handleEvaluate(true)}
                className="inline-flex h-11 items-center justify-center rounded-xl px-4 text-sm font-medium text-slate-600 hover:bg-slate-100 transition-colors"
              >
                Skip sample & generate plan ({mcqSummary.level})
              </button>
              <button
                type="button"
                disabled={writingResponse.trim().length < 10}
                onClick={() => handleEvaluate(false)}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-6 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                Generate My 90-Day Plan
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}

        {step === 'evaluating' && (
          <div className="flex flex-col items-center justify-center p-12 text-center">
            <Loader2 className="h-8 w-8 animate-spin text-indigo-600" aria-hidden="true" />
            <h2 className="mt-4 font-display text-xl font-semibold text-slate-900">
              {statusLabel}
            </h2>
            <p className="mt-1.5 text-sm text-slate-500 max-w-sm">
              Tailoring Foundation, Fluency, and Mastery days with curated YouTube & TikTok resources for your level...
            </p>
          </div>
        )}

        {step === 'result' && finalResult && (
          <div className="p-6 sm:p-8 space-y-5">
            <div>
              <p className="text-xs font-medium text-emerald-700">
                {generatedRoadmap ? 'Personalized 90-Day Roadmap Ready' : 'Placement Complete'}
              </p>
              <div className="mt-1.5 flex flex-wrap items-baseline gap-4">
                <h2
                  id="placement-heading"
                  className="font-display text-4xl font-bold tracking-tight text-slate-900 tabular-nums"
                >
                  CEFR {finalResult.level}
                </h2>
                <span className="text-sm text-slate-500 tabular-nums">
                  Quiz {finalResult.mcqScore}/{finalResult.mcqTotal}
                  {freePreviewOnly
                    ? ' · Days 1–7 unlocked free'
                    : ` · Unlocked through Day ${getUnlockDayForLevel(finalResult.level)}`}
                </span>
              </div>
              <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
                {generatedRoadmap?.summary || LEVEL_SUMMARIES[finalResult.level]}
              </p>
            </div>

            {roadmapNotice && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                {roadmapNotice}
              </div>
            )}

            {finalResult.aiEvaluation && (
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                  <span className="font-semibold text-slate-900">
                    {finalResult.aiEvaluation.fallbackUsed &&
                    finalResult.aiEvaluation.provider === 'deepseek'
                      ? 'Writing Review (via DeepSeek fallback)'
                      : 'AI Writing Review'}
                  </span>
                  <span className="tabular-nums">
                    Estimated {finalResult.aiEvaluation.cefrEstimate} · Score{' '}
                    {finalResult.aiEvaluation.score}/100
                  </span>
                </div>
                <p className="text-sm leading-relaxed text-slate-700">
                  {finalResult.aiEvaluation.summary}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <div>
                    <p className="font-semibold text-emerald-800 mb-1">Strengths</p>
                    <ul className="space-y-1 text-slate-600 list-disc pl-4">
                      {finalResult.aiEvaluation.strengths.map((s) => (
                        <li key={s}>{s}</li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <p className="font-semibold text-indigo-800 mb-1">Next focus</p>
                    <ul className="space-y-1 text-slate-600 list-disc pl-4">
                      {finalResult.aiEvaluation.improvements.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            )}

            {generatedRoadmap && generatedRoadmap.days.length > 0 && (
              <div className="rounded-2xl border border-indigo-100 bg-indigo-50/40 p-4 space-y-3">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-indigo-900">
                    Your Days 1–7 Free Preview
                    {generatedRoadmap.fallbackUsed && generatedRoadmap.provider === 'deepseek'
                      ? ' · via DeepSeek fallback'
                      : ''}
                  </span>
                  <span className="text-indigo-700 tabular-nums">
                    {generatedRoadmap.days.length} custom days saved
                  </span>
                </div>
                <div className="divide-y divide-indigo-100 text-xs">
                  {generatedRoadmap.days.slice(0, 7).map((d) => {
                    const res = getResourceById(d.resourceId);
                    return (
                      <div key={d.day} className="py-2 flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="font-semibold text-slate-900">
                            Day {d.day}: {d.title}
                          </p>
                          <p className="text-slate-600 truncate">{d.focus}</p>
                        </div>
                        <span className="text-[11px] font-medium text-indigo-700 whitespace-nowrap shrink-0">
                          {res.platform}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={() => onComplete(finalResult, generatedRoadmap)}
                className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-6 text-sm font-semibold text-white hover:bg-indigo-700 transition-colors"
              >
                Open My 90-Day Plan
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
