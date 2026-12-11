/* PR-5 Level: instruction data (pure, data only; PHASE-B "Probes", PLAN.md §4 and §8).
   No tips, no strategy cards and no feedback in the
   Spatial Check. Before its first item the Check shows one screen: `instruction` plus the worked
   example (`demo[0]`, played by view.demo with `captions`) at the easiest level, from a fixed seed
   that the Check never scores (its items take seeds from PX.rng.hash('px-probe', …)).
   Shapes as in js/ex/cubematch/learn.js. Wording: about the task, never the person.
   v1.3 (DECISIONS 1 Dec): check-only by default; a player may practise it from its Library page after a warning
   (js/ui/library.js; mode 'probe'), and then `practice` gives the short Try of Watch, Try, Go: items at the easiest
   level, from the worked example's settings, never logged. The Check itself is unchanged: no feedback there.
   Version 2 (v1.3, RV-items-1.3 H1): the water task shows a round flask, half full; the foil kinds of gen.js version 2. */
(function (PX) {
  'use strict';

  PX.ex.learn('level', {
    goal: 'Which picture shows the water surface (or the hanging string) correctly?',
    parts: [
      { id: 'upright', label: 'Upright', text: 'A round flask standing upright, half full of water (or a frame upright, with a weight hanging on a string from a pin).' },
      { id: 'tilted', label: 'Tilted', text: 'The same flask or frame, tilted.' },
      { id: 'options', label: 'Pictures', text: 'Four pictures of the tilted flask or frame, each with a different line.' },
      { id: 'answer', label: 'Answer', text: 'Pick the picture that shows the line correctly: tap it or press 1–4.' },
      { id: 'time', label: 'Time bar', text: 'The bar under the drawing shows the time left for this item.' },
    ],
    instruction: {
      title: 'Level',
      lines: [
        'A round flask, half full of water, is tilted; or a frame with a weight hanging inside it is tilted.',
        'Pick the picture that shows the water surface, or the string, the way it would really be.',
        'Some pictures show the line the way people often draw it by mistake.',
        'There is no feedback in this check. Answer as well as you can; a guess is fine when you are unsure.',
      ],
    },
    // The easiest level (a small tilt, the nearest wrong line 16° away), one of each task.
    demo: [
      { params: { tilt: 0, task: 0, gap: 0 }, seed: 1, kind: 'water' },
      { params: { tilt: 0, task: 1, gap: 0 }, seed: 1, kind: 'plumb' },
    ],
    // v1.3: the short Try when a player practises this task (Library, after a warning): at the worked example's settings, one
    // of each task
    practice: [{ tilt: 0, task: 0, gap: 0 }, { tilt: 0, task: 1, gap: 0 }],
    captions: {
      uprightWater: 'Here is the flask upright, half full of water.',
      uprightPlumb: 'Here is the frame upright, with a weight hanging on a string from a pin.',
      tiltedWater: 'Now the same flask is tilted.',
      tiltedPlumb: 'Now the same frame is tilted; the pin stays where it is.',
      options: 'Each picture shows a different line. Only one is right.',
      guideWater: 'Water settles level with the ground however the flask is tilted: the dashed line is level.',
      guidePlumb: 'A weight always hangs straight down: the dashed line goes straight down from the pin.',
      matchWater: 'Picture {a} has its water surface on the level line.',
      matchPlumb: 'Picture {a} has its string on the straight-down line.',
      answer: 'So the answer is picture {a}.',
      tagLevel: 'Level',
      tagDown: 'Straight down',
      kind_frame: 'Lined up with the container',
      kind_near: 'Slightly off',
      kind_over: 'Turned too far back',
      kind_between: 'Partly turned with the container',
      kind_past: 'Turned past the container',
      verdictWater: 'Picture {a} shows the level water surface',
      verdictPlumb: 'Picture {a} shows the string hanging straight down',
    },
  });
})(window.PX);
