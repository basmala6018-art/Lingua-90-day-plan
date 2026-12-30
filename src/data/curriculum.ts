import type {
  CEFRLevel,
  DayLesson,
  PersonalizedRoadmap,
  PhaseId,
  PhaseInfo,
  RoadmapWeekTheme,
} from '../types/learning';

export const HERO_IMAGE_URL = '/src/assets/images/hero_daily_study_1798572109668.jpg';

export const PHASES: PhaseInfo[] = [
  {
    id: 'foundation',
    number: 1,
    name: 'Foundation',
    rangeLabel: 'Days 1–30',
    startDay: 1,
    endDay: 30,
    tagline: 'Core grammar, parts of speech, essential vocabulary, and sentence structure.',
    description:
      'Build reliable everyday sentences without translating word by word. Master verb tenses, prepositions, high-frequency nouns and verbs, and clear vowel pronunciation.',
    imageUrl: '/src/assets/images/phase_foundation_1798572110260.jpg',
    imageAlt: 'Minimalist linen notebooks, pen, and blank index cards on a stone desk',
  },
  {
    id: 'fluency',
    number: 2,
    name: 'Fluency',
    rangeLabel: 'Days 31–60',
    startDay: 31,
    endDay: 60,
    tagline: 'Everyday conversation, active listening, phrasal verbs, and confident speaking.',
    description:
      'Move from correct textbook phrases to relaxed real-world speech. Connect ideas smoothly, understand faster natural audio, and handle work and social roleplays.',
    imageUrl: '/src/assets/images/phase_fluency_1798572111102.jpg',
    imageAlt: 'Two adults in engaging English conversation inside a sunlit modern cafe',
  },
  {
    id: 'mastery',
    number: 3,
    name: 'Mastery',
    rangeLabel: 'Days 61–90',
    startDay: 61,
    endDay: 90,
    tagline: 'Nuance, idioms, professional communication, and natural accent refinement.',
    description:
      'Communicate persuasively with register control, subtle tone shifts, idiomatic clarity, executive summaries, and confident sentence stress for international English.',
    imageUrl: '/src/assets/images/phase_mastery_1798572111271.jpg',
    imageAlt: 'Minimalist oak studio desk with microphone and open notebook by tall windows',
  },
];

export const PHASE_MAP: Record<PhaseId, PhaseInfo> = {
  foundation: PHASES[0],
  fluency: PHASES[1],
  mastery: PHASES[2],
};

interface DaySeed {
  title: string;
  focus: string;
  grammarTopic: string;
  resourceId: string;
}

const FOUNDATION_SEEDS: DaySeed[] = [
  { title: 'Parts of Speech in Action', focus: 'Nouns, verbs, adjectives, and clear word order', grammarTopic: 'Subject + Verb + Object', resourceId: 'res-1' },
  { title: 'Present Simple Habits', focus: 'Talking naturally about routines and daily schedules', grammarTopic: 'Present Simple & Adverbs of Frequency', resourceId: 'res-2' },
  { title: 'Articles Without Guesswork', focus: 'When to use a, an, the, or no article', grammarTopic: 'Definite & Indefinite Articles', resourceId: 'res-3' },
  { title: 'Pronouns & Ownership', focus: 'Keeping sentences tight without repeating names', grammarTopic: 'Object & Possessive Pronouns', resourceId: 'res-1' },
  { title: 'Asking Sharp Questions', focus: 'Forming clear open and closed questions quickly', grammarTopic: 'Wh- Questions & Auxiliary Verbs', resourceId: 'res-4' },
  { title: 'Describing People & Places', focus: 'Choosing concrete adjectives that paint a scene', grammarTopic: 'Adjective Order & Comparatives', resourceId: 'res-5' },
  { title: 'Weekly Foundation Check', focus: 'Synthesize core routines, questions, and descriptions', grammarTopic: 'Mixed Present Tense Review', resourceId: 'res-2' },
  { title: 'Actions Happening Now', focus: 'Distinguishing habits from temporary live actions', grammarTopic: 'Present Continuous vs. Simple', resourceId: 'res-3' },
  { title: 'Countable & Uncountable', focus: 'Ordering food, shopping, and measuring quantities', grammarTopic: 'Much, Many, A Few, A Little', resourceId: 'res-5' },
  { title: 'Prepositions of Time', focus: 'Speaking accurately about schedules and deadlines', grammarTopic: 'At, On, In for Time', resourceId: 'res-6' },
  { title: 'Prepositions of Place', focus: 'Giving clear directions in cities and buildings', grammarTopic: 'Position & Movement Prepositions', resourceId: 'res-6' },
  { title: 'Regular Past Storytelling', focus: 'Sharing what happened yesterday and last week', grammarTopic: 'Past Simple (-ed) Pronunciation', resourceId: 'res-7' },
  { title: 'High-Frequency Irregular Verbs', focus: 'Automating went, took, saw, thought, and made', grammarTopic: 'Irregular Past Simple Forms', resourceId: 'res-7' },
  { title: 'Storytelling Check-In', focus: 'Linking three past events into one smooth story', grammarTopic: 'Time Sequencers (First, Then, Finally)', resourceId: 'res-4' },
  { title: 'Past Continuous Context', focus: 'Setting background scenes before an interruption', grammarTopic: 'While & When Clauses', resourceId: 'res-8' },
  { title: 'Future Plans & Decisions', focus: 'Choosing between will, going to, and present continuous', grammarTopic: 'Future Forms Overview', resourceId: 'res-2' },
  { title: 'Modal Verbs of Ability', focus: 'Expressing permission, ability, and polite requests', grammarTopic: 'Can, Could & Be Able To', resourceId: 'res-4' },
  { title: 'Obligation & Practical Advice', focus: 'Giving suggestions gently at home or at work', grammarTopic: 'Should, Must & Have To', resourceId: 'res-8' },
  { title: 'Linking Words for Clarity', focus: 'Avoiding short choppy sentences when explaining', grammarTopic: 'Because, Although, So & However', resourceId: 'res-3' },
  { title: 'Core Collocations', focus: 'Pairing make vs. do and take vs. get accurately', grammarTopic: 'Verb-Noun Collocations', resourceId: 'res-5' },
  { title: 'Mid-Phase Fluency Sprint', focus: 'Combining past, present, and future in conversation', grammarTopic: 'Three-Tense Timeline Control', resourceId: 'res-1' },
  { title: 'Introduction to Present Perfect', focus: 'Connecting life experiences to the present moment', grammarTopic: 'Have/Has + Past Participle', resourceId: 'res-9' },
  { title: 'For, Since & Duration', focus: 'Explaining how long you have studied or worked', grammarTopic: 'Present Perfect Duration Markers', resourceId: 'res-9' },
  { title: 'Comparing Options Fairly', focus: 'Weighing two choices with precision and balance', grammarTopic: 'Comparatives, Superlatives & As...As', resourceId: 'res-5' },
  { title: 'Everyday Adverbs & Manner', focus: 'Modifying actions smoothly with adverbs', grammarTopic: 'Adverb Placement Rules', resourceId: 'res-6' },
  { title: 'Direct vs. Polite Requests', focus: 'Sounding courteous in emails, cafes, and calls', grammarTopic: 'Polite Framing with Could & Would', resourceId: 'res-4' },
  { title: 'Gerunds vs. Infinitives Core', focus: 'Avoiding common verb-pattern mistakes', grammarTopic: 'Enjoy Doing vs. Decide to Do', resourceId: 'res-8' },
  { title: 'Zero & First Conditionals', focus: 'Talking about habits, rules, and realistic plans', grammarTopic: 'If + Present, Will / Present', resourceId: 'res-10' },
  { title: 'Sentence Stress Foundations', focus: 'Highlighting content words so listeners follow easily', grammarTopic: 'Content vs. Function Words', resourceId: 'res-11' },
  { title: 'Phase 1 Capstone Review', focus: 'Demonstrate solid everyday structure across all five skills', grammarTopic: 'Foundation Consolidation', resourceId: 'res-10' },
];

const FLUENCY_SEEDS: DaySeed[] = [
  { title: 'Small Talk That Flows', focus: 'Opening conversations warmly and keeping them going', grammarTopic: 'Follow-Up Questions & Echoing', resourceId: 'res-12' },
  { title: 'Phrasal Verbs for Daily Life', focus: 'Using get up, run into, put off, and figure out naturally', grammarTopic: 'Separable vs. Inseparable Phrasal Verbs', resourceId: 'res-13' },
  { title: 'Active Listening Signals', focus: 'Showing engagement with natural conversational responses', grammarTopic: 'Backchanneling & Paraphrasing', resourceId: 'res-14' },
  { title: 'Opinions Without Friction', focus: 'Sharing your view clearly while staying collaborative', grammarTopic: 'Softening Language & Hedging', resourceId: 'res-12' },
  { title: 'Present Perfect vs. Past Simple', focus: 'Choosing the exact right tense for life updates', grammarTopic: 'Finished Time vs. Open Time', resourceId: 'res-9' },
  { title: 'Storytelling with Rhythm', focus: 'Pacing anecdotes so listeners stay curious', grammarTopic: 'Narrative Tenses Together', resourceId: 'res-14' },
  { title: 'Fluency Week 6 Check-In', focus: 'Sustain a two-minute spontaneous conversation', grammarTopic: 'Discourse Markers (Actually, Basically)', resourceId: 'res-12' },
  { title: 'Work & Project Phrasal Verbs', focus: 'Talking about deadlines, reviews, and teamwork', grammarTopic: 'Follow Up, Wrap Up, Catch Up', resourceId: 'res-13' },
  { title: 'Second Conditional Scenarios', focus: 'Imagining hypothetical choices and creative ideas', grammarTopic: 'If + Past, Would + Base', resourceId: 'res-10' },
  { title: 'Agreeing & Disagreeing Gracefully', focus: 'Pushing back respectfully in meetings and debates', grammarTopic: 'Diplomatic Contrast Phrases', resourceId: 'res-15' },
  { title: 'Connected Speech Basics', focus: 'Catching linked words when native speakers speed up', grammarTopic: 'Vowel-to-Consonant Linking', resourceId: 'res-11' },
  { title: 'Passive Voice for Clarity', focus: 'Highlighting results and processes naturally', grammarTopic: 'Passive Structures in Work Updates', resourceId: 'res-16' },
  { title: 'Relative Clauses Made Simple', focus: 'Adding context in one fluid sentence instead of three', grammarTopic: 'Who, Which, That & Where', resourceId: 'res-16' },
  { title: 'Conversation Speed Drill', focus: 'Reacting immediately without over-editing', grammarTopic: 'Thinking-Time Fillers', resourceId: 'res-14' },
  { title: 'Reported Speech in Summaries', focus: 'Recapping what a colleague or friend told you', grammarTopic: 'Tense Backshifting Essentials', resourceId: 'res-16' },
  { title: 'Phone & Video Call Fluency', focus: 'Handling audio lags, clarifications, and wrap-ups', grammarTopic: 'Clarification Strategies', resourceId: 'res-15' },
  { title: 'Phrasal Verbs of Movement', focus: 'Navigating travel, airports, and unexpected changes', grammarTopic: 'Check In, Head Out, Drop Off', resourceId: 'res-13' },
  { title: 'Modal Verbs for Deduction', focus: 'Guessing logically about present and past events', grammarTopic: 'Must Be, Might Be, Can’t Be', resourceId: 'res-10' },
  { title: 'Emotions & Nuanced Adjectives', focus: 'Replacing good and bad with vivid exact words', grammarTopic: 'Gradable vs. Extreme Adjectives', resourceId: 'res-5' },
  { title: 'Fast Audio Comprehension', focus: 'Tracking main ideas inside rapid informal speech', grammarTopic: 'Weak Forms & Schwa Reduction', resourceId: 'res-11' },
  { title: 'Mid-Phase Storytelling Lab', focus: 'Tell a memorable 90-second personal turning point', grammarTopic: 'Past Perfect for Earlier Events', resourceId: 'res-14' },
  { title: 'Negotiating Plans & Compromises', focus: 'Proposing alternatives that work for everyone', grammarTopic: 'Conditional Negotiation Phrases', resourceId: 'res-15' },
  { title: 'Preposition & Verb Pairs', focus: 'Mastering depend on, look forward to, and insist on', grammarTopic: 'Dependent Prepositions', resourceId: 'res-6' },
  { title: 'Natural Contractions & Rhythm', focus: 'Sounding fluid with wanna, gonna recognition & contractions', grammarTopic: 'Spoken Stress-Timed Rhythm', resourceId: 'res-11' },
  { title: 'Giving Clear Instructions', focus: 'Walking someone through a process step by step', grammarTopic: 'Sequencing & Imperative Softeners', resourceId: 'res-15' },
  { title: 'Handling Misunderstandings', focus: 'Repairing confusion calmly without losing confidence', grammarTopic: 'Reformulation & Check-Backs', resourceId: 'res-12' },
  { title: 'Past Regrets & Reflections', focus: 'Reflecting on what could have gone differently', grammarTopic: 'Should Have / Could Have', resourceId: 'res-10' },
  { title: 'Intonation for Questions', focus: 'Using rising and falling pitch to signal meaning', grammarTopic: 'Pitch Contours & Question Tags', resourceId: 'res-17' },
  { title: 'Fluency Under Pressure', focus: 'Explaining an unfamiliar topic clearly in 60 seconds', grammarTopic: 'Signposting & Cohesion', resourceId: 'res-14' },
  { title: 'Phase 2 Capstone Dialogue', focus: 'Complete a realistic multi-turn workplace and cafe roleplay', grammarTopic: 'Fluency Integration', resourceId: 'res-12' },
];

const MASTERY_SEEDS: DaySeed[] = [
  { title: 'Register & Tone Switching', focus: 'Shifting effortlessly from casual chat to executive email', grammarTopic: 'Formal vs. Conversational Register', resourceId: 'res-18' },
  { title: 'Idioms Used in Real Workplaces', focus: 'Using natural idioms sparingly without sounding forced', grammarTopic: 'High-Value Professional Idioms', resourceId: 'res-13' },
  { title: 'Cleft Sentences for Emphasis', focus: 'Putting spotlight on the exact point that matters', grammarTopic: 'What I Mean Is / It Was X That', resourceId: 'res-16' },
  { title: 'Nuanced Hedging & Diplomacy', focus: 'Delivering honest critique while keeping trust high', grammarTopic: 'Tentative Language & Modality', resourceId: 'res-18' },
  { title: 'Third & Mixed Conditionals', focus: 'Connecting past decisions to present outcomes cleanly', grammarTopic: 'If I Had..., I Would Now...', resourceId: 'res-10' },
  { title: 'Persuasive Argument Framing', focus: 'Leading with conclusions before supporting evidence', grammarTopic: 'Concession & Counter-Argument', resourceId: 'res-18' },
  { title: 'Mastery Week 10 Check-In', focus: 'Deliver a crisp pitch with strategic pauses', grammarTopic: 'Executive Conciseness', resourceId: 'res-15' },
  { title: 'Subtle Differences in Synonyms', focus: 'Choosing between glance, stare, peek, and observe', grammarTopic: 'Precision Vocabulary & Connotation', resourceId: 'res-5' },
  { title: 'Participle Clauses for Elegance', focus: 'Writing tight, sophisticated summaries and briefs', grammarTopic: 'Reduced Relative & Adverbial Clauses', resourceId: 'res-16' },
  { title: 'Inversion for Formal Impact', focus: 'Using Not only... and Rarely... in standout speeches', grammarTopic: 'Negative Adverbial Inversion', resourceId: 'res-16' },
  { title: 'Thought Groups & Pacing', focus: 'Chunking long ideas so listeners absorb every clause', grammarTopic: 'Breath Groups & Strategic Pausing', resourceId: 'res-17' },
  { title: 'Handling Tough Q&A Sessions', focus: 'Bridging calmly to clear answers under scrutiny', grammarTopic: 'Reframing & Direct Answers', resourceId: 'res-15' },
  { title: 'Natural Metaphors in Speech', focus: 'Explaining complex ideas with crisp everyday analogies', grammarTopic: 'Conceptual Metaphors', resourceId: 'res-18' },
  { title: 'High-Level Listening Nuance', focus: 'Detecting irony, hesitation, and implied meaning', grammarTopic: 'Tone & Subtext Recognition', resourceId: 'res-14' },
  { title: 'Writing Sharp Executive Notes', focus: 'Cutting fluff while preserving clarity and warmth', grammarTopic: 'Nominalization & Active Verbs', resourceId: 'res-18' },
  { title: 'Discourse Nuance & Flow', focus: 'Weaving paragraphs with nonetheless, thereby, and albeit', grammarTopic: 'Advanced Cohesion Devices', resourceId: 'res-16' },
  { title: 'Cultural Idioms & Humor', focus: 'Understanding understatement and conversational wit', grammarTopic: 'Pragmatics & Implied Meaning', resourceId: 'res-12' },
  { title: 'Word Stress Shifts', focus: 'Distinguishing noun-verb pairs like record and present', grammarTopic: 'Two-Syllable Heteronyms', resourceId: 'res-17' },
  { title: 'Storytelling for Presentations', focus: 'Opening with contrast, tension, and a concrete lesson', grammarTopic: 'Rhetorical Contrast & Rule of Three', resourceId: 'res-15' },
  { title: 'Advanced Phrasal Nouns', focus: 'Using breakthrough, setback, turnout, and outlook fluently', grammarTopic: 'Compound & Phrasal Nouns', resourceId: 'res-13' },
  { title: 'Mastery Mid-Phase Review', focus: 'Critique and elevate a sample professional email and talk', grammarTopic: 'Self-Editing Mastery', resourceId: 'res-18' },
  { title: 'Vowel Clarity Across Accents', focus: 'Refining tense vs. lax vowels for global intelligibility', grammarTopic: 'International English Vowel Space', resourceId: 'res-17' },
  { title: 'Diplomatic Feedback Scripts', focus: 'Balancing praise, clarity, and next steps naturally', grammarTopic: 'Constructive Framing Language', resourceId: 'res-18' },
  { title: 'Subjunctive & Formal Patterns', focus: 'Recognizing I recommend that she join and similar forms', grammarTopic: 'Mandative Subjunctive', resourceId: 'res-16' },
  { title: 'Contrastive Stress Mastery', focus: 'Changing sentence meaning by moving one focal beat', grammarTopic: 'Nuclear Stress Placement', resourceId: 'res-17' },
  { title: 'Debate & Synthesis Drill', focus: 'Summarizing opposing viewpoints fairly before concluding', grammarTopic: 'Balanced Synthesis Connectors', resourceId: 'res-15' },
  { title: 'Colloquial Fluency Balance', focus: 'Sounding approachable without sacrificing authority', grammarTopic: 'Register Calibration', resourceId: 'res-12' },
  { title: 'Editing for Natural Rhythm', focus: 'Replacing stiff translated phrasing with idiomatic flow', grammarTopic: 'Collocational Fluency', resourceId: 'res-18' },
  { title: 'Full Accent Shadowing Session', focus: 'Matching melody, linking, and tempo across a talk', grammarTopic: 'Prosody & Shadowing Integration', resourceId: 'res-17' },
  { title: 'Day 90 Graduation Showcase', focus: 'Deliver a polished talk, reflection essay, and Q&A', grammarTopic: '90-Day English Mastery', resourceId: 'res-18' },
];

function getTargetLevel(day: number): CEFRLevel {
  if (day <= 15) return 'A1';
  if (day <= 30) return 'A2';
  if (day <= 45) return 'B1';
  if (day <= 60) return 'B2';
  return 'C1';
}

export const CURRICULUM_DAYS: DayLesson[] = Array.from({ length: 90 }, (_, idx) => {
  const day = idx + 1;
  const week = Math.ceil(day / 7.5);
  const clampedWeek = Math.min(12, Math.max(1, Math.ceil((day * 12) / 90)));

  let phase: PhaseId = 'foundation';
  let seed: DaySeed;

  if (day <= 30) {
    phase = 'foundation';
    seed = FOUNDATION_SEEDS[day - 1];
  } else if (day <= 60) {
    phase = 'fluency';
    seed = FLUENCY_SEEDS[day - 31];
  } else {
    phase = 'mastery';
    seed = MASTERY_SEEDS[day - 61];
  }

  return {
    day,
    week: Math.min(12, Math.max(1, week > 12 ? clampedWeek : Math.ceil(day / 7.5))),
    phase,
    title: seed.title,
    focus: seed.focus,
    cefrTarget: getTargetLevel(day),
    grammarTopic: seed.grammarTopic,
    estimatedMinutes: day % 7 === 0 ? 25 : 18,
    xpReward: 50,
    resourceId: seed.resourceId,
  };
});

// Normalize weeks cleanly into 12 weeks (4 weeks per phase, 7-8 days per week)
CURRICULUM_DAYS.forEach((lesson) => {
  if (lesson.day <= 30) {
    lesson.week = Math.min(4, Math.ceil(lesson.day / 7.5));
  } else if (lesson.day <= 60) {
    lesson.week = 4 + Math.min(4, Math.ceil((lesson.day - 30) / 7.5));
  } else {
    lesson.week = 8 + Math.min(4, Math.ceil((lesson.day - 60) / 7.5));
  }
});

export const WEEK_THEMES: Record<number, { title: string; phase: PhaseId }> = {
  1: { title: 'Foundations & Sentence Order', phase: 'foundation' },
  2: { title: 'Time, Places & Past Stories', phase: 'foundation' },
  3: { title: 'Future, Modals & Connections', phase: 'foundation' },
  4: { title: 'Present Perfect & Clarity', phase: 'foundation' },
  5: { title: 'Natural Conversation & Verbs', phase: 'fluency' },
  6: { title: 'Connected Speech & Opinions', phase: 'fluency' },
  7: { title: 'Calls, Travel & Context', phase: 'fluency' },
  8: { title: 'Rhythm, Intonation & Dialogue', phase: 'fluency' },
  9: { title: 'Register, Idioms & Persuasion', phase: 'mastery' },
  10: { title: 'Precision & Thought Groups', phase: 'mastery' },
  11: { title: 'Subtext, Flow & Presentations', phase: 'mastery' },
  12: { title: 'Accent Polish & Showcase', phase: 'mastery' },
};

export function getDayLesson(day: number): DayLesson {
  const safeDay = Math.min(90, Math.max(1, Math.round(day)));
  return CURRICULUM_DAYS[safeDay - 1];
}

export function getResolvedDays(roadmap?: PersonalizedRoadmap | null): DayLesson[] {
  if (!roadmap?.days || roadmap.days.length === 0) return CURRICULUM_DAYS;
  const byDay = new Map<number, DayLesson>();
  for (const item of roadmap.days) {
    if (item && typeof item.day === 'number' && item.day >= 1 && item.day <= 90) {
      byDay.set(Math.round(item.day), item);
    }
  }
  return CURRICULUM_DAYS.map((base) => {
    const custom = byDay.get(base.day);
    if (!custom) return base;
    return {
      ...base,
      title: custom.title || base.title,
      focus: custom.focus || base.focus,
      grammarTopic: custom.grammarTopic || base.grammarTopic,
      resourceId: custom.resourceId || base.resourceId,
      estimatedMinutes:
        typeof custom.estimatedMinutes === 'number' && custom.estimatedMinutes >= 5 && custom.estimatedMinutes <= 60
          ? custom.estimatedMinutes
          : base.estimatedMinutes,
      cefrTarget: custom.cefrTarget || base.cefrTarget,
      phase: base.phase,
      week: base.week,
      xpReward: base.xpReward,
    };
  });
}

export function getResolvedWeekThemes(
  roadmap?: PersonalizedRoadmap | null
): Record<number, RoadmapWeekTheme> {
  if (!roadmap?.weekThemes) return WEEK_THEMES;
  const merged: Record<number, RoadmapWeekTheme> = { ...WEEK_THEMES };
  for (let w = 1; w <= 12; w += 1) {
    const custom = roadmap.weekThemes[w];
    if (custom?.title) {
      merged[w] = {
        title: custom.title,
        phase: WEEK_THEMES[w].phase,
      };
    }
  }
  return merged;
}

export function getResolvedDayLesson(
  day: number,
  roadmap?: PersonalizedRoadmap | null
): DayLesson {
  const safeDay = Math.min(90, Math.max(1, Math.round(day)));
  const resolved = getResolvedDays(roadmap);
  return resolved[safeDay - 1] ?? getDayLesson(safeDay);
}
