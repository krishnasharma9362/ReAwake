/**
 * Lines for the wake-up check. Every line has 10 to 15 words, so typing it
 * takes real effort and the mind must be awake to finish it.
 */
export interface Quote {
  id: string;
  text: string;
}

export const QUOTES: Quote[] = [
  { id: "q1", text: "Wake up and win the morning before your worries wake up too." },
  { id: "q2", text: "Small steps every single day will take you farther than sudden big leaps." },
  { id: "q3", text: "Discipline beats motivation on the days when you do not feel like moving." },
  { id: "q4", text: "Today is a brand new start and yesterday no longer gets a vote." },
  { id: "q5", text: "Do it now, not later, because later is where good plans quietly die." },
  { id: "q6", text: "Strong mornings build strong days, and strong days build a strong life." },
  { id: "q7", text: "One habit at a time, done well, beats ten habits done in a hurry." },
  { id: "q8", text: "Show up for yourself first, because nobody else can do that for you." },
  { id: "q9", text: "Rest is part of the work, so sleep well and wake with a clear head." },
  { id: "q10", text: "Your future self is watching this moment, so make it a good one." },
  { id: "q11", text: "Start before you feel ready, because ready almost never comes on time." },
  { id: "q12", text: "Focus on the next small step and let the faraway goal stay far." },
  { id: "q13", text: "Move your body, clear your mind, then sit down and do the work." },
  { id: "q14", text: "Hard work feels heavy now, but it feels good when you look back." },
  { id: "q15", text: "Be the person you want to be, starting with this very first hour." },
  { id: "q16", text: "Every day counts, even the slow ones, so do not throw one away." },
  { id: "q17", text: "Wake up early, think big, and then take one small step toward it." },
  { id: "q18", text: "Progress is better than perfect, so finish the work and then move on." },
  { id: "q19", text: "You can do hard things, and this quiet morning is the first proof." },
  { id: "q20", text: "Get up, get going, get better, and let the small wins stack up." },
  { id: "q21", text: "Win the first hour of the day and the rest will follow along." },
  { id: "q22", text: "Good plans beat good luck, so write the plan and start the first task." },
  { id: "q23", text: "Keep going even when it is slow, because slow is still not stopped." },
  { id: "q24", text: "A calm mind does good work, so breathe once before you begin." },
  { id: "q25", text: "Read one page, run one mile, and call that a very good day." },
  { id: "q26", text: "Your alarm is a promise you made to yourself last night, so keep it." },
  { id: "q27", text: "Choose growth over comfort, because comfort is a very expensive teacher." },
  { id: "q28", text: "Focus now and rest later, because the work will not wait for you." },
  { id: "q29", text: "Little wins add up fast when you give them a little room to grow." },
  { id: "q30", text: "Dream big, start small, and let the small start turn into a habit." },
  { id: "q31", text: "The best time is now, and now is the only time you have." },
  { id: "q32", text: "Be proud of the small steps, because they are the ones that carry you." },
  { id: "q33", text: "You are stronger than sleep, so stand up and prove it once today." },
  { id: "q34", text: "Make today worth remembering, and give the morning one honest effort." },
  { id: "q35", text: "Breathe in, stretch tall, and begin the day with a steady mind." },
  { id: "q36", text: "Good habits, good life, and a good life is built one morning at a time." },
  { id: "q37", text: "Do one thing better today than you did it yesterday, that is enough." },
  { id: "q38", text: "Energy comes from action, so move first and wait for the mood later." },
  { id: "q39", text: "Wake your body, wake your brain, then wake your plans and get moving." },
  { id: "q40", text: "Slow is smooth and smooth is fast, so take your time and do it right." },
  { id: "q41", text: "Some effort beats no effort, so put one small brick on the wall." },
  { id: "q42", text: "You showed up today, so keep going and do not quit before lunch." },
  { id: "q43", text: "A clear desk makes a clear mind, so tidy one thing before you start." },
  { id: "q44", text: "Finish what you start today, even if it is only a small piece." },
  { id: "q45", text: "New day, same goal, so pick the goal up again and carry it." },
  { id: "q46", text: "Stand tall, step out of the door, and let the day meet you." },
  { id: "q47", text: "Make the most of this hour, because this hour will not come back." },
  { id: "q48", text: "Be kind to yourself today, and speak to yourself like a good friend." },
  { id: "q49", text: "Learn something new today, and let the curiosity wake you tomorrow too." },
  { id: "q50", text: "Wake up and build your life, brick by brick, one quiet morning at a time." },
];

export function quoteById(id?: string): Quote {
  return QUOTES.find((item) => item.id === id) ?? QUOTES[0];
}

/** One random quote from the full list. The user never picks it. */
export function randomQuote(): Quote {
  return QUOTES[Math.floor(Math.random() * QUOTES.length)] ?? QUOTES[0];
}

/** Exact match. Only extra spaces at the ends or in the middle are ignored. */
export function quotesMatch(typed: string, quote: string): boolean {
  const clean = (value: string) => value.replace(/\s+/g, " ").trim();
  const target = clean(quote);
  if (!target) return false;
  return clean(typed) === target;
}
