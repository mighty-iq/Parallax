/* EX-13 Knots: tutorial data (pure, data only; ARCHITECTURE.md §2, docs/dev/EXERCISE-GUIDE.md §7).
   Watch–Try–Go (R2 §7.5): the gap shows which strand is under → the minimal pair, shown as a
   labelled copy on a dashed plate ("Copy · crossing A switched": it falls open) → back to "Your
   rope" → the marked-crossing question in words (switching A is what "which crossing unties it"
   items ask) → the three moves → the rope's own solution (a knot remains) → Try on easy ropes, then
   one untie item, whose tip explains the marks → Go (RV-play-nav-knots). Wording rules (CLAUDE.md
   2, 12): about the task, never the person; no IQ or "mastered"; the bridge carries its limitation. */
(function (PX) {
  'use strict';

  PX.ex.learn('knots', {
    goal: 'Pull both ends in your mind: does a knot remain?',
    goals: {
      pull: 'Pull both ends of the rope: does a knot remain?',
      untie: 'Which marked crossing, switched, lets the rope fall open?',
      tie: 'Which marked crossing, switched, ties a knot?',
      link: 'Are the two loops linked, or could you pull them apart?',
      ring: 'Pull both ends of the rope: does it stay caught on the ring, or come free?', // v1.3 (P3-K)
      rings: 'Three rings: which one, cut, lets the other two fall apart?',
    },
    parts: [
      { id: 'rope', label: 'Rope', text: 'One rope. Both ends run off the plate and are pulled apart. It is perfectly slippery and cannot pass through itself.' },
      { id: 'gap', label: 'Crossing', text: 'Where two strands cross, the gap shows which one is underneath.' },
      { id: 'tags', label: 'Marks A–D', variant: 'untie', text: 'Four crossings carry a letter. Switch one in your mind (the strand underneath goes on top) and pull again.' },
      { id: 'tags-tie', label: 'Marks A–D', variant: 'tie', text: 'This rope falls open as it is. One marked crossing, switched, would tie a real knot.' },
      { id: 'loops', label: 'Two loops', variant: 'link', text: 'Two closed loops, each plain on its own. Linked loops cannot be pulled apart without cutting one.' },
      { id: 'ring', label: 'Ring', variant: 'ring', text: 'A rope runs through a ring that stays put (the thicker, coloured loop). Both ends of the rope are pulled; nothing can pass through anything.' },
      { id: 'rings', label: 'Rings A–C', variant: 'rings', text: 'Three closed rings, each plain on its own and each with a letter. Cut one in your mind: do the other two fall apart?' },
      { id: 'answer', label: 'Answer', text: 'Tap Knot or No knot (Linked or Apart, Caught or Free), or press 1 or 2. For the marks, tap a letter (on the rope or below it) or press 1–4.' },
    ],
    // Easiest level; each seed's kind is tested (tests/node/knots.test.mjs), and each one's show me
    // plays to the end. The player's Watch takes the first one of the item's variant: for pull a
    // knot, so the demo can show the minimal pair (one crossing switched, the rope falls open).
    demo: [
      { params: { rope: 0, spacing: 0, variant: 'pull' }, seed: 2, kind: 'knot' },
      { params: { rope: 0, spacing: 0, variant: 'pull' }, seed: 1, kind: 'no-knot' },
      { params: { rope: 0, spacing: 0, variant: 'untie' }, seed: 2, kind: 'untie' },
      { params: { rope: 0, spacing: 0, variant: 'tie' }, seed: 1, kind: 'tie' },
      { params: { rope: 0, spacing: 0, variant: 'link' }, seed: 2, kind: 'linked' },
      { params: { rope: 0, spacing: 0, variant: 'link' }, seed: 9, kind: 'apart' },
      // v1.3 (P3-K): a rope that winds twice round its ring (one loop slides off first), and one that comes free in
      // three moves
      { params: { rope: 0, spacing: 0, variant: 'ring' }, seed: 3, kind: 'caught' },
      { params: { rope: 0, spacing: 0, variant: 'ring' }, seed: 7, kind: 'free' },
      // three rings: B holds the other two, and no slide-off shows until B is cut (two slide-offs then part A and C)
      { params: { rope: 0, spacing: 0, variant: 'rings' }, seed: 4, kind: 'rings' },
    ],
    // v1.2 (W3-exfix, fresh-player test g3: Try 1 looked much harder than the demo): Try 1 is a fixed item at the
    // demo's level that is no harder than it: a knot whose show me takes one move (a loop slides off), its rope as
    // long and as spread as the demo's (tests/node/knots.test.mjs measures both). Drawn at random it was most often
    // a rope that falls open, since Try prefers another answer than the demo's, and at 5 crossings those take four
    // moves.
    practice: [
      { params: { rope: 0, spacing: 0, variant: 'pull' }, seed: 310 },
      { rope: 1, spacing: 0, variant: 'pull' },
      { rope: 0, spacing: 0, variant: 'untie' },
    ],
    // The player shows the first tip whose trigger fits (Try shows one every time): the format tips
    // come first, so a marked-crossing item gets the line that explains the marks.
    tips: [
      { id: 'untie', when: { variant: 'untie' }, text: 'Four crossings carry a letter. Switch one in your mind (the strand underneath goes on top) and pull: exactly one lets the rope fall open.' },
      { id: 'tie', when: { variant: 'tie' }, text: 'This rope falls open as it is. Switch each marked crossing in your mind and pull: exactly one leaves a knot that holds.' },
      { id: 'link', when: { variant: 'link' }, text: 'Slide off what you can. If one loop still goes over and under the other in a way nothing undoes, they are linked.' },
      { id: 'ring', when: { variant: 'ring' }, text: 'The ring stays put; the rope slides. Take off what you can: if the rope still winds round the ring in a way nothing undoes, it is caught.' },
      { id: 'rings', when: { variant: 'rings' }, text: 'Take the rings two at a time and leave the third out of the picture: the two that come apart on their own are held together only by the ring you left out.' },
      { id: 'slide-off', when: { variant: 'pull' }, text: 'A loop that lies on top at both of its crossings slides off, and a curl untwists. Take off what you can: if nothing is left, there is no knot.' },
      { id: 'slippery', when: { variant: 'pull', dim: 'rope', levels: [0, 1] }, text: 'The rope is perfectly slippery and cannot pass through itself: real ropes can jam, these cannot.' },
      { id: 'slide-over', when: { dim: 'rope', levels: [4, 6, 7, 8, 9] }, text: 'Nothing comes off at first? Slide a strand over a crossing (a slide-over); then a loop may come off.' },
      { id: 'tight', when: { dim: 'spacing', levels: [2] }, text: 'The strands run close here. Follow one strand with your eyes, crossing by crossing.' },
    ],
    // Strategy cards (R2 §7.5). Picturing: animation and imagined epistemic actions are how knot
    // diagrams are reasoned with (De Toffoli & Giardino 2014; de Koning et al. 2019). Step by step:
    // Reidemeister moves; the last line is the reduced-alternating theorem (Kauffman, Murasugi,
    // Thistlethwaite 1987), so it is true. Curve tracing slows when strands run close (Jolicoeur &
    // Ingleton 1991; Jeurissen et al. 2016): hence when to switch.
    strategies: [
      {
        id: 'imagery', title: 'Picture the pull',
        text: 'Hold one end still and pull the other in your mind. Watch which loops slide off and which ones tighten.',
        steps: [
          'Start at one end and let the rope run through your fingers.',
          'Where a loop lies on top of another strand, let it slide off.',
          'What is left when the rope is tight: a straight rope (no knot), or a knot that holds.',
        ],
        when: 'Quick on short ropes with few crossings.',
      },
      {
        id: 'analytic', title: 'Trace and remove',
        text: 'Take the rope apart move by move, as the Show me does.',
        steps: [
          'Untwist curls: a loop that crosses only itself comes out.',
          'Slide off a loop where the same strand is on top at both of its crossings.',
          'Stuck? Slide a strand over a crossing, then look for a loop to remove again.',
          'Nothing left: no knot. Once nothing more comes off, a rope that goes over, under, over all the way round is a knot.',
        ],
        when: 'Steady on long or crowded ropes.',
      },
      {
        id: 'switch', title: 'When to switch',
        text: 'Neither way is always better. Picture first; trace when the picture blurs.',
        steps: [
          'If the strands run close or you lose track of a strand, switch to tracing move by move.',
          'If tracing gets long, step back and picture the whole rope pulled tight.',
          'Counting crossings tells you nothing: a knot and a plain rope of the same shape are both here.',
        ],
        when: 'After two misses in a row, try the other way on the next item.',
      },
    ],
    captions: {
      gap: 'The gap shows which strand is underneath.',
      pair: 'A copy of your rope with crossing A switched. Same shape: only the crossings decide.',
      copyNone: 'Nothing is left: the copy falls open. Switching A unties your rope.',
      backToRope: 'Back to your rope, every crossing as it was drawn.',
      marks: 'Items with letters A–D ask exactly this: which crossing, switched, lets the rope fall open? Here it would be A.',
      labelYours: 'Your rope',
      labelCopy: 'Copy · crossing A switched',
      curl: 'A curl: untwist it.',
      slide: 'This loop lies on top: lift it off.',
      slideUnder: 'This loop lies underneath: drop it out.',
      over: 'Slide this strand over the crossing.',
      under: 'Slide this strand under the crossing.',
      none: 'Nothing is left: the rope falls open. No knot.',
      knot: 'Over, under, over all the way round: nothing can slide off. A knot remains.',
      knotCore: 'Not all of these crossings can come out: a knot remains.',
      brokenRope: 'The rest takes more moves of the same three kinds: in the end the rope falls open.',
      brokenLoops: 'The rest takes more moves of the same three kinds: in the end the loops come apart.',
      switchKey: 'Switch crossing {tag}.',
      unties: 'Switched at {tag}, the rope falls open.',
      ties: 'Switched at {tag}, a knot holds.',
      stays: 'Switched at {tag}, the rope {what}.',
      apart: 'No crossing joins the loops now: lift one off and they come apart.',
      linked: 'The loops wind round each other {lk}: they cannot come apart.',
      linkedZero: 'They wind round each other and back, yet no move frees them: they are linked.',
      moves: 'Untwist a curl, slide off a loop on top, slide over a crossing: the three moves.',
      tagsIntro: 'Four crossings carry a letter.',
      loopsIntro: 'Two closed loops, each plain on its own.',
      // v1.3 (P3-K): the rope through a ring
      ringIntro: 'A rope through a ring that stays put. Pull both ends: does the rope come free?',
      ringFree: 'No crossing joins the rope and the ring now: the ring lifts off. The rope is free.',
      ringCaught: 'The rope winds round the ring {lk}: it cannot come free.',
      ringCaughtZero: 'The rope winds round the ring and back, yet no move frees it: it is caught.',
      brokenRing: 'The rest takes more moves of the same three kinds: in the end the rope comes free of the ring.',
      // v1.3 (P3-K): three rings
      ringsIntro: 'Three rings, each plain on its own. Cut one in your mind: which cut lets the other two fall apart?',
      ringsCut: 'Cut ring {r}: only the other two are left.',
      ringsApart: 'Nothing holds {a} and {b} together now: they come apart.',
      brokenRings: 'The rest takes more moves of the same three kinds: in the end the two rings come apart.',
      ringsHold: 'Cut {r} instead: {a} and {b} still wind round each other {lk}, so they hold.',
      ringsHoldZero: 'Cut {r} instead: {a} and {b} still hold each other.',
    },
    bridge: 'Following a rope through its crossings and picturing it pulled tight is part of sailing, climbing and surgical knot tying. People who score higher on spatial tests learn to tie knots a little more easily. Practising knot diagrams has not been shown to improve knot tying or anything else.',
  });
})(window.PX);
