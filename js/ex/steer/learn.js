/* EX-21 Steer (experimental): tutorial data (pure, data only; ARCHITECTURE.md §2, EXERCISE-GUIDE §7; design:
   docs/research/v1.2/N1-reckon.md §4.3). Watch–Try–Go: goal and labelled parts → demo (the view steers to the flag:
   a turn towards it, a straight walk, Here, then the path from above) → Try: three flags at the widest limit, the
   third on sparser dots (not logged) → an easy scored start. Captions are read by js/ex/reckon/view.js (make('steer')):
   this file's first, then Reckon's for the words both share (Here, the map's start, Experimental, Hide the map); the
   tests check that every key the view and the kit ask for is found.
   Fresh-player runs g7 and g8 (10 Dec): Try 1 keeps the flag in view while you steer (ctx.assist = { flag: true }), so
   it shows how far the pad takes you before the flag hides as in every other item; the Watch walks in a step of its
   own, its captions over the sky; a line under Here says why it waits. Wording rules (CLAUDE.md 2, 12): about the task,
   never the person; no IQ or "mastered"; no promise of real-world gains. */
(function (PX) {
  'use strict';

  PX.ex.learn('steer', {
    goal: 'Look at the flag, then steer to where it stood with nothing to steer by, and stop there.',
    parts: [
      { id: 'flag', label: 'Flag', text: 'A flag stands on an empty plain for one second, then disappears. Note how far off it stands and to which side.' },
      { id: 'pad', label: 'Steering pad', text: 'Drag up on the pad to walk forward, left or right to turn; let go and you slow to a stop. Keys: ↑ walks, ← and → turn. The pad wakes up once the flag has gone.' },
      { id: 'ground', label: 'Ground', text: 'Its dots slide past as you move and fade after a moment, so none of them marks the spot. Your top speed changes from item to item, so judge the distance by how much ground slides past, not by counting seconds.' },
      { id: 'here', label: 'Here', text: 'Stop where you think the flag stood and tap Here (Enter). The flag comes back, with rings round it at the limit and at twice and three times it.' },
      { id: 'comfort', label: 'Comfort', text: 'The view moves while you steer. Pause, or stop the session, if it makes you feel unwell. Gentle motion, in Settings, slows it and adds a still dot to look at.' },
    ],
    // the one-time notice before the first item outside Watch, Try, Go (as Reckon's; the player shows it once)
    motionNotice: 'The view moves while you steer. If you feel unwell, pause or stop. Gentle motion is in Settings.',
    // dense dots, 25 %: seed 47 puts the flag 4.18 m away, 20° to the right
    demo: [
      { params: { ground: 0, tolerance: 0 }, seed: 47, kind: 'right' },
    ],
    // Try 1: the flag stays in view (the assist), a calibration of the pad; Try 2 and 3 hide it after a second
    practice: [
      { params: { ground: 0, tolerance: 0 }, assist: { flag: true }, tip: 'calibrate' },
      { ground: 0, tolerance: 0 },
      { ground: 1, tolerance: 0 },
    ],
    // The player shows the first tip whose `when` fits the item.
    tips: [
      { id: 'flag', when: { dim: 'tolerance', levels: [0] }, text: 'Note how far off the flag stands and to which side, then steer there: up on the pad walks, sideways turns. The dots sliding past show how far you have come.' },
      // Try 1's own tip (its practice entry names it): the flag stays in view
      { id: 'calibrate', when: { dim: 'tolerance', levels: [0] }, text: 'This time the flag stays in view: hold the pad up and watch how fast it comes closer, then stop on it. Next, it hides after a second, as in real items.' },
      { id: 'fifth', when: { dim: 'tolerance', levels: [1] }, text: 'Within a fifth of the flag\'s distance now: slow down as you come near, and stop on the spot.' },
      { id: 'tight', when: { dim: 'tolerance', levels: [2, 3] }, text: 'Tighter now (15 %, then 10 % of the distance): turn first, then walk straight, and let go a little before the spot, as the lag carries you on.' },
      { id: 'medium', when: { dim: 'ground', levels: [1] }, text: 'Fewer dots now. They still slide past at your speed.' },
      { id: 'sparse', when: { dim: 'ground', levels: [2] }, text: 'Few dots now: watch the ones near the bottom of the view, they move fastest.' },
    ],
    // Ways to do the task, not proven methods. The habit card's `when` says what one lab study found with a version of
    // this task (Noel et al. 2020: feedback rings after each stop made the overshoot smaller; note N1 §4.3).
    strategies: [
      {
        id: 'turnwalk', title: 'Turn first, then walk',
        text: 'Split the way into a turn and a straight walk, so each has only one thing to judge.',
        steps: [
          'While the flag shows, note its side and how far it is from straight ahead.',
          'Turn towards it until it would be straight ahead.',
          'Then walk straight on and stop where it stood.',
        ],
        when: 'Simple and steady: most of the error is then in the distance alone.',
      },
      {
        id: 'flow', title: 'Measure the way by the ground',
        text: 'Turn the distance into ground: how much has to slide past before you are there.',
        steps: [
          'Picture the flag\'s distance as a number of strides or car lengths.',
          'As you walk, count the ground sliding past under you in the same units.',
          'Stop when the count reaches the flag.',
        ],
        when: 'Your top speed changes from item to item, so the ground is the only true measure.',
      },
      {
        id: 'habit', title: 'Correct your habit',
        text: 'Read the note after each item: past the flag or short of it, left or right.',
        steps: [
          'If you keep stopping past the flag, let go a little earlier.',
          'If you keep stopping short, go on a little longer.',
          'If you drift to one side, turn a little more or less before you walk.',
        ],
        when: 'In one lab study of this task, people first stopped past the target; rings like these after each stop made that gap smaller.',
      },
    ],
    captions: {
      // the item (shared kit keys: the hint line under the controls)
      hintTouch: 'Drag on the pad: up walks, left and right turn. Let go to slow down.',
      hintKeys: '↑ walks, ← → turn, Enter: Here.',
      hintKeysWalk: '',
      // under Here while it waits for a walk
      hereFirst: 'Steer first: drag the pad or use the arrow keys, then Here.',
      // the pause and void notes (the flag's second is the stimulus)
      voidPaused: 'The view was paused while the flag showed, so this answer will not count.',
      voidTurned: 'The screen changed shape while the flag showed, so this answer will not count.',
      voidTurnedAnswer: 'The screen changed shape while you steered, so this answer will not count.',
      voidStutter: 'The view froze while the flag showed, so this answer will not count.',
      describeSteer: 'A first-person view of an empty plain: a flag shows for a second, then disappears. Steer to where it stood with the up arrow (walk) and the left and right arrows (turn), and press Enter where you think it is.',
      // phases
      // the ready moment before the flag (fresh-player run g9): the plain alone, a cue over the sky
      phaseSteerReady: 'Look ahead: the flag shows in a moment, for one second.',
      readySteer: 'Look ahead',
      phaseSteerLook: 'Look: the flag marks where to go. It disappears in a moment.',
      phaseSteer: 'Steer to where the flag stood: drag on the pad (up walks, left and right turn), then Here.',
      // Try 1 (the assist): the flag stays
      phaseSteerAssist: 'Practice: the flag stays in view this time. Steer onto it and tap Here, and see how far the pad takes you.',
      describeSteerAssist: 'In this practice item the flag stays in view while you steer.',
      phaseRevealSteer: 'The flag is back where it stood, with rings at the limit and at twice and three times it.',
      phaseDemo: 'Watch the demo: it steers to this flag. Then it is your turn.',
      pad: 'Steering pad',
      padLabel: 'Steering pad: drag up to walk forward, left or right to turn; let go to slow down',
      // after the answer
      steerRight: '{err} m from the flag: within {pct} % of its distance ({lim} m)',
      steerWrong: '{err} m from the flag: more than {pct} % of its distance ({lim} m)',
      steerWas: 'The flag was {d} m away, {deg}° to your {side} at the start. You stopped {over} and {side2}.',
      steerPast: '{m} m past it',
      steerShort: '{m} m short of it',
      steerOnLine: 'on the line to it',
      steerLeft: '{m} m to its left',
      steerRightOf: '{m} m to its right',
      legendSteer: 'The rings round the flag: the inner one is the limit, each next one as far again.',
      // show me: the steering from above
      mapSteerAll: 'From above: the start, the flag in its limit circle ({lim} m), your path and where you stopped.',
      mapRing: 'flag',
      // the demo
      demoSteerLook: 'A flag shows for a second. Note how far off it stands and to which side.',
      demoSteerGone: 'Then it disappears. Nothing out there marks the spot.',
      demoSteerTurn: 'Turn towards it: about {deg}° to the {side}. On the pad, drag sideways (keys ← →).',
      demoSteerWalk: 'Then walk: hold the pad up (key ↑). The dots slide past faster the faster you go. The flag was {d} m away: stop when its spot would be under you.',
      demoSteerHere: 'Stop where you think it stood and tap Here (Enter).',
      demoSteerMap: 'From above: the start, the flag in its limit circle ({lim} m), and the way the demo steered.',
    },
    bridge: 'Hikers who cut across to a spot they glimpsed, or swimmers heading for a buoy they saw from the shore, steer to a remembered place in much the same way. Practising here improves this task; whether it helps real wayfinding has not been tested in any study we found, and walking adds body senses that a screen cannot give.',
  });
})(window.PX);
