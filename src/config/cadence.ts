export const CADENCE_CONFIG = {
  PRE_QUOTE: {
    maxTouches: 5,
    daysFrequency: 1, // 1 toque diario
  },
  POST_QUOTE: {
    week1: { touches: 5, daysFrequency: 1 },
    week2: { touches: 3, daysFrequency: 2 },
    week3_6: { touches: 4, daysFrequency: 7 },
  }
};
