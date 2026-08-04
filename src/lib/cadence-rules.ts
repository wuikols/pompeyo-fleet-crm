export const CADENCE_PRE_QUOTE = [
  { touchNumber: 1, daysFromStart: 1 },
  { touchNumber: 2, daysFromStart: 2 },
  { touchNumber: 3, daysFromStart: 3 },
  { touchNumber: 4, daysFromStart: 4 },
  { touchNumber: 5, daysFromStart: 5 },
];

export const CADENCE_POST_QUOTE = [
  { touchNumber: 1, daysFromStart: 1 },
  { touchNumber: 2, daysFromStart: 2 },
  { touchNumber: 3, daysFromStart: 4 },
  { touchNumber: 4, daysFromStart: 6 },
  { touchNumber: 5, daysFromStart: 9 },
  { touchNumber: 6, daysFromStart: 13 },
  { touchNumber: 7, daysFromStart: 20 },
  { touchNumber: 8, daysFromStart: 27 },
  { touchNumber: 9, daysFromStart: 39 },
  { touchNumber: 10, daysFromStart: 59 },
  { touchNumber: 11, daysFromStart: 89 },
  { touchNumber: 12, daysFromStart: 119 },
];

export function addBusinessDays(date: Date, days: number): Date {
  const result = new Date(date);
  let added = 0;
  while (added < days) {
    result.setDate(result.getDate() + 1);
    const day = result.getDay();
    if (day !== 0 && day !== 6) {
      added++;
    }
  }
  return result;
}
