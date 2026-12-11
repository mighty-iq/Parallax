/* PR-0 Word Links (probe, the non-spatial control; pure; ARCHITECTURE.md §5, PLAN.md §4 and §6,
   research/B-tasks.md §14b, research/A-evidence.md §7).

   Verbal analogies "A is to B as C is to ?" with four word options. The control probe estimates the
   gains that are not spatial: familiarity with testing (retest gains are about +0.33 SD at the second
   test and +0.50 by the third, figural and verbal alike; Scharfen et al. 2018) and motivation. Spatial
   probe change is judged against it, never against zero.

   Items come from an original, hand-written table of word relations in plain everyday English
   (TABLE below; nothing is copied from published tests). Each relation lists pairs "A B" (A stands
   in the relation to B), grouped by ';' into families of similar pairs. "B/x/y" lists the other
   answers that are also right for A (they are never used as foils for A). A leading '*' marks a
   pair with a less common word. Opposites are symmetric.

   Difficulty (LLTM, additive): relation tier (concrete → functional → abstract); word familiarity
   (both pairs common → one less common → both less common); foil closeness:
     loose  every foil is a word linked to C (or, failing that, to A or B) by another relation, and
            none is the kind of word the relation produces (only the key fits the pattern);
     mixed  two foils linked to C by other relations + one word of the relation's answer kind from
            another family (e.g. a young animal of a different kind);
     close  two foils linked to C + one answer-kind word from the same family (the nearest miss).
   Shortcut-proofing (checked by the tests per relation and per level): every item has at least two
   foils linked to C in the table as often as the key, so "the option most associated with C" is a tie.
   Version 2 (v1.3; review RV-items-1.3 H2: letter and length cues beat the bound inside relations):
   - a C:key pair whose spelling gives the key away is never C:key (salientPair: duck:duckling,
     silk:silkworm, baker:bakery, or a letter pair or first or last letter only the key shares with C);
   - the C:key pair is drawn uniformly over the tier's usable pairs (no relation-first draw, so a
     relation with one usable pair no longer fills a sixth of its level); "comes from" and "measure of"
     are no longer asked about (one usable pair left, and four common ones with long keys);
   - the foil set is balanced on fourteen letter and length cues (CUES and likeness): per item each cue
     draws a target place for the key, read through the relation's calibrated weights (TGT_W) for the
     length cues and C's letters, up to SETS foil sets are scored and the best kept, and when the pair
     misses its primary targets up to PAIRS pairs of the same relation are tried;
   - stemKey (the relation, C and the key) lets the Check's repeat guard keep a question from coming
     back inside a check and, at the same settings, across a player's recent checks.
   Pool-limited and reported (DECISIONS): sounds are the shortest words in most "sound of" items' pools,
   so "the shortest option" finds the key on about 40 % of them (35 % is the bound); word-class cues
   (vowels, how many partners a word has in the table) and a learned word-role prior are reported.

   Item (JSON): { ex: 'wordlinks', seed, params, key, relation, a, b, c, options: [4 words], kinds }
     key = index of the right option; kinds[i] = 'key' | 'linked' | 'family' | 'near' | 'stem'.
   validate (from the table, not the generator's bookkeeping): A:B and C:key are pairs of the
   relation; no foil stands in the relation to C (alternatives and symmetry included); no option
   repeats A, B or C; the options are distinct; A:B and C:key occur in no other relation; at least
   two foils are linked to C. */
(function (PX) {
  'use strict';

  // [id, label, tier, symmetric, question phrase]
  var RELATIONS = [
    ['young', 'young of', 0, false], ['sound', 'sound of', 0, false], ['part', 'part of', 0, false],
    ['material', 'made of', 0, false], ['home', 'home of', 0, false], ['source', 'comes from', 0, false],
    ['tool', 'tool for', 1, false], ['kind', 'kind of', 1, false], ['action', 'action of', 1, false],
    ['place', 'place of work', 1, false],
    ['opposite', 'opposite of', 2, true], ['degree', 'degree of', 2, false], ['measure', 'measure of', 2, false],
    ['symbol', 'symbol of', 2, false],
    // Links only (tier −1: never the relation of an item): everyday qualities of things. They tie
    // adjectives to things, so abstract items keep foils linked to C from more than one relation.
    ['property', 'quality of', -1, false], ['with', 'goes with', -1, false],
  ];

  var TABLE = {};
  // A is the young of B's adult: "cow calf" = a calf is a young cow (read: cow → its young).
  TABLE.young =
    'cow calf, horse foal/colt/filly, sheep lamb, pig piglet, goat kid, dog puppy/pup, cat kitten; ' +
    'lion cub, bear cub, fox cub/kit, wolf cub/pup, tiger cub, deer fawn/calf, elephant calf, *whale calf, *kangaroo joey, *seal pup; ' +
    'hen chick, duck duckling/chick, *goose gosling/chick, *swan cygnet/chick, *owl owlet/chick, *eagle eaglet/chick; ' +
    'frog tadpole, butterfly caterpillar/larva, *hare leveret, *eel elver';
  // The sound that A makes.
  TABLE.sound =
    'cow moo, dog bark/woof/growl/howl/yelp/whine, cat meow/miaow/purr/hiss, pig grunt/oink/squeal, sheep baa/bleat, ' +
    'horse neigh/whinny/snort, duck quack, hen cluck/cackle, *donkey bray, *goose honk/hiss, *rooster crow, *goat bleat/baa; ' +
    'lion roar/growl, wolf howl/growl, snake hiss/rattle, bee buzz/hum, owl hoot/screech, frog croak/ribbit, mouse squeak, ' +
    '*crow caw, *elephant trumpet, bear growl/roar, *seal bark, *dove coo; ' +
    'bell ring/chime/toll/peal/ding, clock tick/chime, *tyre screech/squeal, drum beat/bang/boom/roll/thump, ' +
    'horn honk/toot/beep/blare/hoot, *thunder rumble/boom/crash/clap/roll, *kettle whistle/hiss';
  // A is a part (or a member) of B.
  TABLE.part =
    'finger hand, thumb hand, palm hand, toe foot, heel foot/shoe/sock, *sole foot/shoe/boot, eyelid eye/face, ' +
    '*pupil eye/face, *iris eye/face, *knuckle finger/hand, nail finger/toe/hand/foot; ' +
    'petal flower/blossom/bloom, bark tree/trunk, twig branch/tree/bush, needle pine/tree/compass, beak bird, feather bird/wing, ' +
    'fin fish/shark/whale/dolphin, gill fish/shark/tadpole, *mane horse/lion, *tusk elephant/walrus/boar, yolk egg; ' +
    'pane window/door/greenhouse, rung ladder, nib pen, bristle brush/broom/toothbrush, key piano/keyboard, ' +
    'tyre wheel/car/bike/bicycle/bus/lorry/truck/van, chapter book/novel/story, *stanza poem/song/verse, scene play/film/movie/opera; ' +
    'sheep flock/herd, cow herd, wolf pack, lion pride, bee swarm/colony/hive, player team/squad/side, singer choir/band/chorus, ' +
    '*goose gaggle/flock, *whale pod/school, grape bunch/cluster/vine, soldier army/regiment/troop/unit, *star constellation/galaxy/cluster';
  // A is made of B.
  TABLE.material =
    'candle wax, tyre rubber, window glass/wood, mirror glass, wallet leather/cotton, brick clay, paper wood/pulp, ' +
    'newspaper paper, book paper, eraser rubber, *hourglass sand/glass, *jeans denim/cotton, pencil wood/graphite/lead, sweater wool/cotton/cashmere, horseshoe iron/steel/metal; ' +
    'bread flour/dough/wheat/grain, cheese milk/cream, butter milk/cream, yoghurt milk, omelette egg/eggs/milk/butter/cheese, ' +
    'chips potato/potatoes/corn, popcorn corn/maize, cider apple/apples, wine grape/grapes, raisin grape, *prune plum, *tofu soy/soya/soybean/soybeans; ' +
    'snowman snow/ice, igloo ice/snow, sandcastle sand, web silk, *honeycomb wax, glass sand, ice water, *steam water/vapour';
  // A lives in B.
  TABLE.home =
    'bee hive, dog kennel, horse stable/barn, pig sty/pigsty, hen coop/henhouse/nest/barn, spider web, rabbit burrow/warren/hutch, ' +
    'mole burrow/tunnel, ant anthill/nest/colony, wasp nest, snail shell, goldfish bowl/tank/pond; ' +
    'fox den/earth/burrow/lair, bear den/cave/lair, lion den/lair, wolf den/lair, bat cave/roost, *beaver lodge/dam, *eagle eyrie/nest, ' +
    '*otter holt, *badger sett/burrow, *squirrel drey/nest; ' +
    'king palace/castle, queen palace/castle, *monk monastery/abbey, *nun convent/abbey, *hermit cave/hut';
  // A comes from B.
  TABLE.source =
    'honey bee, milk cow/goat/sheep/cattle/buffalo, wool sheep/lamb/goat/llama/alpaca, *silk silkworm/caterpillar/moth/worm, ' +
    '*pearl oyster/clam/mussel, bacon pig/hog, ham pig/hog, beef cow/bull/cattle/ox, pork pig/hog, *mutton sheep, *venison deer, *ivory elephant/walrus/tusk; ' +
    '*acorn oak/tree, *pinecone pine/tree, flour wheat/grain/corn, sugar cane/beet/sugarcane, *rubber tree/sap, ' +
    'chocolate cocoa/cacao/bean/beans, coffee bean/beans';
  // A is used to B.
  TABLE.tool =
    'knife cut/slice/chop/carve/peel/spread/stab/trim/split/shave/shape/chip, scissors cut/trim/snip/slice, saw cut/trim, ' +
    'axe chop/cut/split/fell/carve/shape, razor shave/cut/trim, lawnmower mow/cut/trim, *chisel carve/cut/shape/chip; ' +
    'broom sweep/brush/clean/scrub, towel dry/wipe/clean/absorb/soak, soap wash/clean/scrub, *sponge wipe/clean/soak/wash/scrub/absorb, ' +
    '*sieve sift/strain/drain, eraser erase/rub/remove/delete, *iron press/smooth; ' +
    'oven bake/roast/cook/heat, kettle boil/heat/pour, stove cook/heat/fry/boil/roast/simmer, fridge chill/cool/store/keep, ' +
    'freezer freeze/chill/store/keep/cool, *ladle serve/scoop/pour/spoon, *funnel pour/channel/fill; ' +
    'pen write/sign/draw/sketch, pencil write/draw/sketch/sign, needle sew/stitch/knit/mend, spade dig/plant, shovel dig/scoop, ' +
    'key unlock/open/lock/start, ladder climb/reach, net catch/fish/trap, glue stick/join/fix/mend/bond, fan cool/blow, ' +
    '*loom weave, *kiln fire/bake/harden, *quill write/draw/sketch/sign';
  // A is a kind of B (the categories never overlap).
  TABLE.kind =
    'oak tree, pine tree, birch tree, willow tree, maple tree, elm tree, palm tree, *yew tree, *beech tree, *cedar tree, ' +
    'rose flower, tulip flower, daisy flower, lily flower, daffodil flower, poppy flower, *iris flower, *orchid flower, *crocus flower, ' +
    'robin bird, sparrow bird, eagle bird, owl bird, crow bird, dove bird, swan bird, parrot bird, penguin bird, *wren bird, *heron bird, ' +
    'salmon fish, trout fish, cod fish, tuna fish, shark fish, herring fish, *sole fish, *haddock fish, *plaice fish, ' +
    'ant insect, beetle insect, wasp insect, moth insect, bee insect, butterfly insect, fly insect, *gnat insect, *earwig insect; ' +
    'apple fruit/tree, pear fruit/tree, plum fruit/tree, cherry fruit/tree, banana fruit, grape fruit, lemon fruit/tree, peach fruit/tree, ' +
    '*apricot fruit/tree, *mango fruit/tree, carrot vegetable, potato vegetable, onion vegetable, cabbage vegetable, leek vegetable, ' +
    'lettuce vegetable, spinach vegetable, *turnip vegetable, *parsnip vegetable; ' +
    'iron metal, copper metal, tin metal, steel metal, *zinc metal, *nickel metal, *aluminium metal, silk fabric/cloth, ' +
    'cotton fabric/cloth, wool fabric/cloth, denim fabric/cloth, *linen fabric/cloth, *velvet fabric/cloth, *satin fabric/cloth, nylon fabric/cloth; ' +
    'violin instrument, drum instrument, flute instrument, trumpet instrument, piano instrument, harp instrument, guitar instrument, ' +
    'cello instrument, *oboe instrument, *tuba instrument, *clarinet instrument';
  // What A typically does.
  TABLE.action =
    'author write, writer write, painter paint/draw, baker bake/cook, singer sing/perform, dancer dance/perform, actor act/perform, ' +
    'teacher teach, builder build, chef cook/bake, tailor sew/stitch/mend, cleaner clean, waiter serve/wait, gardener dig/plant/weed/grow/harvest, ' +
    'farmer grow/plant/harvest/plough; ' +
    'pilot fly, sailor sail/row, driver drive, rower row, swimmer swim, runner run/race/jog, skater skate, jogger jog/run, player play; ' +
    'thief steal/rob/burgle, liar lie, hunter hunt, guard protect/watch, *spy watch, *burglar burgle/steal/rob; ' +
    'spider spin/weave/climb, *beaver gnaw/build/chew, mole dig, kangaroo hop/jump/bound, eagle soar/fly/swoop, snake slither/coil/bite, ' +
    'horse gallop/trot/canter/run/jump, cow graze/chew, sheep graze, squirrel climb/gather/hoard/bury/jump';
  // Where A works.
  TABLE.place =
    'chef kitchen/restaurant/hotel/bakery/café/cafe, baker bakery/kitchen/restaurant/hotel/café/cafe, waiter restaurant/café/cafe/bar/hotel; ' +
    'teacher school/classroom/college, pupil school/classroom, librarian library/school, *curator museum/gallery, scientist laboratory/lab; ' +
    'judge court/courtroom, priest church/chapel/cathedral, banker bank/office, clerk office/bank/court, pharmacist pharmacy/chemist; ' +
    'miner mine/pit, farmer farm/field/greenhouse, gardener garden/park/greenhouse, mechanic garage/workshop, *blacksmith forge/smithy, ' +
    'zookeeper zoo, lifeguard beach/pool; ' +
    'actor stage/theatre/studio/set, pilot cockpit/plane/aircraft/airport, astronaut space/spacecraft/spaceship/rocket, ' +
    'sailor ship/boat/sea, singer stage/studio/theatre, surgeon theatre/hospital, *hairdresser salon';
  // A is the opposite of B (and B of A).
  TABLE.opposite =
    'hot cold/cool, warm cool/cold, wet dry, hard soft/easy, sweet sour/bitter, loud quiet/soft/silent, light dark/heavy, ' +
    'thick thin, rough smooth, bright dark/dim; ' +
    'big small/little, large small/little, tall short, long short, high low, wide narrow, deep shallow, fat thin/slim; ' +
    'up down, in out, top bottom, front back, left right, over under, inside outside, near far, early late, first last, ' +
    'before after, start finish/end, open closed/shut, full empty, push pull, give take/receive, buy sell, win lose, ' +
    'enter exit/leave, arrive leave/depart, remember forget, rise fall/sink/set, float sink; ' +
    'happy sad/unhappy, love hate, friend enemy/foe, rich poor, old young/new, true false, right wrong/left, good bad/evil, ' +
    'clean dirty, safe dangerous, strong weak, fast slow, cheap expensive, polite rude, kind cruel/unkind/mean, wise foolish/stupid, ' +
    'life death, war peace, day night, black white, question answer, success failure, victory defeat, like dislike; ' +
    '*ancient modern, *vertical horizontal, *maximum minimum, *expand shrink/contract, *permanent temporary, *optimist pessimist, ' +
    '*generous mean/stingy/selfish, *humble proud/arrogant, *abundant scarce/rare, *transparent opaque, *ascend descend, ' +
    '*accept refuse/reject/decline, *include exclude, *fertile barren/infertile, *rigid flexible, *genuine fake/false/counterfeit, ' +
    '*praise criticise/blame, *frugal lavish/extravagant/wasteful, *timid bold/brave/confident, *major minor, *visible invisible/hidden, ' +
    '*innocent guilty, *advance retreat, *external internal, *hero villain/coward, *triumph disaster/defeat/failure';
  // B is a stronger degree of A (no chains: no word is the milder end of one pair and the stronger end of another).
  TABLE.degree =
    'warm hot, cool cold, damp wet/soaked/drenched, big huge/enormous/giant/vast/gigantic, small tiny/minute/miniature, ' +
    'bright dazzling/blinding, quiet silent; ' +
    'happy ecstatic/overjoyed/elated/thrilled/delighted, sad miserable/heartbroken/devastated, like love/adore, dislike hate/loathe/detest, ' +
    'tired exhausted, hungry starving/ravenous/famished, angry furious/livid, scared terrified/petrified, interested fascinated/gripped/enthralled; ' +
    'good excellent/great/superb/perfect/brilliant, bad terrible/awful/dreadful/horrible, pretty beautiful/stunning/gorgeous, tasty delicious; ' +
    'breeze gale/storm/hurricane, drizzle downpour/storm/deluge, *pond lake, *hill mountain, *stream river, *mist fog, *village town/city, *cottage mansion/palace; ' +
    'chuckle laugh/guffaw, *simmer boil, *sip gulp/guzzle, *nibble gobble/devour, *glance stare/gaze, *trot gallop, *jog sprint/run/race, ' +
    '*nudge shove/push, *tap bang/hit/thump';
  // A measures B.
  TABLE.measure =
    'clock time/hours, watch time/hours, stopwatch time, *sundial time/hours, *hourglass time; ' +
    'calendar date/days/months/time, *metronome tempo/beat/rhythm/time; ' +
    'ruler length/distance/width/height, *protractor angle/angles, compass direction/bearing/angle/angles, *odometer distance/mileage/miles, ' +
    '*altimeter altitude/height, *pedometer steps/distance; ' +
    'thermometer temperature/heat, scales weight/mass, speedometer speed, barometer pressure, *anemometer wind/windspeed, ' +
    '*hygrometer humidity, *seismograph earthquakes/earthquake/tremors, *ammeter current, *voltmeter voltage';
  // A is a symbol of B.
  TABLE.symbol =
    'dove peace/love, heart love/romance, rose love/romance/beauty, skull death/danger/poison/pirates, ' +
    'crown royalty/king/queen/monarchy/power, ring marriage/engagement/love, scales justice/law/fairness/balance, flag country/nation, ' +
    'medal victory/win/bravery/courage/honour/achievement, trophy victory/win/success/achievement, *laurel victory/glory/honour, ' +
    'horseshoe luck, *clover luck, sword war/battle/power/fighting; ' +
    'owl wisdom/knowledge, lion courage/bravery/strength/pride/power, fox cunning/cleverness/slyness, tortoise patience/slowness, ' +
    '*snail slowness/patience, *cheetah speed, *peacock pride/vanity/beauty, lamb innocence/gentleness, *mule stubbornness, ' +
    '*poppy remembrance/memory/sleep/peace';
  // Less common words paired with well-linked C words, so that hard items keep foils linked to C.
  TABLE.opposite += '; *happy glum/morose/sad/unhappy, *bright gloomy/murky/dark/dim, *win forfeit/lose, *peace strife/war/conflict, ' +
    '*small colossal/huge/enormous/big/large, *hot frigid, *wet arid, *loud hushed, *quiet raucous, *big diminutive, *happy forlorn, *sweet acrid';
  TABLE.symbol += '; *lion valour/valor, *fox guile/craftiness, *dove serenity/tranquillity, *lamb meekness/purity, ' +
    '*horseshoe fortune, *scales impartiality/equity, *owl erudition/learning';
  TABLE.degree += '; *warm sweltering/scorching, *cool frigid/icy/freezing, *big colossal/immense/titanic, *small minuscule/microscopic, ' +
    '*happy euphoric/jubilant, *good exemplary/sublime, *bright radiant/incandescent';
  TABLE.measure += '; *thermometer fever';
  TABLE.material += '; *glass silica, *paper cellulose, *tyre latex, *sundial stone/bronze/brass/metal, *quill feather';
  TABLE.place += '; *chef galley/bistro/brasserie/patisserie, *baker bakehouse/patisserie, *waiter bistro/brasserie, *gardener allotment/nursery/orchard';
  TABLE.tool += '; *needle embroider/darn, *pencil shade/sketch';
  TABLE.action += '; *cow ruminate, *chef sauté/braise/knead, *baker knead, *farmer reap/sow, *gardener prune/sow, *singer croon/serenade';
  TABLE.kind += '; *eagle raptor, *owl raptor';
  TABLE.part += '; hand clock/watch, month year';
  TABLE.tool += '; compass navigate/steer, scales weigh/balance, calendar plan/schedule';
  // A is (typically) B. Link-only: never asked about (see RELATIONS).
  TABLE.property =
    'ice cold/frozen/slippery, snow cold/white/soft, fire hot/bright, sun hot/bright/warm, oven hot/warm, night dark/black, ' +
    'coal black/hard, feather light/soft, rock hard/heavy, stone hard/heavy/cold, pillow soft, sugar sweet/white, honey sweet/sticky, ' +
    'lemon sour/yellow/bitter, desert dry/hot/sandy, rain wet/cold, breeze cool/fresh/light, sea wet/deep/salty, well deep/dark; ' +
    'snail slow, tortoise slow, cheetah fast, rocket fast/loud, mouse small/tiny/quiet, ant small/tiny, elephant big/huge/heavy/large, ' +
    'whale big/huge/large/heavy, giraffe tall, tower tall/high, mountain high/tall/big, library quiet/silent, thunder loud, ' +
    'clown funny/happy, party happy/fun/loud, funeral sad/quiet, owl wise, fox clever/sly; ' +
    'needle sharp/thin, knife sharp, razor sharp, pencil sharp, iron hot/heavy, ' +
    'velvet soft/smooth, satin smooth/shiny, tuba big/loud/heavy, aluminium light/shiny, apricot sweet/soft';
  // A is used or found with B. Link-only, like property: nouns only, none of them a verb that could
  // pass for an action or a use.
  TABLE.with =
    'needle thimble, pencil sharpener/paper, quill ink/inkwell, velvet curtain/cushion, satin ribbon, tuba band/orchestra, ' +
    'aluminium foil/can, apricot jam, chef apron/knife, baker dough/oven, waiter tray/menu, gardener wheelbarrow/trowel, ' +
    'singer microphone/song, calendar diary';

  /* ---------- index (built once) ---------- */

  var IX = null;
  function key2(u, v) { return u < v ? u + '|' + v : v + '|' + u; }
  function index() {
    if (IX) return IX;
    var rels = {}, link = {}, words = {}, nPairs = 0;
    RELATIONS.forEach(function (r) {
      var rel = { id: r[0], label: r[1], tier: r[2], sym: r[3], pairs: [], valid: {}, answers: {} };
      rels[r[0]] = rel;
      String(TABLE[r[0]] || '').split(';').forEach(function (grp, gi) {
        grp.split(',').forEach(function (raw) {
          var s = raw.trim();
          if (!s) return;
          var rare = s.charAt(0) === '*';
          if (rare) s = s.slice(1).trim();
          var parts = s.split(/\s+/), a = parts[0], alts = parts[1].split('/');
          rel.pairs.push({ a: a, b: alts[0], alts: alts, rare: rare, group: gi });
          nPairs++;
          alts.forEach(function (x) {
            addValid(rel, a, x);
            if (rel.sym) addValid(rel, x, a);
            rel.answers[x] = true;
            if (rel.sym) rel.answers[a] = true;
            var k = key2(a, x);
            (link[k] || (link[k] = {}))[rel.id] = true;
            (words[a] || (words[a] = {}))[x] = true;
            (words[x] || (words[x] = {}))[a] = true;
          });
        });
      });
    });
    IX = { rels: rels, link: link, words: words, nPairs: nPairs };
    return IX;
  }
  function addValid(rel, a, x) { (rel.valid[a] || (rel.valid[a] = {}))[x] = true; }

  // Number of relations in which u and v are paired (either direction, alternatives included).
  function assoc(u, v) { var l = index().link[key2(u, v)]; return l ? Object.keys(l).length : 0; }
  function inRel(relId, a, x) { var v = index().rels[relId].valid[a]; return !!(v && v[x]); }
  function partners(w) { return Object.keys(index().words[w] || {}).sort(); }

  // Interchangeable words: one relation pairs both with the same word, on the same side (den and
  // lair, both the home of a bear; bark and growl, both a dog's sounds; oak and pine, both a kind
  // of tree; alternatives of one pair). Two of them in one item could be ruled out together (or
  // one could stand for the other), so no item shows two interchangeable options.
  var SLOTS = null;
  function slotsOf(w) {
    if (!SLOTS) {
      SLOTS = {};
      var add = function (word, slot) { (SLOTS[word] || (SLOTS[word] = {}))[slot] = true; };
      var rels = index().rels;
      Object.keys(rels).forEach(function (id) {
        var valid = rels[id].valid;
        Object.keys(valid).forEach(function (a) {
          Object.keys(valid[a]).forEach(function (x) { add(x, id + '>' + a); add(a, id + '<' + x); });
        });
      });
    }
    return SLOTS[w] || {};
  }
  function interchangeable(x, y) {
    if (x === y) return true;
    var sx = slotsOf(x), sy = slotsOf(y);
    for (var k in sx) if (sy[k]) return true;
    return false;
  }
  function show(w) { return w.replace(/_/g, ' '); }

  /* ---------- shortcut solvers (credit for ties is shared: 1 / number tied) ---------- */

  function credit(scores, key) {
    var best = Math.max.apply(null, scores), n = 0;
    for (var i = 0; i < scores.length; i++) if (scores[i] === best) n++;
    return scores[key] === best ? 1 / n : 0;
  }
  var BG = {};
  function bigrams(w) {
    if (BG[w]) return BG[w];
    var set = {}, list = [];
    for (var i = 0; i < w.length - 1; i++) { var g = w.substr(i, 2); if (!set[g]) { set[g] = true; list.push(g); } }
    return (BG[w] = { set: set, list: list });
  }
  function dice(u, v) {
    var a = bigrams(u), b = bigrams(v), m = 0;
    for (var i = 0; i < a.list.length; i++) if (b.set[a.list[i]]) m++;
    return a.list.length + b.list.length ? 2 * m / (a.list.length + b.list.length) : 0;
  }
  function alikeScores(opts) {
    return opts.map(function (o, i) {
      var s = 0;
      for (var j = 0; j < opts.length; j++) if (j !== i) s += dice(o, opts[j]);
      return Math.round(s * 1e9);
    });
  }
  var shortcuts = {
    assoc: function (item) { return credit(item.options.map(function (o) { return assoc(item.c, o); }), item.key); },
    longest: function (item) { return credit(item.options.map(function (o) { return o.length; }), item.key); },
    shortest: function (item) { return credit(item.options.map(function (o) { return -o.length; }), item.key); },
    alike: function (item) { return credit(alikeScores(item.options), item.key); },
  };

  /* ---------- generator ---------- */

  var TIERS = ['concrete', 'functional', 'abstract'];
  var WORDS = ['common', 'one less common', 'less common'];
  var FOILS = ['loose', 'mixed', 'close'];
  var DIRS = {};

  // C:D candidates of a relation (both directions for opposites), with the words linked to C by the
  // table that are not right answers for C here.
  function directed(rel) {
    if (DIRS[rel.id]) return DIRS[rel.id];
    var out = [];
    rel.pairs.forEach(function (p) {
      out.push({ c: p.a, d: p.b, rare: p.rare, group: p.group });
      if (rel.sym) out.push({ c: p.b, d: p.a, rare: p.rare, group: p.group });
    });
    out.forEach(function (x) {
      x.linked = partners(x.c).filter(function (w) { return w !== x.c && !inRel(rel.id, x.c, w); });
      // Usable: the pair is linked only by this relation, and C has two linked words that are not
      // interchangeable (the foils may not be).
      x.ok = assoc(x.c, x.d) === 1 && kinds(x.linked) >= 2;
      // For the extreme length targets (key shortest or longest), C needs two such linked words
      // at least as long as the key, or at most as long.
      x.kLong = kinds(x.linked.filter(function (w) { return w.length >= x.d.length; }));
      x.kShort = kinds(x.linked.filter(function (w) { return w.length <= x.d.length; }));
      x.salient = salientPair(x);
    });
    DIRS[rel.id] = out;
    return out;
  }
  // Version 2 (RV-items-1.3 H2): a C:key pair whose spelling gives the key away is never the item's C:key (it may
  // still be the A:B pair): the key starts with C's first three letters, holds C or is held in it, or shares
  // letter pairs with it at a Dice of 0.4 or more (duck:duckling, silk:silkworm, baker:bakery, chef:kitchen); or
  // the key shares a letter pair, C's first letter or C's last letter and none of C's other partners does
  // (whale:calf, eagle:eyrie, lion:den).
  function salientPair(x) {
    var c = x.c, d = x.d, dk = dice(c, d);
    if (prefixLen(c, d) >= 3 || d.indexOf(c) >= 0 || c.indexOf(d) >= 0 || dk >= 0.4) return 'spelling';
    if (dk > 0 && !x.linked.some(function (w) { return dice(c, w) >= dk; })) return 'letter pair';
    var first = c.charAt(0) === d.charAt(0), last = c.charAt(c.length - 1) === d.charAt(d.length - 1);
    if (first && !x.linked.some(function (w) { return w.charAt(0) === c.charAt(0); })) return 'first letter';
    if (last && !x.linked.some(function (w) { return w.charAt(w.length - 1) === c.charAt(c.length - 1); })) return 'last letter';
    return '';
  }
  // The C:key pairs an item of a tier may use, over all its relations (version 2: drawn uniformly over the pairs,
  // so a relation with one usable pair no longer fills a sixth of its level with that pair). Two relations are no
  // longer asked about (their pairs stay as links): "comes from" keeps one usable pair after the spelling rule
  // (wool:sheep; silk:silkworm and the rare ones go), and "measure of" four common ones, two of them "time", with
  // the key the longest option on more than half of its items.
  var NOT_ASKED = { source: true, measure: true };
  var TIERP = {};
  function tierPairs(tier, rare) {
    var k = tier + ':' + rare;
    if (TIERP[k]) return TIERP[k];
    var out = [];
    relsOfTier(tier).filter(function (rel) { return !NOT_ASKED[rel.id]; }).forEach(function (rel) {
      directed(rel).forEach(function (x) { if (x.ok && x.rare === rare && !x.salient) out.push({ rel: rel, x: x }); });
    });
    return (TIERP[k] = out);
  }
  // How many mutually non-interchangeable words the list holds (greedy, in order).
  function kinds(ws) {
    var reps = [];
    ws.forEach(function (w) { if (!reps.some(function (r) { return interchangeable(r, w); })) reps.push(w); });
    return reps.length;
  }
  function relsOfTier(t) {
    return RELATIONS.filter(function (r) { return r[2] === t; }).map(function (r) { return index().rels[r[0]]; });
  }
  // Answer-kind words of the relation's families: near = in the C pair's family, far = only in others.
  var FAM = {};
  function family(rel, group) {
    var fk = rel.id + ':' + group;
    if (FAM[fk]) return FAM[fk];
    var near = {}, far = {};
    rel.pairs.forEach(function (p) {
      var ws = rel.sym ? p.alts.concat([p.a]) : p.alts;
      ws.forEach(function (w) { (p.group === group ? near : far)[w] = true; });
    });
    for (var w in near) delete far[w];
    return (FAM[fk] = { near: Object.keys(near).sort(), far: Object.keys(far).sort() });
  }
  function rareOf(rel, a, b) {
    for (var i = 0; i < rel.pairs.length; i++) {
      var p = rel.pairs[i];
      if ((p.a === a && p.alts.indexOf(b) >= 0) || (rel.sym && p.a === b && p.alts.indexOf(a) >= 0)) return p.rare;
    }
    return null;
  }
  function lenRank(opts, key) {
    var r = 0;
    for (var i = 0; i < opts.length; i++) {
      if (i === key) continue;
      r += opts[i].length < opts[key].length ? 1 : opts[i].length === opts[key].length ? 0.5 : 0;
    }
    return r;
  }
  function isAlike(opts, key) {
    var s = alikeScores(opts);
    for (var i = 0; i < s.length; i++) if (i !== key && s[i] >= s[key]) return false;
    return true;
  }

  // Version 2 (v1.3; RV-items-1.3 H2): the foil set is balanced on the letter and length cues a test-wise
  // player could use. Each cue gives the four options a value (higher = what its rule picks; every cue is also
  // read the other way, lowest = picked); per item each cue draws a target place for the key: the top (1 in 4),
  // the bottom (1 in 4) or neither (2 in 4). Up to SETS valid foil sets are drawn from the level's pools, each is
  // scored by how far the key's place is from the targets (ties shared), and the item takes the best one (the
  // first drawn among equals). Version 1 balanced the length rank and "alike" only, in 8 draws.
  var SETS = 40;
  var LS = {};
  function letterSet(w) {
    if (LS[w]) return LS[w];
    var o = {}, n = 0;
    for (var i = 0; i < w.length; i++) if (!o[w.charAt(i)]) { o[w.charAt(i)] = true; n++; }
    return (LS[w] = { set: o, n: n });
  }
  function letters(u, v) {   // shared letters over the letters of either (0 … 1)
    var a = letterSet(u), b = letterSet(v), m = 0;
    for (var ch in a.set) if (b.set[ch]) m++;
    return m / (a.n + b.n - m || 1);
  }
  function prefixLen(u, v) { var i = 0; while (i < u.length && i < v.length && u.charAt(i) === v.charAt(i)) i++; return i; }
  function suffixLen(u, v) { var i = 0; while (i < u.length && i < v.length && u.charAt(u.length - 1 - i) === v.charAt(v.length - 1 - i)) i++; return i; }
  // [name, value(w, item stem {a, b, c})]; 'alike' (letter pairs shared with the other three options) is added per set
  var CUES = [
    ['length', function (w) { return w.length; }],
    ['length near C', function (w, x) { return -Math.abs(w.length - x.c.length); }],
    ['length near B', function (w, x) { return -Math.abs(w.length - x.b.length); }],
    ['letter pairs shared with C', function (w, x) { return dice(w, x.c); }],
    ['letters shared with C', function (w, x) { return letters(w, x.c); }],
    ['letter pairs shared with A and B', function (w, x) { return dice(w, x.a) + dice(w, x.b); }],
    ['letters shared with A and B', function (w, x) { return letters(w, x.a) + letters(w, x.b); }],
    ['start shared with C', function (w, x) { return prefixLen(w, x.c); }],
    ['end shared with C', function (w, x) { return suffixLen(w, x.c); }],
    ['first letter of C', function (w, x) { return w.charAt(0) === x.c.charAt(0) ? 1 : 0; }],
    ['last letter of C', function (w, x) { return w.charAt(w.length - 1) === x.c.charAt(x.c.length - 1) ? 1 : 0; }],
    ['first letter of B', function (w, x) { return w.charAt(0) === x.b.charAt(0) ? 1 : 0; }],
    ['last letter of B', function (w, x) { return w.charAt(w.length - 1) === x.b.charAt(x.b.length - 1) ? 1 : 0; }],
  ];
  var NCUE = CUES.length + 1; // + alike
  // The key's (option 0's) credit at the top and at the bottom of one cue's four values, ties shared.
  function places(v) {
    var hi = v[0], lo = v[0], i, nh = 0, nl = 0;
    for (i = 1; i < 4; i++) { if (v[i] > hi) hi = v[i]; if (v[i] < lo) lo = v[i]; }
    for (i = 0; i < 4; i++) { if (Math.abs(v[i] - hi) <= 1e-9) nh++; if (Math.abs(v[i] - lo) <= 1e-9) nl++; }
    return [Math.abs(v[0] - hi) <= 1e-9 ? 1 / nh : 0, Math.abs(v[0] - lo) <= 1e-9 ? 1 / nl : 0];
  }
  // How far a set (the key first) is from the item's targets: Σ over cues of the key's missing credit at its
  // target place (top or bottom), or its credit at either end when the target is neither.
  var CUE_W = [3, 2, 1, 2, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2];   // length first (the most visible cue), then C's and the likeness
  // The key's credit at each of the four ranks of one cue (0 the lowest … 3 the highest), ties shared.
  function rankCredit(v, r) {
    var below = 0, eq = 0;
    for (var i = 1; i < 4; i++) { if (v[i] < v[0] - 1e-9) below++; else if (Math.abs(v[i] - v[0]) <= 1e-9) eq++; }
    return r >= below && r <= below + eq ? 1 / (eq + 1) : 0;
  }
  function mismatch(vals, tgt, only) {
    var s = 0, n = only ? only.length : NCUE;
    for (var i = 0; i < n; i++) {
      var c = only ? only[i] : i, t = tgt[c], miss;
      if (c === 0) miss = 1 - rankCredit(vals[c], t);   // length: a target rank of the four
      else { var pl = places(vals[c]); miss = t === 0 ? 1 - pl[0] : t === 1 ? 1 - pl[1] : pl[0] + pl[1]; }
      s += CUE_W[c] * miss;
    }
    return s;
  }
  // Targets: one uniform number per cue, drawn once per item (kept through retries) and read through the item's
  // relation's weights (TGT_W): length a rank 0–3 (shortest … longest), every other cue the top, the bottom or
  // neither. Without a relation's own weights: each rank 1 in 4; top 1 in 4, bottom 1 in 4, neither 2 in 4.
  function drawTargets(rng) { var t = []; for (var c = 0; c < NCUE; c++) t.push(rng.next()); return t; }
  var W4 = [0.25, 0.25, 0.25, 0.25], W3 = [0.25, 0.25, 0.5];
  // Calibrated per relation for the length cues and C's letter pairs and letters (cue index → weights), so that
  // each relation's realized places come out as even as its pools allow (seven rounds of 120 items per level
  // combination, each weight times (goal / realized)^0.8; docs/dev/progress/F-probes.md).
  var TGT_W = {
    young: { 0: [0.01, 0.091, 0.019, 0.88], 1: [0.37, 0.345, 0.285], 2: [0.227, 0.302, 0.471], 3: [0.468, 0.171, 0.361], 4: [0.521, 0.17, 0.309] },
    sound: { 0: [0.01, 0.077, 0.461, 0.451], 1: [0.309, 0.305, 0.386], 2: [0.129, 0.213, 0.658], 3: [0.628, 0.114, 0.258], 4: [0.188, 0.475, 0.336] },
    part: { 0: [0.01, 0.159, 0.307, 0.523], 1: [0.13, 0.394, 0.476], 2: [0.262, 0.347, 0.391], 3: [0.568, 0.134, 0.298], 4: [0.945, 0.01, 0.045] },
    material: { 0: [0.301, 0.22, 0.253, 0.227], 1: [0.237, 0.472, 0.291], 2: [0.145, 0.343, 0.512], 3: [0.726, 0.075, 0.199], 4: [0.203, 0.29, 0.507] },
    home: { 0: [0.102, 0.407, 0.298, 0.193], 1: [0.451, 0.427, 0.123], 2: [0.336, 0.181, 0.483], 3: [0.463, 0.177, 0.361], 4: [0.634, 0.135, 0.231] },
    tool: { 0: [0.306, 0.211, 0.205, 0.278], 1: [0.068, 0.433, 0.5], 2: [0.144, 0.162, 0.694], 3: [0.726, 0.076, 0.198], 4: [0.507, 0.252, 0.24] },
    kind: { 0: [0.446, 0.214, 0.116, 0.224], 1: [0.076, 0.475, 0.449], 2: [0.127, 0.483, 0.39], 3: [0.409, 0.189, 0.402], 4: [0.335, 0.139, 0.526] },
    action: { 0: [0.253, 0.241, 0.228, 0.278], 1: [0.209, 0.287, 0.504], 2: [0.019, 0.599, 0.382], 3: [0.275, 0.307, 0.417], 4: [0.261, 0.457, 0.283] },
    place: { 0: [0.753, 0.224, 0.013, 0.01], 1: [0.078, 0.539, 0.383], 2: [0.155, 0.478, 0.367], 3: [0.086, 0.6, 0.313], 4: [0.151, 0.569, 0.28] },
    opposite: { 0: [0.197, 0.207, 0.249, 0.346], 1: [0.072, 0.38, 0.547], 2: [0.102, 0.459, 0.439], 3: [0.396, 0.199, 0.405], 4: [0.66, 0.065, 0.274] },
    degree: { 0: [0.445, 0.236, 0.184, 0.135], 1: [0.532, 0.169, 0.299], 2: [0.163, 0.314, 0.522], 3: [0.423, 0.191, 0.386], 4: [0.378, 0.19, 0.433] },
    symbol: { 0: [0.642, 0.257, 0.062, 0.038], 1: [0.554, 0.178, 0.268], 2: [0.243, 0.35, 0.407], 3: [0.429, 0.189, 0.382], 4: [0.262, 0.281, 0.457] },
  };
  function readTargets(u, relId) {
    var w = TGT_W[relId] || {}, t = [];
    for (var c = 0; c < NCUE; c++) {
      var ws = w[c] || (c === 0 ? W4 : W3), acc = 0, k = 0;
      for (; k < ws.length - 1; k++) { acc += ws[k]; if (u[c] < acc) break; }
      t.push(k);
    }
    return t;
  }

  // One item for a C:key pair (pc) of the tier: its stem, its pools, and the best of up to SETS foil sets.
  // → { item, score, primary } or null; primary: the mismatch on the cues that pick the pair (PRIMARY).
  var PRIMARY = [0, 1, 2, 3, 4, 9, 10];   // length, length near C and B, letter pairs and letters with C, C's first and last letter
  function build(rng, params, pc, rareA, tgt) {
    var rel = pc.rel, C = pc.x, used = [C.c, C.d];
    var stems = directed(rel).filter(function (x) {
      return x.rare === rareA && assoc(x.c, x.d) === 1 && used.indexOf(x.c) < 0 && used.indexOf(x.d) < 0 &&
        !inRel(rel.id, C.c, x.c) && !inRel(rel.id, C.c, x.d);
    });
    if (!stems.length) return null;
    var S = rng.pick(stems), stem = [S.c, S.d, C.c, C.d];
    var fam = family(rel, C.group);
    function free(w) { return stem.indexOf(w) < 0 && !inRel(rel.id, C.c, w); }
    var linked = C.linked.filter(free), kindWord = rel.answers;
    var pools;
    if (params.foils === 0) {
      var plain = linked.filter(function (w) { return !kindWord[w]; });
      if (plain.length < 2) return null;
      // The third foil: another word linked to C, or one linked to A or B (whichever is free of
      // clashes with the first two).
      var extra = partners(S.c).concat(partners(S.d)).filter(function (w, i, all) {
        return free(w) && !kindWord[w] && plain.indexOf(w) < 0 && all.indexOf(w) === i;
      });
      if (plain.length < 3 && !extra.length) return null;
      pools = [plain, plain, plain.concat(extra)];
    } else {
      var fw = (params.foils === 2 ? fam.near : fam.far).filter(function (w) { return free(w) && linked.indexOf(w) < 0; });
      // Mixed items keep the same-family words out of the linked foils too.
      var lk = params.foils === 1 ? linked.filter(function (w) { return fam.near.indexOf(w) < 0; }) : linked;
      if (!fw.length || lk.length < 2) return null;
      pools = [lk, lk, fw];
    }
    // A foil may not be interchangeable with another.
    function clash(w, f) {
      for (var q = 0; q < f.length; q++) if (f[q] === w || interchangeable(w, f[q])) return true;
      return false;
    }
    var x = { a: S.c, b: S.d, c: C.c }, memo = {};
    function cueVals(w) {   // the per-word cue values, once per item
      if (memo[w]) return memo[w];
      var v = [];
      for (var c = 0; c < CUES.length; c++) v.push(CUES[c][1](w, x));
      return (memo[w] = v);
    }
    var best = null, bestScore = Infinity, bestPrim = Infinity, seen = {};
    for (var k = 0, tries = 0; k < SETS && tries < 4 * SETS; tries++) {
      var f = [], j, w;
      for (j = 0; j < 3; j++) {
        w = rng.pick(pools[j]);
        if (w === undefined || clash(w, f)) break;
        f.push(w);
      }
      if (f.length < 3) continue;
      var id = f.slice().sort().join('|');
      if (seen[id]) continue;
      seen[id] = true;
      k++;
      var opts = [C.d, f[0], f[1], f[2]], vals = [];
      for (var c = 0; c < CUES.length; c++) vals.push(opts.map(function (o) { return cueVals(o)[c]; }));
      vals.push(alikeScores(opts));
      var sc = mismatch(vals, tgt), prim = mismatch(vals, tgt, PRIMARY);
      if (sc < bestScore - 1e-9) { bestScore = sc; bestPrim = prim; best = f; }
    }
    if (!best) return null;
    var kinds = best.map(function (w2, j2) {
      return j2 < 2 ? 'linked' : params.foils === 0 ? (C.linked.indexOf(w2) >= 0 ? 'linked' : 'stem') : params.foils === 2 ? 'near' : 'family';
    });
    return { score: bestScore, primary: bestPrim, rel: rel, S: S, C: C, foils: best, kinds: kinds };
  }

  // Version 2: the relation comes from a pair drawn uniformly over the tier's usable pairs; when that pair's best
  // set misses the primary targets, up to PAIRS pairs of the same relation are tried and the best kept (the
  // relation's share stays its share of the pairs; within it the pairs that can meet the targets are used).
  var PAIRS = 6;
  var SAMEREL = {};
  function attempt(rng, params, targets) {
    var wl = params.words, rareC = wl === 2 || (wl === 1 && rng.chance(0.5)), rareA = wl === 2 || (wl === 1 && !rareC);
    var raw = targets && targets.cues ? targets.cues : drawTargets(rng);
    var all = tierPairs(params.relation, rareC), first = rng.pick(all);
    if (!first) return null;
    var tgt = readTargets(raw, first.rel.id);
    var sk = params.relation + ':' + rareC + ':' + first.rel.id;
    var same = SAMEREL[sk] || (SAMEREL[sk] = all.filter(function (q) { return q.rel === first.rel; }));
    var got = null;
    for (var r = 0; r < PAIRS; r++) {
      var b = build(rng, params, r === 0 ? first : rng.pick(same), rareA, tgt);
      if (b && (!got || b.primary < got.primary - 1e-9 || (Math.abs(b.primary - got.primary) <= 1e-9 && b.score < got.score - 1e-9))) got = b;
      if (got && got.primary <= 1e-9) break;
    }
    if (!got) return null;
    var order = rng.shuffle([0, 1, 2, 3]), opts = [], kd = [], key = -1;
    order.forEach(function (o, i) {
      opts.push(o === 0 ? got.C.d : got.foils[o - 1]);
      kd.push(o === 0 ? 'key' : got.kinds[o - 1]);
      if (o === 0) key = i;
    });
    return {
      ex: 'wordlinks', seed: rng.seed, params: { relation: params.relation, words: params.words, foils: params.foils },
      key: key, relation: got.rel.id, a: got.S.c, b: got.S.d, c: got.C.c, options: opts, kinds: kd,
    };
  }

  function validate(item) {
    if (!item || item.ex !== 'wordlinks') return 'not a wordlinks item';
    var rel = index().rels[item.relation], p = item.params || {};
    if (!rel) return 'unknown relation ' + item.relation;
    if (rel.tier !== p.relation) return 'relation tier does not match the level';
    if (NOT_ASKED[rel.id]) return 'the relation "' + rel.id + '" is not asked about (version 2)';
    var o = item.options;
    if (!Array.isArray(o) || o.length !== 4) return 'needs four options';
    if (!(Number.isInteger(item.key) && item.key >= 0 && item.key < 4)) return 'bad key';
    var low = o.map(function (w) { return String(w).toLowerCase(); }), stem = [item.a, item.b, item.c];
    for (var i = 0; i < 4; i++) {
      if (low.indexOf(low[i]) !== i) return 'options repeat';
      if (stem.indexOf(o[i]) >= 0) return 'an option repeats a stem word';
    }
    if (!inRel(rel.id, item.a, item.b)) return 'A:B is not a ' + rel.id + ' pair';
    if (!inRel(rel.id, item.c, o[item.key])) return 'the key does not stand in the relation to C';
    var linked = 0, fam = family(rel, groupOf(rel, item.c, o[item.key])), near = 0, far = 0;
    for (i = 0; i < 4; i++) {
      if (i === item.key) continue;
      if (inRel(rel.id, item.c, o[i])) return 'foil "' + o[i] + '" also stands in the relation to C';
      if (assoc(item.c, o[i]) >= 1) linked++;
      if (fam.near.indexOf(o[i]) >= 0) near++;
      else if (fam.far.indexOf(o[i]) >= 0) far++;
    }
    if (assoc(item.a, item.b) !== 1 || assoc(item.c, o[item.key]) !== 1) return 'a stem pair also occurs in another relation';
    if (linked < 2) return 'fewer than two foils are linked to C';
    for (i = 0; i < 4; i++) {
      for (var j = i + 1; j < 4; j++) {
        if (i !== item.key && j !== item.key && interchangeable(o[i], o[j])) return 'foils "' + o[i] + '" and "' + o[j] + '" are interchangeable';
      }
    }
    var ra = rareOf(rel, item.a, item.b), rc = rareOf(rel, item.c, o[item.key]);
    var nRare = (ra ? 1 : 0) + (rc ? 1 : 0);
    if (nRare !== p.words) return 'word familiarity does not match the level';
    if (p.foils === 0 && near + far > 0) return 'a loose item has a foil of the answer kind';
    if (p.foils === 1 && (far < 1 || near > 0)) return 'a mixed item needs a foil from another family and none from the same';
    if (p.foils === 2 && near < 1) return 'a close item needs a foil from the same family';
    return true;
  }
  function groupOf(rel, c, d) {
    for (var i = 0; i < rel.pairs.length; i++) {
      var p = rel.pairs[i];
      if ((p.a === c && p.alts.indexOf(d) >= 0) || (rel.sym && p.a === d && p.alts.indexOf(c) >= 0)) return p.group;
    }
    return -1;
  }

  // Fallback: the first valid item from fixed seeds that do not depend on the item seed (the tests
  // check that one exists for every level).
  function fallback(seed, params) {
    var item = null;
    for (var i = 0; i < 3000; i++) {
      item = attempt(PX.rng(PX.rng.hash('wordlinks-fallback', params.relation, params.words, params.foils, i)), params);
      if (item && validate(item) === true) { item.seed = seed; item.fallback = true; return item; }
    }
    if (item) item.fallback = true;
    return item;
  }

  function generate(rng, params) {
    // The shortcut targets are drawn once per item and kept through the retries, so that the
    // accepted items meet them in the drawn proportions.
    var targets = { cues: drawTargets(rng.fork('targets')) };
    for (var i = 0; i < 150; i++) {
      var item = attempt(i ? rng.fork('retry' + i) : rng, params, targets);
      if (item) {
        item.seed = rng.seed;
        if (validate(item) === true) return item;
      }
    }
    return fallback(rng.seed, params);
  }

  // The shared model for the view and the tests (def.lib; def.helpers is the same object).
  var LIB = {
    index: index, assoc: assoc, inRel: inRel, partners: partners, directed: directed, family: family,
    shortcuts: shortcuts, show: show, fallback: fallback, RELATIONS: RELATIONS, interchangeable: interchangeable,
    // version 2
    CUES: CUES, NOT_ASKED: NOT_ASKED, TGT_W: TGT_W, readTargets: readTargets, rankCredit: rankCredit, places: places, tierPairs: tierPairs, salientPair: salientPair, stemKey: stemKey, dice: dice, letters: letters,
    prefixLen: prefixLen, suffixLen: suffixLen, SETS: SETS, PAIRS: PAIRS,
  };

  // The Check's repeat guard (js/engine/assess.js freshItem) compares stems: an item's stem is its question, the
  // relation and C, with the key (another set of foils around the same answer is the same question again).
  function stemKey(item) { return item && item.relation + '|' + item.c + '|' + item.options[item.key]; }

  PX.ex.define({
    id: 'wordlinks', version: 2, code: 'PR-0', name: 'Word Links', short: 'Words',
    // version 1 (1.1–1.2: foils balanced on length rank and likeness only; derived names such as duck:duckling as C:key;
    // RV-items-1.3 H2): its range, so the trend reads earlier entries under their own version; versions never mix
    past: { 1: { min: -2, max: 2.3 } },
    stemKey: stemKey,
    abilities: ['VB'], cell: null, role: 'probe', answer: 'choice', nOptions: 4,
    format: 'wordlinks:word-analogy', // v1.2 (W2-measure): a reserved format, never in training material (tests/node/formats.test.mjs)
    dims: [
      { key: 'relation', label: 'Relation', levels: TIERS, step: 0.8 },
      { key: 'words', label: 'Words', levels: WORDS, step: 0.6 },
      { key: 'foils', label: 'Foils', levels: FOILS, step: 0.75 },
    ],
    base: -2.0,
    chance: 0.25,
    timeLimit: function () { return 25000; }, // a calm countdown in the view
    generate: generate,
    validate: validate,
    score: function (item, response) { return { correct: response === item.key }; },
    lib: LIB,
    helpers: LIB,
  });
})(window.PX);
