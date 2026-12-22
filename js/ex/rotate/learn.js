/* EX-02 Rotate: tutorial data (pure, data only; ARCHITECTURE.md §2, PLAN.md §8).
   Watch–Try–Go: goal and labelled parts → demo (view.demo plays it with `captions`) →
   practice items (not logged) with just-in-time tips → an easy scored start.
   Shapes:
     goal, goals[variant]       one line each
     parts[]                    { id, label, text, variant? } labels for the parts of the screen
     demo[]                     { params, seed, kind } kind = what the seed gives (tested)
     practice[]                 params (3–5), easiest first; the tutorial draws its own seeds; an entry
                                { params, forVariant, seed? } is a figure kind's own Try, with seed a fixed item
     tips[]                     { id, when: { dim, levels } | { variant }, text } shown once, the
                                first time an item matching `when` appears
     strategies[]               { id, title, text, steps[], when } (imagery, analytic, switch)
     captions                   texts that view.demo and view.showMe put on screen
     bridge                     where the skill shows up (honest wording; no claims of transfer)
   Wording rules (CLAUDE.md 2, 12): about the task, never the person; no IQ or "mastered". */
(function (PX) {
  'use strict';

  PX.ex.learn('rotate', {
    goal: 'Is it the same figure turned around, or its mirror image?',
    goals: {
      samediff: 'Is the other figure the reference turned around, or its mirror image?', // (beside it, or under it on a phone)
      pick: 'Two options are the reference turned around and two are mirror images: pick the two turned copies.',
      pick5: 'One, two or three of the five options are the reference turned around, the rest mirror images: pick every turned copy.', // 1.4 elite
      // 1.4 figure kinds (docs/dev/v1.4/VARIETY.md): the same question about other figures
      tubes: 'Bent tubes: is the other tube the reference turned around, or its mirror image?',
      'tubes-pick': 'Bent tubes: pick the two turned copies.',
      branched: 'Branched blocks: is the other figure the reference turned around, or its mirror image?',
      'branched-pick': 'Branched blocks: pick the two turned copies.',
      balls: 'Balls and sticks: is the other figure the reference turned around, or its mirror image?',
      'balls-pick': 'Balls and sticks: pick the two turned copies.',
      // 1.4 elite levels: what is new about the item, then its question (gen.js eliteTask names the line; the five options
      // keep pick5). One short line each: on phones it shows once, above or under the figures
      'elite-axis': 'Elite: turned about an axis tilted two ways. Same figure, or its mirror image?',
      'elite-axis-pick': 'Elite: turned about axes tilted two ways. Pick the two turned copies.',
      'elite-cubes': 'Elite: longer figures, 14 or 16 cubes. Same figure, or its mirror image?',
      'elite-cubes-pick': 'Elite: longer figures, 14 or 16 cubes. Pick the two turned copies.',
      'elite-ends': 'Elite: both end arms are equally long. Same figure, or its mirror image?',
      'elite-ends-pick': 'Elite: both end arms are equally long. Pick the two turned copies.',
    },
    parts: [
      { id: 'reference', label: 'Reference', text: 'The figure to compare with. It stays as it is.' },
      { id: 'compare', label: 'Compare', variant: 'samediff', text: 'The same figure turned in space, or its mirror image turned. Same number of cubes either way.' },
      { id: 'options', label: 'Options', variant: 'pick', text: 'Four figures: two are the reference turned, two are its mirror image turned.' },
      { id: 'answer', label: 'Answer', text: 'Tap Same or Mirror, or press 1 or 2. For “pick two”, choose two options (tap, or keys 1–4), then Confirm or press Enter.' },
      // 1.4 figure kinds: one part each, shown with that form (play.js filters parts by the item's variant)
      { id: 'tubes', label: 'Bent tubes', variant: 'tubes', text: 'Each figure is one bent tube: arms and bends like the block figures, but no cubes to count. The other one is the same tube turned, or its mirror image turned.' },
      { id: 'branched', label: 'Branched blocks', variant: 'branched', text: 'Block figures with a side branch, so three ends. The other one is the same figure turned, or its mirror image turned.' },
      { id: 'balls', label: 'Balls and sticks', variant: 'balls', text: 'Balls joined by sticks, like a model of a molecule. In the harder ones the sticks meet at wider angles. The other one is the same figure turned, or its mirror image turned.' },
    ],
    // Easy and clearly visible: a 40° turn about the vertical axis, 8 cubes. (Version 2, 1.4: seeds chosen again for
    // the role-blind items, each checked on screen; tests/node/rotate.test.mjs and rotate-kinds.test.mjs check what each
    // gives and which cells differ.)
    demo: [
      { params: { angle: 1, axis: 0, cubes: 1, variant: 'samediff' }, seed: 4, kind: 'same' },
      { params: { angle: 1, axis: 0, cubes: 1, variant: 'samediff' }, seed: 17, kind: 'mirror' }, // the last arm (3 cubes) differs
      // 1.4 figure kinds: each kind's Watch (play.js plays the demo of the variant it was opened for)
      { params: { angle: 1, axis: 0, cubes: 1, variant: 'tubes' }, seed: 19, kind: 'mirror' }, // the last arm (two steps) points the other way
      { params: { angle: 1, axis: 0, cubes: 1, variant: 'branched' }, seed: 20, kind: 'mirror' }, // the side branch (two cubes) points the other way
      { params: { angle: 1, axis: 0, cubes: 1, variant: 'balls' }, seed: 12, kind: 'mirror' }, // the side ball at the three-stick ball points the other way
    ],
    practice: [
      { angle: 0, axis: 0, cubes: 1, variant: 'samediff' },
      { angle: 1, axis: 0, cubes: 1, variant: 'samediff' },
      { angle: 2, axis: 1, cubes: 1, variant: 'samediff' },
      { angle: 1, axis: 0, cubes: 1, variant: 'pick' },
      // 1.4 figure kinds: each kind's own Try after its Watch (forVariant: js/ui/play.js practiceFor), from the easiest
      // same-or-mirror item to its pick form
      { params: { angle: 0, axis: 0, cubes: 1, variant: 'tubes' }, forVariant: 'tubes' },
      { params: { angle: 1, axis: 0, cubes: 1, variant: 'tubes' }, forVariant: 'tubes' },
      { params: { angle: 2, axis: 1, cubes: 1, variant: 'tubes' }, forVariant: 'tubes' },
      { params: { angle: 1, axis: 0, cubes: 1, variant: 'tubes-pick' }, forVariant: 'tubes' },
      // (the first Try is a fixed item: its branch hangs straight down, so its depth reads at once; a flat-looking first
      // figure was misread in a fresh player's run)
      { params: { angle: 0, axis: 0, cubes: 1, variant: 'branched' }, forVariant: 'branched', seed: 172 },
      { params: { angle: 1, axis: 0, cubes: 1, variant: 'branched' }, forVariant: 'branched' },
      { params: { angle: 2, axis: 1, cubes: 1, variant: 'branched' }, forVariant: 'branched' },
      { params: { angle: 1, axis: 0, cubes: 1, variant: 'branched-pick' }, forVariant: 'branched' },
      // balls and sticks: the third item shows the wider angles of the harder levels (7 balls) before Go
      // (the first Try is a fixed "same" item whose turn shows: near-identical pictures let a fresh player answer Same
      // without turning anything)
      { params: { angle: 0, axis: 0, cubes: 1, variant: 'balls' }, forVariant: 'balls', seed: 224 },
      { params: { angle: 1, axis: 0, cubes: 1, variant: 'balls' }, forVariant: 'balls' },
      { params: { angle: 1, axis: 0, cubes: 2, variant: 'balls' }, forVariant: 'balls' },
      { params: { angle: 1, axis: 0, cubes: 1, variant: 'balls-pick' }, forVariant: 'balls' },
    ],
    tips: [
      // 1.4 elite levels (params.elite; first, so an elite item shows its own tip before an older one): each elite item
      // keeps the settings of the levels below it, so a tip covers every level from its own up
      { id: 'elite-five', when: { dim: 'elite', levels: [5] }, text: 'Elite: five options, and one, two or three of them are turned copies. Pick every copy, then confirm: only exactly the copies count.' },
      { id: 'elite-axis', when: { dim: 'elite', levels: [1, 2, 3, 4, 5] }, text: 'Elite: the turn is about an axis tilted against the screen, the floor and the figure itself, so it lines up with nothing. Fix one arm, follow it round, then check the next.' },
      { id: 'elite-cubes', when: { dim: 'elite', levels: [2, 3, 4, 5] }, text: 'Longer figures now: 14 cubes, then 16, sometimes with a fifth arm. Compare where the arms point, not how many cubes they have.' },
      { id: 'elite-ends', when: { dim: 'elite', levels: [4, 5] }, text: 'Both end arms are equally long now, so their length cannot tell the ends apart: find each end by the bend next to it.' },
      // 1.4 figure kinds, the first time each appears (before the older tips, which name cubes)
      // (one line each on a 1366 x 768 desktop, with the pick goals: a kind's first item also brings the new-kind line,
      // and both sit above the figures; two lines push Confirm below the fold)
      { id: 'tubes', when: { variant: ['tubes', 'tubes-pick'] }, text: 'No cubes to count: follow the tube from one end, bend by bend.' },
      { id: 'branched', when: { variant: ['branched', 'branched-pick'] }, text: 'Three ends: start where the branch leaves, and see which way it points.' },
      { id: 'balls', when: { variant: ['balls', 'balls-pick'] }, text: 'Find a ball where three sticks meet, then see which way each stick points.' },
      { id: 'depth', when: { dim: 'axis', levels: [0, 1] }, text: 'This turn goes in depth: parts of the figure swing towards you or away. Watch where the end arms go.' },
      { id: 'picture', when: { dim: 'axis', levels: [2] }, text: 'This turn stays flat on the screen, like a clock hand. Turn it back in your mind and compare.' },
      { id: 'oblique', when: { dim: 'axis', levels: [3] }, text: 'This turn is about a slanted axis. Line up one arm first, then check where the others point.' },
      { id: 'pick', when: { variant: 'pick' }, text: 'Two options are turned copies and two are mirror images. Pick the two copies.' },
      { id: 'large', when: { dim: 'angle', levels: [6, 7, 8] }, text: 'Big turns take longer for everyone. Accuracy matters more than speed here.' },
      { id: 'cubes', when: { dim: 'cubes', levels: [3] }, text: 'More cubes, same idea: compare where the arms point, not how many cubes there are.' },
    ],
    // Hegarty 2010 and Stieff et al. 2014: people who use both kinds of strategy, and switch,
    // tend to do better. Counting cubes went with more errors (Hegarty 2018). research/B §2.
    strategies: [
      {
        id: 'imagery', title: 'Turn it as one piece',
        text: 'Picture the reference as one solid object and turn it, all of it at once, until it lines up with the other figure.',
        steps: [
          'Choose the turn that brings the longest arm into line.',
          'Turn the whole figure smoothly, every cube together.',
          'Compare the end arms: all in place means same; one pointing the other way means mirror.',
        ],
        when: 'Quick for small and medium turns.',
      },
      {
        id: 'analytic', title: 'Follow one arm, then the next',
        text: 'Start at one end. Find the same end in the other figure, then walk along the figure arm by arm.',
        steps: [
          'Find an end arm you can recognise in both figures: its length and the arm it joins.',
          'From there, check each bend: does the next arm turn the same way in both figures?',
          'The first bend that turns the other way means a mirror image.',
        ],
        when: 'Steady for big or slanted turns, or when the picture in your head gets blurry.',
      },
      {
        id: 'switch', title: 'When to switch',
        text: 'Neither way is always better. People who can use both tend to score higher on rotation tasks.',
        steps: [
          'If turning the whole figure gets blurry or you lose track, switch to following arms.',
          'If following arms gets slow, step back and turn the whole figure for a quick check.',
          'Don’t count cubes: a mirror image has exactly the same cubes. Compare directions instead.',
        ],
        when: 'After two misses in a row, try the other way on the next item.',
      },
    ],
    captions: {
      reference: 'This is the reference figure.',
      compare: 'The other figure is either the same figure turned, or its mirror image turned.',
      options: 'Two options are the reference turned around; two are its mirror image.',
      turn: 'Watch the reference turn the way the other figure is turned.',
      turnTo: 'Turning the reference like option {n}.',
      back: 'Back to the start.',
      same: 'Now they match exactly: it is the same figure.',
      sameOption: 'Option {n} matches: it is a turned copy.',
      mirror: 'Turned like this, the highlighted arm points the other way. No turn can fix that: it is the mirror image.',
      mirrorOption: 'Option {n} is a mirror image: turned like this, the highlighted arm points the other way.',
      // 1.4 figure kinds: a caption key with '.<kind>' replaces the plain one for that kind (view.js cap)
      'reference.tubes': 'This is the reference tube.',
      'compare.tubes': 'The other tube is either the same tube turned, or its mirror image turned.',
      'options.tubes': 'Two tubes are the reference turned around; two are its mirror image.',
      'same.tubes': 'Now they match exactly: it is the same tube.',
      'mirror.tubes': 'Turned like this, the highlighted part of the tube points the other way. No turn can fix that: it is the mirror image.',
      'mirrorOption.tubes': 'Option {n} is a mirror image: turned like this, the highlighted part of the tube points the other way.',
      'mirror.branched': 'Turned like this, the highlighted cubes point the other way. No turn can fix that: it is the mirror image.',
      'mirrorOption.branched': 'Option {n} is a mirror image: turned like this, the highlighted cubes point the other way.',
      'mirror.balls': 'Turned like this, the highlighted balls and sticks point the other way. No turn can fix that: it is the mirror image.',
      'mirrorOption.balls': 'Option {n} is a mirror image: turned like this, the highlighted balls and sticks point the other way.',
    },
    bridge: 'Chemists ask the same question about molecules (is this drawing the same molecule or its mirror image?). Engineers turn objects in their heads too. Practice here improves this kind of task and often similar ones; it has not been shown to improve grades or job performance.',
  });
})(window.PX);
