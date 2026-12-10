/* EX-22 Glimpse: tutorial data (pure, data only; ARCHITECTURE.md §2, EXERCISE-GUIDE.md §7; design: docs/research/
   v1.3/R3-new-exercises.md §2.5). The teaching template (CONTRACT-v1.2 D): the rules card, a Watch (a whole cup whose
   outline mostly goes, then the four names and the cup's handle ringed), the "One telling part" card before Try 1,
   Try 1 untimed with a telling part ringed (assist), Try 2 untimed with less of the outline, Try 3 with a 3-second
   glimpse. demo[].kind and every seed are checked in tests/node/glimpse.test.mjs (the category is the seed's first
   draw, so a seed always names the same object).
   Wording rules (CLAUDE.md 2): about the task, never the person; no IQ or "mastered"; the bridge says what has not
   been tested. */
(function (PX) {
  'use strict';

  PX.ex.learn('glimpse', {
    goal: 'An everyday object, drawn with most of its outline missing. Which is it? Pick its name.',
    parts: [
      { id: 'picture', label: 'Picture', text: 'An everyday object with most of its outline missing. In most items it shows only for a moment; then a pattern of lines covers it.' },
      { id: 'names', label: 'Names', text: 'Four names appear after the picture. One of them is the object drawn.' },
      { id: 'stray', label: 'Stray lines', text: 'On some pictures, scattered pieces cut from other objects: they belong to nothing.' },
      { id: 'answer', label: 'Answer', text: 'Tap a name, or press its key (1–4).' },
    ],
    rules: [
      { text: 'An everyday object is drawn with most of its outline missing.', fig: 'pieces' },
      { text: 'Most pictures show only for a moment. Then four names appear.', fig: 'names' },
      { text: 'Pick the object’s name. Scattered lines that join up nothing are stray.', fig: 'stray' },
    ],
    strategyFirst: 'analytic',
    // The Watch: a cup at the easiest settings (70 % of the outline, untimed); its name in the second slot.
    demo: [
      { params: { kept: 0, glimpse: 0, clutter: 0, turn: 0, options: 0 }, seed: 599, kind: 'cup' },
    ],
    // Try 1 a house with its telling parts ringed; Try 2 a fish with less outline; Try 3 a clock for 3 s.
    // Seeds fixed so the answer's slot varies (Watch 2, Try 1, 3, 4).
    practice: [
      { params: { kept: 0, glimpse: 0, clutter: 0, turn: 0, options: 0 }, seed: 350, assist: { tell: true } },
      { params: { kept: 1, glimpse: 0, clutter: 0, turn: 0, options: 0 }, seed: 308 },
      { params: { kept: 1, glimpse: 1, clutter: 0, turn: 0, options: 0 }, seed: 574, tip: 'timed' },
    ],
    tips: [
      { id: 'timed', when: { dim: 'glimpse', levels: [1, 2, 3, 4] }, text: 'The picture shows for a moment, then the names come. Take in the whole picture at once; you can answer at your own pace after it.' },
      { id: 'sparse', when: { dim: 'kept', levels: [3, 4] }, text: 'Very little outline is left. Let your eyes join the pieces: what whole could they belong to?' },
      { id: 'stray', when: { dim: 'clutter', levels: [1, 2] }, text: 'Some lines are stray: cut from other things and scattered. Look for the pieces that join up into one outline.' },
      { id: 'turned', when: { dim: 'turn', levels: [1, 2] }, text: 'The object may be turned, or lying on its side. Name it as it lies, or stand it up in your mind.' },
      { id: 'alike', when: { dim: 'options', levels: [1] }, text: 'The four objects now have similar overall lines, so the overall look will not decide. Find the part that tells them apart: a handle, a spout, wheels, a flame.' },
    ],
    // Closure is quick, whole-figure perception (gestalt completion; R3 §2.1); naming from one distinctive part is
    // the feature route that recognition also uses. R3 §2.5 proposes both cards and the switch between them;
    // practice at intermediate completeness (not at threshold) follows Gollin's finding (R3 §2.3).
    strategies: [
      {
        id: 'imagery', title: 'Whole first',
        text: 'Look at the whole plate at once and let the shape come. Picture the missing lines that would join the pieces into one outline.',
        steps: [
          'Take in the whole picture at once, not piece by piece.',
          'Picture the lines that would join the pieces into one outline.',
          'Name the object that outline makes.',
        ],
        when: 'Quick on most pictures, and the way to go when the picture shows only for a moment.',
      },
      {
        id: 'analytic', title: 'One telling part',
        text: 'Find one part that only some objects have, such as a handle, a spout, wheels or a flame. Then check that the rest fits.',
        steps: [
          'Find one telling part: a handle, a spout, wheels, petals, a flame.',
          'Ask which of the four names has that part.',
          'Check that the other pieces fit that object too.',
        ],
        when: 'Steady when the four objects have similar overall lines, and the way to start.',
      },
      {
        id: 'switch', title: 'When to switch',
        text: 'Neither way always wins. When the whole will not come, look for a telling part; when a part leads nowhere, step back to the whole.',
        steps: [
          'If the shape does not come at once, look for one telling part.',
          'If one part fits two names, check the rest of the outline.',
          'Stray lines join up nothing: leave them out.',
        ],
        when: 'After two misses in a row, try the other way on the next item.',
      },
    ],
    captions: {
      whole: 'This is {a}, drawn whole.',
      fade: 'Now most of its outline is gone: the same {name}, in pieces.',
      names: 'Below are four names. Which object do the pieces make?',
      tell: 'Look at {tell}: it is {a}.',
      fill: 'The missing lines drawn back in: {a}.',
      notThis: 'The dotted outline is the nearest {a} comes to the pieces: the ones marked ✗ lie off it.',
      stray: 'The scattered lines were stray: cut from other things.',
      only: 'So the pieces make {a}.',
      assist: 'One telling part is ringed for you.',
      timed: 'The picture shows for {s}, then the names.',
    },
    checkin: { whole: 'The whole shape came to me at once', parts: 'I looked for one telling part', unsure: 'Not sure, or both' },
    bridge: 'Making out a sign through rain, spotting an animal in the undergrowth, reading a worn label and checking an X-ray image all draw on quick closure: seeing a whole object from a few of its pieces. Glimpse bets that drawings that never repeat train the closing-up itself rather than the pictures; whether practice here changes any of those everyday tasks has not been tested.',
    minutes: 2,
  });
})(window.PX);
