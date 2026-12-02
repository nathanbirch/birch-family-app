/** Sixth-grade concepts, not just bigger multiplication facts. */
export const GRADE_SIX_TOPICS = [
  "Ratios & rates", "Fractions", "Decimals", "Rational numbers",
  "Percents", "Expressions & equations", "Geometry", "Data",
] as const;
export type GradeSixTopic = (typeof GRADE_SIX_TOPICS)[number];
export type GradeSixProblem = {
  key: string; prompt: string; topic: GradeSixTopic; gradeHint: string; answer: number;
  quantum: number; stretch: boolean;
};

const bank: GradeSixProblem[] = [];
function problem(topic: GradeSixTopic, variant: string, stretch: boolean, prompt: string, answer: number, gradeHint: string, quantum = 1) {
  bank.push({ key: `g6:${variant}`, topic, stretch, prompt, answer, gradeHint, quantum });
}

for (let i = 2; i <= 20; i++) {
  const stretch = i % 2 === 1;
  const ratio = stretch ? 3 : 2;
  const scale = stretch ? 4 : 3;
  problem("Ratios & rates", `ratio:${i}`, stretch,
    `A trail mix uses ${i} cups of pretzels for every ${ratio} cups of nuts. How many cups of pretzels go with ${ratio * scale} cups of nuts?`,
    i * scale, "Find what the nuts were multiplied by, then use that same multiplier for the pretzels.");
  problem("Ratios & rates", `rate:${i}`, stretch,
    `${i * 3} miles in 3 hours. What is the average speed in miles per hour?`,
    i, "Divide the distance by the number of hours.");

  const n = stretch ? i * 3 : i;
  problem("Fractions", `fraction:${i}`, stretch,
    stretch ? `${n}/4 ÷ 3/8` : `${n}/4 ÷ 1/4`,
    stretch ? n / 3 * 2 : n,
    "Multiply by the second fraction flipped upside down, then simplify.");
  problem("Fractions", `fraction-part:${i}`, stretch,
    stretch ? `What is 3/5 of ${i * 5}?` : `What is 3/4 of ${i * 4}?`,
    i * 3, "Divide the whole by the denominator first. Then multiply by the numerator.");

  const amount = (i * 93 + 5) / 100;
  const term = (i * 15 + 24) / 100;
  problem("Decimals", `decimal:${i}`, stretch,
    stretch ? `${amount.toFixed(2)} − ${term.toFixed(2)}` : `${amount.toFixed(2)} + ${term.toFixed(2)}`,
    ((i * 93 + 5) + (stretch ? -1 : 1) * (i * 15 + 24)) / 100,
    "Line up the decimal points first. Hundredths go with hundredths.", .1);

  problem("Rational numbers", `rational:${i}`, stretch,
    stretch ? `Which number is farther left on a number line: −${i} or −${i + 3}?` : `What is the opposite of ${i} on a number line?`,
    stretch ? -(i + 3) : -i,
    "Numbers to the left of zero are negative. Farther left means smaller.");
  problem("Rational numbers", `distance:${i}`, stretch,
    `How far is −${i} from 0 on a number line?`, i, "Distance is always zero or positive.");

  const pct = stretch ? 35 : 25;
  const whole = i * (stretch ? 20 : 4);
  problem("Percents", `percent:${i}`, stretch, `What is ${pct}% of ${whole}?`,
    whole * pct / 100, "Divide the percent by 100, then multiply by the whole.");

  problem("Expressions & equations", `equation:${i}`, stretch,
    stretch ? `Solve for x: 7x = ${i * 7}` : `Solve for x: x + 9 = ${i + 9}`,
    i, "Undo the operation on both sides of the equals sign.");
  problem("Expressions & equations", `expression:${i}`, stretch,
    stretch ? `Evaluate 3n + 4 when n = ${i}.` : `Evaluate 2n − 1 when n = ${i}.`,
    stretch ? 3 * i + 4 : 2 * i - 1,
    "Replace the letter with its value. Multiply before adding or subtracting.");

  problem("Geometry", `geometry:${i}`, stretch,
    stretch
      ? `A box is ${i} cm long, 4 cm wide, and 3 cm tall. What is its volume in cubic centimeters?`
      : `A triangle has a base of ${i * 2} cm and a height of 5 cm. What is its area in square centimeters?`,
    stretch ? i * 12 : i * 5,
    stretch ? "Multiply length × width × height." : "Find half of base × height.");

  problem("Data", `data:${i}`, stretch,
    stretch ? `What is the mean of ${i - 1}, ${i + 6}, and ${i + 1}?` : `What is the median of ${i + 3}, ${i - 1}, ${i}, ${i + 1}, and ${i - 2}?`,
    stretch ? i + 2 : i,
    stretch ? "Add the values, then divide by how many values there are." : "Put the numbers in order and find the middle one.");
}

export const GRADE_SIX_BANK: readonly GradeSixProblem[] = bank;
const byKey = new Map(bank.map((p) => [p.key, p]));
export const gradeSixProblem = (key: string) => byKey.get(key);
