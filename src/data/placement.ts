import type { CEFRLevel, PlacementQuestion } from '../types/learning';

export const PLACEMENT_QUESTIONS: PlacementQuestion[] = [
  {
    id: 'q1',
    category: 'Grammar',
    level: 'A1',
    weight: 1,
    prompt: 'My sister usually ____ coffee before work.',
    options: ['drink', 'drinks', 'drinking', 'is drink'],
    correctIndex: 1,
  },
  {
    id: 'q2',
    category: 'Vocabulary',
    level: 'A1',
    weight: 1,
    prompt: 'Choose the best word: "Excuse me, could you ____ the window? It is cold in here."',
    options: ['close', 'borrow', 'build', 'drive'],
    correctIndex: 0,
  },
  {
    id: 'q3',
    category: 'Grammar',
    level: 'A2',
    weight: 1.5,
    prompt: 'We ____ to Alexandria last summer and stayed near the beach.',
    options: ['go', 'have gone', 'went', 'going'],
    correctIndex: 2,
  },
  {
    id: 'q4',
    category: 'Reading',
    level: 'A2',
    weight: 1.5,
    passage:
      'Hi Sam, the morning train was delayed by twenty minutes, so I took the bus instead. I will meet you at the library entrance at 10:15.',
    prompt: 'Why did the writer take the bus?',
    options: [
      'The bus ticket was cheaper.',
      'The morning train was running late.',
      'The library entrance was closed.',
      'They wanted to meet earlier than 10:15.',
    ],
    correctIndex: 1,
  },
  {
    id: 'q5',
    category: 'Grammar',
    level: 'B1',
    weight: 2,
    prompt: 'I have lived in this neighborhood ____ 2021, so I know most of the shop owners.',
    options: ['during', 'for', 'since', 'from'],
    correctIndex: 2,
  },
  {
    id: 'q6',
    category: 'Vocabulary',
    level: 'B1',
    weight: 2,
    prompt: 'Which phrasal verb means "to postpone until a later time"?',
    options: ['put off', 'look after', 'run into', 'turn up'],
    correctIndex: 0,
  },
  {
    id: 'q7',
    category: 'Grammar',
    level: 'B2',
    weight: 2.5,
    prompt: 'If we ____ the client earlier, we would not be rushing the revision tonight.',
    options: ['would call', 'had called', 'called', 'have called'],
    correctIndex: 1,
  },
  {
    id: 'q8',
    category: 'Reading',
    level: 'B2',
    weight: 2.5,
    passage:
      'Although remote collaboration expands the talent pool, teams often underestimate how quickly minor misunderstandings accumulate without brief, scheduled check-ins.',
    prompt: 'What is the writer’s main point?',
    options: [
      'Remote teams cannot hire experienced people.',
      'Long daily meetings solve every team problem.',
      'Small misunderstandings grow unless teams check in briefly.',
      'In-person work completely removes communication errors.',
    ],
    correctIndex: 2,
  },
  {
    id: 'q9',
    category: 'Vocabulary',
    level: 'C1',
    weight: 3,
    prompt: 'Select the most natural fit: "Her presentation was remarkably ____; every complex trade-off felt effortless to follow."',
    options: ['lucid', 'fragile', 'reluctant', 'abrupt'],
    correctIndex: 0,
  },
  {
    id: 'q10',
    category: 'Grammar',
    level: 'C1',
    weight: 3,
    prompt: 'Not only ____ the deadline, but she also reduced the overall project cost.',
    options: ['she met', 'did she meet', 'she did meet', 'met she'],
    correctIndex: 1,
  },
];

export const PLACEMENT_WRITING_PROMPT =
  'In 2 to 4 sentences, describe one goal you want to achieve with your English over the next 90 days and why it matters to you.';

export function calculateMcqLevel(answers: Record<string, number>): {
  correctCount: number;
  weightedScore: number;
  maxWeightedScore: number;
  level: CEFRLevel;
} {
  let correctCount = 0;
  let weightedScore = 0;
  let maxWeightedScore = 0;

  for (const q of PLACEMENT_QUESTIONS) {
    maxWeightedScore += q.weight;
    if (answers[q.id] === q.correctIndex) {
      correctCount += 1;
      weightedScore += q.weight;
    }
  }

  const ratio = maxWeightedScore > 0 ? weightedScore / maxWeightedScore : 0;
  let level: CEFRLevel = 'A1';
  if (ratio >= 0.85) level = 'C1';
  else if (ratio >= 0.68) level = 'B2';
  else if (ratio >= 0.48) level = 'B1';
  else if (ratio >= 0.28) level = 'A2';

  return {
    correctCount,
    weightedScore,
    maxWeightedScore,
    level,
  };
}

export function blendCefrLevels(mcqLevel: CEFRLevel, aiLevel?: CEFRLevel | null): CEFRLevel {
  if (!aiLevel) return mcqLevel;
  const order: CEFRLevel[] = ['A1', 'A2', 'B1', 'B2', 'C1'];
  const i1 = order.indexOf(mcqLevel);
  const i2 = order.indexOf(aiLevel);
  const avg = Math.round((i1 + i2) / 2);
  return order[Math.min(4, Math.max(0, avg))];
}

export function calculateCategoryBreakdown(answers: Record<string, number>) {
  const categories: Array<'Grammar' | 'Vocabulary' | 'Reading'> = [
    'Grammar',
    'Vocabulary',
    'Reading',
  ];
  return categories.map((category) => {
    const items = PLACEMENT_QUESTIONS.filter((q) => q.category === category);
    const correct = items.filter((q) => answers[q.id] === q.correctIndex).length;
    const total = items.length;
    const percent = total > 0 ? Math.round((correct / total) * 100) : 0;
    return { category, correct, total, percent };
  });
}
