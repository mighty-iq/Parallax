/* EX-24 Pen in mind (experimental): tutorial data (pure, data only; ARCHITECTURE.md §2, EXERCISE-GUIDE.md §7; design:
   docs/research/v1.3/R3-new-exercises.md §4.4). The teaching template (CONTRACT-v1.2 D): the rules card; a Watch (the
   moves played with the pen drawing, then the same moves with the pen invisible, then the line and the answer); the
   "Draw it in your mind" card before Try 1; Try 1 an end-point item with the first move drawn (assist), Try 2 an
   end-point item, Try 3 a drawing item, Try 4 a crossings item, all at the first level (four moves for the end point,
   seven for drawings and crossings), 2 s a move, five dots a side. demo[].kind and every seed are checked in
   tests/node/penmind.test.mjs.
   Strategy cards: picturing the line follows the imagery-quality tasks (Burton & Fogarty 2003; image generation from
   verbal directions predicted spatial tests in Poltrock & Brown 1982, R3 §4.1); the tally card is the propositional
   route people use, with or without pictures in the mind's eye (Suggate, Milton & Tree 2026, R3 §4.1), which R3 §4.4
   names as a strategy, not a shortcut; the switch card is R3 §4.4's (tally for the stop, picture for drawings and
   crossings).
   Wording rules (CLAUDE.md 2): about the task, never the person; no IQ or "mastered"; the bridge says what has not been
   tested. */
(function (PX) {
  'use strict';

  PX.ex.learn('penmind', {
    goal: 'An invisible pen moves on the dots, one move at a time. Picture its line, then answer about it.',
    goals: {
      shape: 'An invisible pen moves on the dots. Which of the four drawings did it make?',
      cross: 'An invisible pen moves on the dots. How many times did its line cross or touch itself?',
      where: 'An invisible pen moves on the dots. Which dot did it stop on?',
    },
    parts: [
      { id: 'lattice', label: 'Dots', text: 'The dots the pen moves on. It starts on the ringed dot.' },
      { id: 'moves', label: 'Moves', text: 'One move at a time: an arrow and a number of dots (→ 2 is two dots to the right). Each shows for a moment, then the next comes. The pen and its line are never shown.' },
      { id: 'drawings', label: 'Drawings', text: 'Four drawings on the dots. One is the line the pen made; the others differ in a few places. Each runs from the ring, where the pen started, to the square, where it stopped.', variant: 'shape' },
      { id: 'counts', label: 'Counts', text: 'How many dots the line came back to: where it crossed itself (+) or one part ended on another (T).', variant: 'cross' },
      { id: 'stop', label: 'Stop', text: 'Tap the dot where the pen stopped, or move the ring with the arrow keys and press Enter.', variant: 'where' },
      { id: 'answer', label: 'Answer', text: 'Tap a drawing or a number, or press its key (1–4).' },
    ],
    rules: [
      { text: 'An invisible pen starts on the ringed dot.', fig: 'start' },
      { text: 'Its moves come one at a time: → 2 is two dots to the right. Each move turns a corner.', fig: 'move' },
      { text: 'The line is never shown: picture it as it grows. Then answer about it.', fig: 'line' },
    ],
    strategyFirst: 'imagery',
    // The Watch per question (the player takes the one for the first item's question): the first level, 2 s a move.
    demo: [
      { params: { moves: 0, pace: 0, lattice: 0, variant: 'shape' }, seed: 5, kind: 'shape' },
      { params: { moves: 0, pace: 0, lattice: 0, variant: 'cross' }, seed: 3, kind: 'cross' },
      { params: { moves: 0, pace: 0, lattice: 0, variant: 'where' }, seed: 3, kind: 'where' },
    ],
    // Try 1 an end point with the first move drawn (a U); Try 2 an end point (four moves each); Try 3 a drawing (seven
    // moves, its answer in another slot than the Watch's); Try 4 the crossings (seven moves, two crossings; the Watch
    // rings one).
    practice: [
      { params: { moves: 0, pace: 0, lattice: 0, variant: 'where' }, seed: 1, assist: { first: true } },
      { params: { moves: 0, pace: 0, lattice: 0, variant: 'where' }, seed: 7 },
      { params: { moves: 0, pace: 0, lattice: 0, variant: 'shape' }, seed: 14, tip: 'shape' },
      { params: { moves: 0, pace: 0, lattice: 0, variant: 'cross' }, seed: 6, tip: 'cross' },
    ],
    tips: [
      { id: 'shape', when: { variant: 'shape' }, text: 'The four drawings start and end on the same dots and fill the same space. Find where they differ, then ask which one your line makes.' },
      { id: 'cross', when: { variant: 'cross' }, text: 'Count the dots the line comes back to: a crossing (+) or one part ending on another (T). Each such dot counts once.' },
      { id: 'where', when: { variant: 'where' }, text: 'Follow the pen to its last dot. The ring starts on the first one.' },
      { id: 'quick', when: { dim: 'pace', levels: [2, 3] }, text: 'The moves come quickly now. Add each one to the line as it comes; there is no time to go back over them.' },
      { id: 'long', when: { dim: 'moves', levels: [3, 4, 5] }, text: 'Long walks: keep the whole line in view as it grows, not a list of numbers.' },
      { id: 'wide', when: { dim: 'lattice', levels: [1, 2] }, text: 'More dots: fix where the ringed dot sits, its row and column, before the first move comes.' },
    ],
    strategies: [
      {
        id: 'imagery', title: 'Draw it in your mind',
        text: 'Put the pen on the ringed dot in your mind and let it draw as each arrow comes, so the line grows on the dots.',
        steps: [
          'Fix the ringed dot: where it sits among the dots.',
          'As each move comes, picture the pen drawing that many dots that way.',
          'Keep the whole line in view as it grows, not only the pen.',
        ],
        when: 'The way to go for drawings and crossings: they ask about the line itself.',
      },
      {
        id: 'analytic', title: 'Keep a tally',
        text: 'Count where the pen is: how many dots across and how many down from the start, updated with every move.',
        steps: [
          'Start at 0 across, 0 down.',
          'Add each move: → 2 is two more across, ↑ 1 is one less down.',
          'After the last move, the tally names the dot the pen stopped on.',
        ],
        when: 'Quick and sure for where the pen stops. It does not tell the drawings apart: they all end on the same dot.',
      },
      {
        id: 'switch', title: 'When to switch',
        text: 'Use the tally for where the pen stops and the picture for drawings and crossings. If the picture slips, the tally tells you where the pen is, so you can pick up the line from there.',
        steps: [
          'Where the pen stops: keep the tally.',
          'Drawings and crossings: picture the line.',
          'If the picture slips mid-way, use the tally to find the pen and draw on from there.',
        ],
        when: 'After two misses in a row on drawings or crossings, picture the line on the next item rather than counting.',
      },
    ],
    captions: {
      start: 'The pen starts on the ringed dot.',
      watch: 'Watch it draw each move as the move comes.',
      hidden: 'Now the same moves again, with the pen invisible: picture its line.',
      line: 'This is the line the pen drew.',
      shape: 'Drawing {opt} is that line.',
      shapeKey: 'Drawing {opt} is the line the pen made, from the ring to the square.',
      notThis: 'Drawing {opt} differs where it is dashed: the moves did not go that way.',
      cross0: 'The line never comes back to a dot it passed: no crossings.',
      crossN: 'The line comes back to {n} dots, ringed: {n} crossings.',
      cross1: 'The line comes back to one dot, ringed: one crossing.',
      said: 'You said {said}.',
      where: 'The pen stopped here.',
      tapped: 'Your dot is marked ✗.',
      replay: 'Move {i} of {n}: {move}.',
      assist: 'The first move, {move}, is drawn for you.',
    },
    // the question under the dots once the moves have played (the view reads it)
    questions: { shape: 'Which drawing did the pen make?', cross: 'How many times did the line cross or touch itself?', where: 'Tap the dot where the pen stopped.' },
    checkin: { whole: 'I pictured the line as it grew', parts: 'I kept a count of where the pen was', unsure: 'Not sure, or both' },
    bridge: 'Following spoken directions, building something from step-by-step instructions and sketching a route from a description all ask you to build a picture from steps you never saw drawn. Pen in mind bets that building and holding such a figure at the edge of what you can hold carries over to tasks like those; whether it does has not been tested, which is why the exercise is marked experimental.',
    minutes: 2,
  });
})(window.PX);
