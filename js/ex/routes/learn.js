/* EX-23 Routes: tutorial data (pure, data only; ARCHITECTURE.md §2, EXERCISE-GUIDE.md §7; design: docs/research/
   v1.3/R3-new-exercises.md §3.4). The teaching template (CONTRACT-v1.2 D): the rules card, a Watch (the shortest route
   lights up, a barrier drops onto it, the route goes round past a letter), the "From both ends" card before Try 1, Try 1
   on the smallest map with the route's first block drawn (assist), Try 2 on the smallest map, Try 3 three wires (the
   starter band, which the first scored items come from). demo[].kind and every seed are checked in
   tests/node/routes.test.mjs.
   Strategy cards (R3 §3.4, the bet `strategy`): growing a route from both ends is bidirectional search, the way route
   planners cut the streets they look at; ruling out walled-off regions first is the "exploration then guidance" split
   seen in maze solvers' eye and mouse records (Zhao & Marquez 2013, abstract via R3 §3.1); following a wire slowly at
   its crossings follows the curve-tracing findings that tracing is serial and slows where other curves run close
   (Jolicoeur and colleagues, via R3 §3.1).
   Wording rules (CLAUDE.md 2): about the task, never the person; no IQ or "mastered"; the bridge says what has not been
   tested, with McGrew's caveat about real-world navigation (R3 §3.1). */
(function (PX) {
  'use strict';

  PX.ex.learn('routes', {
    goal: 'The shortest route from the dot to the flag passes one of the letters. Which one?',
    // the item's own task (its form) picks the line: wires on the starter levels, street maps above them
    goals: {
      route: 'The shortest route from the dot to the flag passes one of the letters. Which one?',
      trace: 'Follow the wire with the ringed number to its end. Which letter does it reach?',
    },
    parts: [
      { id: 'map', label: 'Map', text: 'Streets seen from above. A route runs along the streets, from crossing to crossing.' },
      { id: 'barriers', label: 'Barriers', text: 'Thick bars across a street close it: no route passes a barrier.' },
      { id: 'ends', label: 'Dot and flag', text: 'The route starts at the dot and ends at the flag. The shortest route uses the fewest blocks.' },
      { id: 'letters', label: 'Letters', text: 'Four letters stand on streets. Exactly one of them is on the shortest route; every other route past a letter is longer.' },
      { id: 'wires', label: 'Wires', text: 'On the first levels, wires run from numbers on the left to letters on the right, crossing each other. Follow the ringed number\'s wire to its letter.' },
      { id: 'near', label: 'Near misses', text: 'Higher levels add near misses: on maps, wrong letters on routes only two blocks longer than the shortest; on wires, crossings at a shallow angle, where another wire nearly carries the line on.' },
      { id: 'answer', label: 'Answer', text: 'Tap a letter on the map or below it, or press its key.' },
    ],
    rules: [
      { text: 'Streets from above. Barriers close some of them.', fig: 'map' },
      { text: 'Find the shortest route from the dot to the flag along open streets.', fig: 'route' },
      { text: 'It passes one of the letters: pick that letter.', fig: 'letters' },
      { text: 'Some items are wires: follow one from its number to its letter.', fig: 'wires' },
    ],
    strategyFirst: 'analytic',
    // The Watch: the smallest map; the view finds a barrier that, taken away, lets the route miss the key
    // (lib.demoDrop), shows the route without it, drops it in, and the route goes round past the key.
    demo: [
      { params: { field: 2, traps: 0 }, seed: 15, kind: 'route' },
    ],
    // Try 1 the smallest map with the route's first block drawn; Try 2 the smallest map with a near miss; Try 3 three
    // wires. Seeds fixed so the answer's letter varies (the test checks it).
    practice: [
      { params: { field: 2, traps: 0 }, seed: 31, assist: { first: true } },
      { params: { field: 2, traps: 1 }, seed: 29, tip: 'near' },
      { params: { field: 0, traps: 0 }, seed: 2, tip: 'wires' },
    ],
    tips: [
      { id: 'wires', when: { dim: 'field', levels: [0, 1] }, text: 'Follow the ringed wire from its number, slowly at each crossing: a wire always carries on smoothly, so keep to the line that continues its curve.' },
      { id: 'near', when: { dim: 'field', levels: [2] }, text: 'Every letter may look as if it lies on the way. Find where the barriers leave a way through, then check which letter that way passes.' },
      { id: 'detour', when: { dim: 'field', levels: [3, 4, 5] }, text: 'Barriers can bend the shortest route away from the flag. Find the way round them first; when two ways look close, count their blocks.' },
      { id: 'big', when: { dim: 'field', levels: [6, 7] }, text: 'A big map: first rule out the streets the barriers wall off, then grow the route from both ends until they meet.' },
      { id: 'nearmiss', when: { dim: 'traps', levels: [1, 2] }, text: 'Near misses now: a wrong letter may sit on a route only two blocks longer, and a wire may cross another at a shallow angle. Where two answers look close, count the blocks, or follow the wire slowly through that crossing.' },
    ],
    strategies: [
      {
        id: 'analytic', title: 'From both ends',
        text: 'Grow the route a block at a time from the dot and from the flag, along open streets, until the two meet. Where they meet is on the shortest route.',
        steps: [
          'From the dot, follow the open streets towards the flag, a block at a time.',
          'Do the same from the flag back towards the dot.',
          'Where the two meet, the route is complete: see which letter it passes.',
        ],
        when: 'Steady on any map, and the way to start.',
      },
      {
        id: 'imagery', title: 'Rule out',
        text: 'Before counting, look over the whole map: cross off the streets the barriers wall off and the letters that lie behind them. The way through is what is left.',
        steps: [
          'Find the barriers that cut across the way to the flag.',
          'Cross off letters that only a long way round could reach.',
          'Check the letters that are left: which one is on the way through?',
        ],
        when: 'Quick on big maps with many barriers.',
      },
      {
        id: 'switch', title: 'When to switch',
        text: 'Ruling out is quick but can miss a gap; growing from both ends is slow but sure. Rule out first, then grow the route through what is left.',
        steps: [
          'If one way through stands out, check it by growing it from both ends.',
          'If two ways look about as long, count the blocks of each: the shorter one wins.',
          'On wires: follow slowly at the crossings; speed comes once the crossings read easily.',
        ],
        when: 'After two misses in a row, try the other way on the next item.',
      },
    ],
    captions: {
      // the Watch
      route0: 'The shortest route from the dot to the flag: {n} blocks along open streets.',
      drop: 'Now a barrier closes a street on that route.',
      reroute: 'The shortest route goes another way: {n} blocks, past letter {L}.',
      letters: 'Which letter does the shortest route pass? Letter {L}.',
      // show me on a map
      grow: 'Grow the route from the dot and from the flag, a block at a time, until they meet.',
      every: 'Every shortest route ({n} blocks) passes {L}.',
      corridor: 'All the shortest routes: they all squeeze through {L}.',
      notThis: 'Through {L} the best route is {n} blocks: {k} more.',
      // show me on wires
      follow: 'Follow wire {w} from its number, slowly at each crossing.',
      smooth: 'At each crossing the wire carries on smoothly.',
      ends: 'Wire {w} ends at {L}.',
      otherWire: '{L} is where wire {v} ends.',
      // the item
      assist: 'The route\'s first block is drawn for you.',
      askRoute: 'Which letter does the shortest route pass?',
      askWire: 'Where does wire {w} end?',
    },
    checkin: { whole: 'I looked over the map and ruled out what is walled off', parts: 'I grew the route block by block', unsure: 'Not sure, or both' },
    bridge: 'Finding the quickest way on a transit or street map, reading an evacuation plan and tracing a cable behind a desk all ask you to scan a busy field for a way through. Routes bets that named methods, growing a route from both ends and ruling out what is walled off, carry over better than practice alone. Whether practice here changes route finding outdoors has not been tested, and it is not yet known whether this ability relates to finding your way in real places.',
    minutes: 2,
  });
})(window.PX);
