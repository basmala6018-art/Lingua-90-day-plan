import type {
  AccentDrillData,
  CEFRLevel,
  DailyDrillsBundle,
  ListeningDrillData,
  PhaseId,
  ReadingDrillData,
  SpeakingDrillData,
  WritingDrillData,
} from '../types/learning';
import { getDayLesson } from './curriculum';

const READING_BANK: Record<PhaseId, ReadingDrillData[]> = {
  foundation: [
    {
      title: 'A Quiet Morning Routine',
      cefr: 'A2',
      passage:
        'Every weekday at seven o’clock, Nadia opens the window in her kitchen and makes a cup of tea. She spends fifteen minutes reading short articles in English before her bus arrives. At first, she looked up every unfamiliar word, which felt slow and frustrating. Now she tries to guess the meaning from the sentence around it. After one month, she noticed that her reading speed improved and she felt much more relaxed when speaking with her coworkers.',
      vocabulary: [
        {
          word: 'unfamiliar',
          phonetic: '/ˌʌn.fəˈmɪl.jər/',
          partOfSpeech: 'adjective',
          definition: 'Not known to you yet; new or strange.',
          example: 'She underlined three unfamiliar words in the paragraph.',
        },
        {
          word: 'frustrating',
          phonetic: '/ˈfrʌs.treɪ.tɪŋ/',
          partOfSpeech: 'adjective',
          definition: 'Making you feel annoyed because something is hard to finish.',
          example: 'Learning a new tense can feel frustrating at first.',
        },
        {
          word: 'improved',
          phonetic: '/ɪmˈpruːvd/',
          partOfSpeech: 'verb',
          definition: 'Became better over time through practice.',
          example: 'His pronunciation improved after ten days of shadowing.',
        },
        {
          word: 'coworkers',
          phonetic: '/ˈkoʊˌwɜːr.kərz/',
          partOfSpeech: 'noun',
          definition: 'People you work with at the same company or team.',
          example: 'She practiced introducing the update with her coworkers.',
        },
      ],
      questions: [
        {
          id: 'r1',
          question: 'What did Nadia change about her reading habit?',
          options: [
            'She stopped drinking tea in the morning.',
            'She began guessing word meanings from context.',
            'She switched from articles to long novels.',
          ],
          correctIndex: 1,
          explanation: 'The passage explains that instead of looking up every word, she now guesses from the surrounding sentence.',
        },
        {
          id: 'r2',
          question: 'How long did it take for Nadia to notice progress?',
          options: ['One week', 'One month', 'One year'],
          correctIndex: 1,
          explanation: 'She noticed faster reading and greater confidence after one month.',
        },
      ],
    },
    {
      title: 'Ordering Lunch With a Colleague',
      cefr: 'A2',
      passage:
        'During their lunch break, Karim and his teammate Sofia walked to a small bakery near the office. The menu changed every Tuesday, so Karim asked the cashier what she recommended. She suggested the roasted vegetable sandwich with fresh herbs and a bowl of lentil soup. Karim ordered the meal for himself, while Sofia chose a spinach pastry and sparkling water. They sat outside under the trees to enjoy the mild weather.',
      vocabulary: [
        {
          word: 'recommended',
          phonetic: '/ˌrek.əˈmen.dɪd/',
          partOfSpeech: 'verb',
          definition: 'Suggested something because it is good or helpful.',
          example: 'The waiter recommended the grilled fish.',
        },
        {
          word: 'ingredients',
          phonetic: '/ɪnˈɡriː.di.ənts/',
          partOfSpeech: 'noun',
          definition: 'The individual foods used to make a dish.',
          example: 'Fresh herbs are simple ingredients that add flavor.',
        },
        {
          word: 'sparkling',
          phonetic: '/ˈspɑːr.klɪŋ/',
          partOfSpeech: 'adjective',
          definition: 'Containing small bubbles of gas (for drinks like water).',
          example: 'Would you prefer still or sparkling water?',
        },
        {
          word: 'mild',
          phonetic: '/maɪld/',
          partOfSpeech: 'adjective',
          definition: 'Pleasant and gentle; not too hot or too cold.',
          example: 'October has mild afternoons in this city.',
        },
      ],
      questions: [
        {
          id: 'r1',
          question: 'Why did Karim ask the cashier for a recommendation?',
          options: [
            'He forgot his glasses.',
            'The menu changed every week.',
            'The bakery was closing soon.',
          ],
          correctIndex: 1,
          explanation: 'The text states the menu changed every Tuesday, so he asked what was good.',
        },
        {
          id: 'r2',
          question: 'Where did Karim and Sofia eat?',
          options: ['At their desks', 'Inside the bakery', 'Outside under the trees'],
          correctIndex: 2,
          explanation: 'They sat outside under the trees to enjoy the mild weather.',
        },
      ],
    },
  ],
  fluency: [
    {
      title: 'Why Brief Pauses Make You Sound More Fluent',
      cefr: 'B1',
      passage:
        'Many learners assume that fluent speakers talk quickly without ever stopping. In reality, confident communicators rely on brief pauses to organize their thoughts and give listeners time to process key ideas. Replacing filler sounds with one calm breath often makes an answer feel deliberate and trustworthy. When you run into a tricky topic during a call, try saying, "That is a fair question—let me think about the clearest way to frame it." That single sentence buys thinking time while keeping the conversation flowing naturally.',
      vocabulary: [
        {
          word: 'assume',
          phonetic: '/əˈsuːm/',
          partOfSpeech: 'verb',
          definition: 'Accept something as true before checking carefully.',
          example: 'Learners often assume speed equals fluency.',
        },
        {
          word: 'deliberate',
          phonetic: '/dɪˈlɪb.ər.ət/',
          partOfSpeech: 'adjective',
          definition: 'Done carefully and intentionally rather than rushed.',
          example: 'A deliberate pause draws attention to your next point.',
        },
        {
          word: 'run into',
          phonetic: '/rʌn ˈɪn.tuː/',
          partOfSpeech: 'phrasal verb',
          definition: 'Meet an obstacle or person unexpectedly.',
          example: 'We ran into a minor delay during the afternoon launch.',
        },
        {
          word: 'frame',
          phonetic: '/freɪm/',
          partOfSpeech: 'verb',
          definition: 'Express or structure an idea in a particular way.',
          example: 'How you frame a request shapes the response.',
        },
      ],
      questions: [
        {
          id: 'r1',
          question: 'According to the passage, what is the main benefit of a short pause?',
          options: [
            'It shows you do not know the vocabulary.',
            'It organizes your thoughts and helps listeners follow.',
            'It makes conversations end sooner.',
          ],
          correctIndex: 1,
          explanation: 'Brief pauses organize the speaker’s ideas and give listeners room to absorb key points.',
        },
        {
          id: 'r2',
          question: 'What phrase helps buy thinking time naturally?',
          options: [
            '"Speak slower please."',
            '"I forgot the word in English."',
            '"That is a fair question—let me think about the clearest way to frame it."',
          ],
          correctIndex: 2,
          explanation: 'The passage highlights this diplomatic opener as a calm way to buy thinking time.',
        },
      ],
    },
    {
      title: 'Small Talk Beyond the Weather',
      cefr: 'B2',
      passage:
        'Striking up a conversation with a colleague from another country rarely requires witty jokes. Usually, curiosity paired with an open follow-up question works far better. Instead of asking "Did you have a good weekend?"—which invites a one-word "yes"—try asking "What was the highlight of your week?" Once they answer, echo one detail back before sharing something brief about yourself. This simple give-and-take rhythm turns polite silence into genuine rapport.',
      vocabulary: [
        {
          word: 'striking up',
          phonetic: '/ˈstraɪ.kɪŋ ʌp/',
          partOfSpeech: 'phrasal verb',
          definition: 'Starting a conversation or friendship casually.',
          example: 'He is great at striking up conversations at conferences.',
        },
        {
          word: 'highlight',
          phonetic: '/ˈhaɪ.laɪt/',
          partOfSpeech: 'noun',
          definition: 'The best or most memorable part of an experience.',
          example: 'The coastal train ride was the highlight of the trip.',
        },
        {
          word: 'echo',
          phonetic: '/ˈek.oʊ/',
          partOfSpeech: 'verb',
          definition: 'Repeat or reflect a detail someone just mentioned.',
          example: 'Echoing a keyword shows you were actively listening.',
        },
        {
          word: 'rapport',
          phonetic: '/ræˈpɔːr/',
          partOfSpeech: 'noun',
          definition: 'A warm, trusting connection between people.',
          example: 'Brief check-ins build strong rapport across remote teams.',
        },
      ],
      questions: [
        {
          id: 'r1',
          question: 'Why does the writer suggest avoiding "Did you have a good weekend?"',
          options: [
            'It is considered impolite in business settings.',
            'It often produces only a one-word reply.',
            'It is grammatically incorrect.',
          ],
          correctIndex: 1,
          explanation: 'Yes/no questions tend to close conversations quickly instead of inviting stories.',
        },
        {
          id: 'r2',
          question: 'What should you do right after the other person answers?',
          options: [
            'Change the topic immediately.',
            'Echo one detail they mentioned and share a brief reply.',
            'Ask three rapid-fire follow-up questions.',
          ],
          correctIndex: 1,
          explanation: 'Echoing one detail builds genuine give-and-take rhythm.',
        },
      ],
    },
  ],
  mastery: [
    {
      title: 'Precision Over Complexity in Executive Writing',
      cefr: 'C1',
      passage:
        'Professionals advancing from intermediate to C1 English often equate authority with dense vocabulary and elaborate clauses. Yet senior readers rarely reward ornament; they reward clarity under time pressure. Leading with the bottom-line recommendation, cutting redundant qualifiers, and reserving nuanced hedging strictly for genuine uncertainty achieves a sharper impression than a dozen Latinate synonyms. True mastery lies in knowing when to be plainspoken—and when subtle framing earns alignment.',
      vocabulary: [
        {
          word: 'equate',
          phonetic: '/ɪˈkweɪt/',
          partOfSpeech: 'verb',
          definition: 'Consider one thing to be the same as or equal to another.',
          example: 'Many writers equate length with depth, though they differ.',
        },
        {
          word: 'redundant',
          phonetic: '/rɪˈdʌn.dənt/',
          partOfSpeech: 'adjective',
          definition: 'No longer needed because the meaning is already clear.',
          example: 'Cut redundant phrases like "advance planning" or "final outcome."',
        },
        {
          word: 'hedging',
          phonetic: '/ˈhedʒ.ɪŋ/',
          partOfSpeech: 'noun',
          definition: 'Using cautious language to soften a claim or express uncertainty.',
          example: 'Thoughtful hedging signals intellectual honesty in forecasts.',
        },
        {
          word: 'alignment',
          phonetic: '/əˈlaɪn.mənt/',
          partOfSpeech: 'noun',
          definition: 'Shared agreement and coordinated direction among stakeholders.',
          example: 'A concise memo accelerates alignment before a launch.',
        },
      ],
      questions: [
        {
          id: 'r1',
          question: 'What do senior readers value most, according to the excerpt?',
          options: [
            'Long sentences with rare vocabulary.',
            'Clarity delivered quickly under time pressure.',
            'Avoiding every form of uncertainty.',
          ],
          correctIndex: 1,
          explanation: 'The writer contrasts ornament with clarity under time pressure.',
        },
        {
          id: 'r2',
          question: 'When should cautious hedging be used?',
          options: [
            'In every single sentence.',
            'Never in business English.',
            'Strictly when genuine uncertainty exists.',
          ],
          correctIndex: 2,
          explanation: 'Reserving hedging for real uncertainty keeps writing trustworthy and crisp.',
        },
      ],
    },
  ],
};

const LISTENING_BANK: Record<PhaseId, ListeningDrillData[]> = {
  foundation: [
    {
      title: 'Changing a Dentist Appointment',
      speakerContext: 'Two-line phone update spoken at clear everyday speed',
      audioScript:
        'Good morning, this is Omar calling about my appointment scheduled for Thursday at three o’clock. Something urgent came up at work, so I need to move it to next Tuesday morning if possible. Any time after nine thirty works well for me. Thank you, and please call me back on this number.',
      playbackRateHint: 'Listen once at normal speed (1.0x), then once at 0.85x if needed.',
      questions: [
        {
          id: 'l1',
          question: 'When was Omar’s original appointment?',
          options: ['Tuesday at 9:30 AM', 'Thursday at 3:00 PM', 'Friday at 3:00 PM'],
          correctIndex: 1,
          explanation: 'He says his appointment was scheduled for Thursday at three o’clock.',
        },
        {
          id: 'l2',
          question: 'Which time works for his new appointment?',
          options: ['Monday evening', 'Tuesday after 9:30 AM', 'Thursday morning'],
          correctIndex: 1,
          explanation: 'He asks for next Tuesday morning, any time after 9:30.',
        },
      ],
    },
  ],
  fluency: [
    {
      title: 'Weekend Plans Over Voice Note',
      speakerContext: 'Casual friend voice message with natural connectors',
      audioScript:
        'Hey, just wanted to give you a quick heads-up about Saturday. The forecast looks a bit rainy in the morning, so instead of hiking early, I figured we could grab breakfast downtown around ten and check out the photography exhibition. If it clears up by the afternoon, we can still walk through the park. Let me know what you think!',
      playbackRateHint: 'Try answering both questions before toggling the transcript.',
      questions: [
        {
          id: 'l1',
          question: 'Why did the speaker cancel the early hike?',
          options: ['The trail is closed for repairs.', 'The weather forecast predicts morning rain.', 'They have to work Saturday morning.'],
          correctIndex: 1,
          explanation: 'They mention the forecast looks rainy in the morning.',
        },
        {
          id: 'l2',
          question: 'What is the backup plan for the afternoon?',
          options: ['Stay at the cafe all day', 'Walk through the park if the weather clears', 'Go home early'],
          correctIndex: 1,
          explanation: 'If it clears up by the afternoon, they plan to walk through the park.',
        },
      ],
    },
  ],
  mastery: [
    {
      title: 'Product Launch Debrief Snippet',
      speakerContext: 'Concise stakeholder summary from a leadership call',
      audioScript:
        'Overall, adoption exceeded our baseline forecast by fourteen percent in the first two weeks. However, what stood out was a noticeable drop-off during onboarding for first-time mobile users. Rather than pushing new features next sprint, I propose we streamline those first three screens and validate the impact with usability sessions before expanding outreach.',
      playbackRateHint: 'Focus on the contrast word ("However") and the final recommendation.',
      questions: [
        {
          id: 'l1',
          question: 'What unexpected friction appeared in the first two weeks?',
          options: [
            'Lower overall adoption than expected.',
            'A drop-off during onboarding for first-time mobile users.',
            'Server downtime during outreach.',
          ],
          correctIndex: 1,
          explanation: 'First-time mobile users dropped off during onboarding despite strong adoption.',
        },
        {
          id: 'l2',
          question: 'What does the speaker recommend prioritizing next sprint?',
          options: [
            'Shipping three new features quickly.',
            'Streamlining onboarding and running usability tests.',
            'Halting all mobile access.',
          ],
          correctIndex: 1,
          explanation: 'They recommend simplifying the first three screens and validating with usability sessions.',
        },
      ],
    },
  ],
};

const ACCENT_BANK: Record<PhaseId, AccentDrillData[]> = {
  foundation: [
    {
      focusTitle: 'Short /ɪ/ vs. Long /iː/ Clarity',
      intonationGuide:
        'Keep content words (nouns, main verbs, adjectives) louder and slightly longer. Let small function words like "to", "a", and "the" relax quickly.',
      minimalPairs: [
        {
          id: 'mp1',
          soundA: '/ɪ/',
          soundB: '/iː/',
          wordA: 'ship',
          ipaA: '/ʃɪp/',
          wordB: 'sheep',
          ipaB: '/ʃiːp/',
          tip: 'For /ɪ/, relax your lips and jaw slightly. For /iː/, spread the corners gently and hold slightly longer.',
          sampleSentence: 'The ship carried fifty sheep across the bay.',
        },
        {
          id: 'mp2',
          soundA: '/ɪ/',
          soundB: '/iː/',
          wordA: 'live',
          ipaA: '/lɪv/',
          wordB: 'leave',
          ipaB: '/liːv/',
          tip: 'Do not rush /iː/; a crisp length contrast helps global listeners instantly distinguish meaning.',
          sampleSentence: 'I live ten minutes from the station, so I leave early.',
        },
      ],
      stressPatterns: [
        {
          word: 'understand',
          syllables: ['un', 'der', 'STAND'],
          stressedIndex: 2,
          ipa: '/ˌʌn.dərˈstænd/',
          note: 'Rise clearly on the final syllable for clarity.',
        },
        {
          word: 'schedule',
          syllables: ['SCHED', 'ule'],
          stressedIndex: 0,
          ipa: '/ˈskedʒ.uːl/',
          note: 'Put strong energy on the first syllable and keep "-ule" light.',
        },
      ],
      phonemeBreakdown: [
        {
          symbol: '/θ/',
          name: 'Voiceless TH',
          mouthGuide: 'Rest the tip of your tongue lightly between your front teeth and blow soft air without vibrating your throat.',
          examples: ['think', 'three', 'thank you'],
        },
        {
          symbol: '/ð/',
          name: 'Voiced TH',
          mouthGuide: 'Same light tongue position as /θ/, but add gentle voice vibration from your throat.',
          examples: ['this', 'brother', 'weather'],
        },
      ],
    },
  ],
  fluency: [
    {
      focusTitle: '/v/ vs. /w/ and Schwa Reduction',
      intonationGuide:
        'Use gentle rising pitch at the end of yes/no questions ("Ready to start↗?") and clear falling pitch on Wh- questions ("Where should we meet↘?").',
      minimalPairs: [
        {
          id: 'mp3',
          soundA: '/v/',
          soundB: '/w/',
          wordA: 'vest',
          ipaA: '/vest/',
          wordB: 'west',
          ipaB: '/west/',
          tip: 'For /v/, lightly touch your top teeth to your bottom lip. For /w/, round both lips with no tooth contact.',
          sampleSentence: 'He wore a wool vest walking west.',
        },
        {
          id: 'mp4',
          soundA: '/æ/',
          soundB: '/e/',
          wordA: 'pan',
          ipaA: '/pæn/',
          wordB: 'pen',
          ipaB: '/pen/',
          tip: 'Drop your jaw wider for /æ/ ("cat", "plan") so it stays distinct from /e/ ("pen", "send").',
          sampleSentence: 'Please put the blue pen next to the frying pan.',
        },
      ],
      stressPatterns: [
        {
          word: 'opportunity',
          syllables: ['op', 'por', 'TU', 'ni', 'ty'],
          stressedIndex: 2,
          ipa: '/ˌɑː.pərˈtuː.nə.ti/',
          note: 'Reduce the unstressed vowels before and after "TU" into relaxed schwas.',
        },
        {
          word: 'comfortable',
          syllables: ['COMF', 'ter', 'ble'],
          stressedIndex: 0,
          ipa: '/ˈkʌmf.tər.bəl/',
          note: 'In natural speech this blends smoothly into three crisp beats, not four.',
        },
      ],
      phonemeBreakdown: [
        {
          symbol: '/ə/',
          name: 'Schwa (Relaxed Neutral)',
          mouthGuide: 'Keep jaw, tongue, and lips completely neutral—a quick soft "uh" sound in unstressed syllables.',
          examples: ['about', 'support', 'banana'],
        },
        {
          symbol: '/r/',
          name: 'Smooth English R',
          mouthGuide: 'Curl or bunch your tongue slightly back without touching the roof of your mouth.',
          examples: ['right', 'project', 'around'],
        },
      ],
    },
  ],
  mastery: [
    {
      focusTitle: 'Heteronym Stress & Contrastive Melody',
      intonationGuide:
        'Move the loudest pitch peak onto whichever word carries the contrast: "WE asked for a draft" (not them) vs. "We asked for a DRAFT" (not final copy).',
      minimalPairs: [
        {
          id: 'mp5',
          soundA: 'Noun',
          soundB: 'Verb',
          wordA: 'REcord',
          ipaA: '/ˈrek.ərd/',
          wordB: 'reCORD',
          ipaB: '/rɪˈkɔːrd/',
          tip: 'Two-syllable nouns tend to stress the first syllable; matching verbs push stress onto the second.',
          sampleSentence: 'Let us reCORD this call for the official REcord.',
        },
        {
          id: 'mp6',
          soundA: 'Noun',
          soundB: 'Verb',
          wordA: 'PREsent',
          ipaA: '/ˈprez.ənt/',
          wordB: 'preSENT',
          ipaB: '/prɪˈzent/',
          tip: 'Shortening the unstressed vowel immediately signals whether you mean a gift or an action.',
          sampleSentence: 'We will preSENT the quarterly update as a brief PREsent to the team.',
        },
      ],
      stressPatterns: [
        {
          word: 'executive',
          syllables: ['e', 'XEC', 'u', 'tive'],
          stressedIndex: 1,
          ipa: '/ɪɡˈzek.jə.tɪv/',
          note: 'Clear crisp /gz/ link into the second syllable.',
        },
        {
          word: 'clarification',
          syllables: ['clar', 'i', 'fi', 'CA', 'tion'],
          stressedIndex: 3,
          ipa: '/ˌklær.ə.fəˈkeɪ.ʃən/',
          note: 'Words ending in -tion place primary stress on the syllable right before it.',
        },
      ],
      phonemeBreakdown: [
        {
          symbol: '/ʒ/',
          name: 'Soft Measure Sound',
          mouthGuide: 'Like "sh" but gently voiced—air slides smoothly over the blade of your tongue.',
          examples: ['decision', 'vision', 'usually'],
        },
        {
          symbol: '/ŋ/',
          name: 'Velar NG',
          mouthGuide: 'Lift the back of your tongue to the soft palate and let sound resonate gently through the nose without adding a hard "g".',
          examples: ['timing', 'meeting', 'working'],
        },
      ],
    },
  ],
};

function buildWritingDrill(day: number, level: CEFRLevel, title: string, grammarTopic: string, phase: PhaseId): WritingDrillData {
  if (phase === 'foundation') {
    return {
      prompt: `Day ${day} (${title}): Write 4–5 clear sentences about your daily routine or a recent experience using today's focus (${grammarTopic}).`,
      targetTone: 'Friendly, clear everyday English',
      suggestedLength: '45–80 words',
      focusChecklist: [
        `Use ${grammarTopic} at least twice correctly.`,
        'Check capital letters and end punctuation.',
        'Include one time word (usually, yesterday, tomorrow, or after).',
      ],
      starterSentence: 'Usually, I start my day by...',
    };
  }
  if (phase === 'fluency') {
    return {
      prompt: `Day ${day} (${title}): Reply to a teammate or friend in 5–7 sentences explaining a plan, opinion, or recent update. Try weaving in ${grammarTopic}.`,
      targetTone: 'Warm, confident, conversational',
      suggestedLength: '70–120 words',
      focusChecklist: [
        `Apply ${grammarTopic} naturally without forcing it.`,
        'Add at least one connector (however, actually, so, or meanwhile).',
        'End with a friendly question or clear next step.',
      ],
      starterSentence: 'Thanks for checking in! To be honest, I think the best way forward is...',
    };
  }
  return {
    prompt: `Day ${day} (${title}): Write a sharp, well-structured short note (6–8 sentences) persuasive enough for a stakeholder or mentor, applying ${grammarTopic}.`,
    targetTone: 'Concise, diplomatic, executive clarity',
    suggestedLength: '90–150 words',
    focusChecklist: [
      'Lead with your main takeaway in the very first sentence.',
      `Demonstrate natural control of ${grammarTopic}.`,
      'Replace at least one weak filler phrase with a precise verb.',
    ],
    starterSentence: 'My recommendation is straightforward: before we commit to the next stage...',
  };
}

function buildSpeakingDrill(day: number, title: string, grammarTopic: string, phase: PhaseId): SpeakingDrillData {
  if (phase === 'foundation') {
    return {
      scenarioTitle: `Cafe & Everyday Check-In (Day ${day})`,
      roleplayPrompt: `A friend asks what you did yesterday and what you are planning for this weekend. Answer in 3–4 relaxed sentences using ${grammarTopic}.`,
      partnerLine: '"Hey! Good to see you. How has your week been going, and do you have any plans for the weekend?"',
      fluencyTips: [
        'Keep your sentences short and crisp—clarity beats speed.',
        'Say it out loud once before recording to loosen your rhythm.',
        'Stress the action words ("visited", "planning", "meet").',
      ],
      modelAnswer:
        'My week has been busy but good! Yesterday I finished an important task early, so I met a friend for coffee. This weekend I am planning to relax, read a bit, and maybe visit my family.',
      targetPhrases: ['pretty good', 'I am planning to', 'caught up with'],
    };
  }
  if (phase === 'fluency') {
    return {
      scenarioTitle: `Team Sync & Opinion Sharing (Day ${day})`,
      roleplayPrompt: `A colleague proposes moving an important deadline forward by two days. Respond warmly, explain one real concern, and suggest a realistic compromise using ${grammarTopic}.`,
      partnerLine: '"Would it be possible to wrap up the presentation by Wednesday instead of Friday so leadership can preview it early?"',
      fluencyTips: [
        'Open by acknowledging their goal before introducing your constraint.',
        'Take one clean breath before your counter-suggestion.',
        'Use linking phrases like "that said" or "what we could do instead."',
      ],
      modelAnswer:
        'I totally understand why leadership wants an early look. That said, rushing the final charts might leave out key context. What we could do instead is share a clean outline on Wednesday and deliver the polished version Thursday afternoon.',
      targetPhrases: ['I totally understand', 'that said', 'what we could do instead'],
    };
  }
  return {
    scenarioTitle: `Executive Pitch & Q&A (Day ${day})`,
    roleplayPrompt: `You have 45 seconds to convince a skeptical director to pilot a new workflow before a full rollout. Practice ${grammarTopic} and finish with a concrete next step.`,
    partnerLine: '"Why should we allocate time to test this right now when the team is already stretched thin?"',
    fluencyTips: [
      'Pause for half a second right after stating your key metric or benefit.',
      'Lower your pitch slightly at the end of conclusions to project calm authority.',
      'Avoid apologizing for taking time—focus cleanly on the trade-off.',
    ],
    modelAnswer:
      'That is a fair concern, and protecting team bandwidth is exactly why I recommend a narrow two-week pilot rather than a full switch. What makes this low-risk is that we test with just three volunteers and cut the check-in meeting in half. If it does not save measurable time by Friday next week, we stop immediately.',
    targetPhrases: ['low-risk', 'what makes this compelling', 'measurable impact'],
  };
}

export function getDailyDrills(day: number, level: CEFRLevel): DailyDrillsBundle {
  const lesson = getDayLesson(day);
  const readingOptions = READING_BANK[lesson.phase];
  const readingBase = readingOptions[day % readingOptions.length];
  const listeningOptions = LISTENING_BANK[lesson.phase];
  const listening = listeningOptions[day % listeningOptions.length];
  const accentOptions = ACCENT_BANK[lesson.phase];
  const accent = accentOptions[day % accentOptions.length];

  return {
    day: lesson.day,
    reading: { ...readingBase, cefr: level },
    writing: buildWritingDrill(lesson.day, level, lesson.title, lesson.grammarTopic, lesson.phase),
    speaking: buildSpeakingDrill(lesson.day, lesson.title, lesson.grammarTopic, lesson.phase),
    listening,
    accent,
  };
}
