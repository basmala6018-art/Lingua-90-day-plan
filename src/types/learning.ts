export type CEFRLevel = 'A1' | 'A2' | 'B1' | 'B2' | 'C1';

export type PhaseId = 'foundation' | 'fluency' | 'mastery';

export type SkillType = 'reading' | 'writing' | 'speaking' | 'listening' | 'accent';

export type ResourceSkill = 'Speaking' | 'Accent' | 'Vocabulary' | 'Listening' | 'Grammar';

export type AppTab = 'today' | 'roadmap' | 'drills' | 'resources' | 'tutor' | 'admin';

export interface PhaseInfo {
  id: PhaseId;
  number: 1 | 2 | 3;
  name: string;
  rangeLabel: string;
  startDay: number;
  endDay: number;
  tagline: string;
  description: string;
  imageUrl: string;
  imageAlt: string;
}

export interface DayLesson {
  day: number;
  week: number;
  phase: PhaseId;
  title: string;
  focus: string;
  cefrTarget: CEFRLevel;
  grammarTopic: string;
  estimatedMinutes: number;
  xpReward: number;
  resourceId: string;
}

export interface VocabDefinition {
  word: string;
  phonetic: string;
  partOfSpeech: string;
  definition: string;
  example: string;
}

export interface ReadingQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface ReadingDrillData {
  title: string;
  cefr: CEFRLevel;
  passage: string;
  vocabulary: VocabDefinition[];
  questions: ReadingQuestion[];
}

export interface WritingDrillData {
  prompt: string;
  targetTone: string;
  suggestedLength: string;
  focusChecklist: string[];
  starterSentence: string;
}

export interface SpeakingDrillData {
  scenarioTitle: string;
  roleplayPrompt: string;
  partnerLine: string;
  fluencyTips: string[];
  modelAnswer: string;
  targetPhrases: string[];
}

export interface ListeningDrillData {
  title: string;
  speakerContext: string;
  audioScript: string;
  playbackRateHint: string;
  questions: ReadingQuestion[];
}

export interface MinimalPair {
  id: string;
  soundA: string;
  soundB: string;
  wordA: string;
  ipaA: string;
  wordB: string;
  ipaB: string;
  tip: string;
  sampleSentence: string;
}

export interface StressItem {
  word: string;
  syllables: string[];
  stressedIndex: number;
  ipa: string;
  note: string;
}

export interface AccentDrillData {
  focusTitle: string;
  intonationGuide: string;
  minimalPairs: MinimalPair[];
  stressPatterns: StressItem[];
  phonemeBreakdown: {
    symbol: string;
    name: string;
    mouthGuide: string;
    examples: string[];
  }[];
}

export interface DailyDrillsBundle {
  day: number;
  reading: ReadingDrillData;
  writing: WritingDrillData;
  speaking: SpeakingDrillData;
  listening: ListeningDrillData;
  accent: AccentDrillData;
}

export interface VideoResource {
  id: string;
  title: string;
  creator: string;
  platform: 'YouTube' | 'TikTok';
  duration: string;
  skill: ResourceSkill;
  level: CEFRLevel;
  summary: string;
  url: string;
  phase: PhaseId;
  youtubeId?: string;
  externalSearchUrl?: string;
  keyTakeaways?: string[];
  practicePrompt?: string;
}

export interface PlacementQuestion {
  id: string;
  category: 'Grammar' | 'Vocabulary' | 'Reading';
  level: CEFRLevel;
  weight: number;
  passage?: string;
  prompt: string;
  options: string[];
  correctIndex: number;
}

export interface PlacementEvaluation {
  cefrEstimate: CEFRLevel;
  score: number;
  strengths: string[];
  improvements: string[];
  summary: string;
  provider?: 'gemini' | 'deepseek';
  fallbackUsed?: boolean;
}

export interface PlacementCategoryScore {
  category: 'Grammar' | 'Vocabulary' | 'Reading';
  correct: number;
  total: number;
  percent: number;
}

export interface PlacementResult {
  level: CEFRLevel;
  mcqScore: number;
  mcqTotal: number;
  mcqLevel: CEFRLevel;
  categoryBreakdown?: PlacementCategoryScore[];
  weakAreas?: string[];
  goals?: string;
  writingPrompt: string;
  writingResponse: string;
  aiEvaluation: PlacementEvaluation | null;
  completedAt: string;
}

export interface RoadmapWeekTheme {
  title: string;
  phase: PhaseId;
}

export interface PersonalizedRoadmap {
  summary: string;
  strengths: string[];
  weakAreas: string[];
  goals: string;
  weekThemes: Record<number, RoadmapWeekTheme>;
  days: DayLesson[];
  generatedAt: string;
  provider?: 'gemini' | 'deepseek';
  fallbackUsed?: boolean;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  actionTag?: string;
  provider?: 'gemini' | 'deepseek';
  fallbackUsed?: boolean;
}

export interface DayDrillProgress {
  reading?: boolean;
  writing?: boolean;
  speaking?: boolean;
  listening?: boolean;
  accent?: boolean;
}

export interface LearnerState {
  hasCompletedPlacement: boolean;
  placementResult: PlacementResult | null;
  cefrLevel: CEFRLevel;
  currentDay: number;
  unlockedUpToDay: number;
  completedDays: number[];
  completedDrills: Record<number, DayDrillProgress>;
  xp: number;
  streak: number;
  lastCheckInDate: string | null;
  tutorMessages: ChatMessage[];
  dailyGoalMinutes: number;
}
