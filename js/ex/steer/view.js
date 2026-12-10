/* EX-21 Steer (experimental): view. Reckon's view over Steer's items (js/ex/reckon/view.js, make('steer'); the lead's
   decision of 10 Dec 2026: a thin exercise over Reckon's code): the flag for target.ms, then the pad (drag up to walk,
   sideways to turn; ↑ ← →) under item.control's velocity law, Here, the flag back with rings at τ·d, 2τ·d and 3τ·d,
   your path from above (show me), and a demo that steers to the flag. Captions: js/ex/steer/learn.js first, then
   Reckon's for the words both share; styles: css/ex/steer.css (and the kit's, css/ex/homing.css). */
(function (PX) {
  'use strict';

  var R = PX.ex.view('reckon');
  if (!R || typeof R.make !== 'function') throw new Error('Steer\'s view needs Reckon\'s (js/ex/reckon/view.js) loaded first');
  PX.ex.view('steer', R.make('steer'));
})(window.PX);
