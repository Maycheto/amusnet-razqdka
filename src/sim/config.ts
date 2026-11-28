// Всички числа на симулацията (спецификация, раздел 9.2).

// Раздели 2.1 и 2.3: фиксирана стъпка и дължина на пускането.
export const DT = 1 / 60, T_END = 30;

// Раздел 3: геометрия на улицата в (s, q).
export const GEO = {
  LSW: 115, RSW: 365, LANE_D: [130, 240], LANE_U: [240, 350],
  CW_S: 665, CW_HALF: 30, STOPLINE_D: 625, STOPLINE_U: 705,
  W_S: 755, BUS_DOCK_FRONT: 470, P2_TOP_S: 440,
} as const;

// Раздел 4.2: Човек 1.
export const P1 = {
  V: 60, SIT: 2.0, STAND: 0.5, STARTLE: 1.0, DAZED: 3.0, CLIMB: 1.0,
  SHAKE: 1.5, BOARD: 0.5, TALK: 2.0,
  PATH1: [[885, -45], [930, 115], [665, 115]], // (s,q): BENCH → J → CW_L
  PATH2: [[665, 115], [665, 365], [535, 365]], //   CW_L → CW_R → STOP
} as const;

// Раздел 4.3: дървото.
export const TREE = { CRACK: 6.4, FALL: 0.8, TRUNK: [[900, 60], [950, 140]], BONK_R: 25 } as const;

// Раздели 4.4 и 5.2 (R6, R7): бабата и кафето.
export const GRANNY = { ZONE: 25, LEAN: 0.6, CUP_FALL: 0.6, HIT_R: 20, SLIP_FAR: 60, PUDDLE_R: 15 };

// Раздели 5.1 и 5.2 (R8): момчето.
export const BOY = { V: 50, AT_W: 11.6, SLIP: 2.0, FLINCH: 1.0, BALL_DELAY: 0.2 };

// Раздел 5.2 (R9): топката.
export const BALL = { V: 200, R: 8 };

// Раздел 4.5: автобусът.
export const BUS = { V: 140, LEN: 140, CLEAR_T: 11.0, DEPART_LT: 20.5 };

// Раздел 5.2 (R2): светофарът.
export const LIGHT = { RED_DELAY: 1.5, RED_DUR: 8.0 };

// Раздел 5.2 (R10, R11): поведение на колите.
export const CAR = {
  V: 160, LEN: 70, ACC: 640, DEC: 640, EDEC: 1280, SEE: 120,
  STOP_ZONE: 30, FOLLOW_GAP: 12, CRASH_GAP: 70, CRASH_V: 60,
  // Не е в спецификацията. Избрано така, че проверените решения от 7.1 да минават (be/06).
  REACT: 24,
};

// Раздел 5.1: графикът на колите.
export const CARS = [ // предница при s в момент t
  { id: 'D0', lane: 'D', s: 900, t: 4.0 },
  { id: 'D1', lane: 'D', s: 700, t: 11.375 },
  { id: 'D2', lane: 'D', s: 580, t: 11.375 },
  { id: 'D3', lane: 'D', s: 625, t: 20.88 },
  { id: 'D4', lane: 'D', s: 505, t: 20.88 },
  { id: 'U1', lane: 'U', s: 1400, t: 0 },
] as const;

// Раздел 4.7: кучето.
export const DOG = {
  V: 180, RUN_LT: 18.0,
  PATH: [[650, 392], [665, 365], [665, 115], [930, 115], [980, 40]],
} as const;

// Раздел 4.6: Човек 2.
export const P2 = { V: 50, START_S: 880, Q: 372, CALL_END_LT: 19.5 };

// Раздел 5.2 (R12): разстояние за среща.
export const MEET_R = 40;
