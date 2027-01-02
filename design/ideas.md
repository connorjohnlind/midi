# Ideas

The **Ideas** page of Drums, Bass and Melody has lists that don't end. Each idea is a rule applied to what you have, so the
same one gives another result for every part. None is a tune or a beat of its own, and nothing is random: the same part
always gives the same list.

## How a list goes on

1. **Lanes.** The chips at the top say what changes. Each lane is a list of its own.
2. **Families.** A lane has 6 to 24 kinds of rule. The list starts with the plainest way of each, so the first screen shows
   all that the lane can do.
3. **Ways.** Then come the other ways of each, from near to far: another distance, another group, another scale. The far end
   can leave the key, the bar or the beat, and that is what it is for.
4. **Rules on top of each other.** Between those and after them come two rules at once, then three, and so on, also with rules
   from the other lanes. Names say which: *Backwards + Octave up every 2*.

- **Only what you would hear is listed.** One that changes nothing, or sounds the same as an earlier one, is left out. Two
  lanes can lead to the same place.
- **Nothing is written until Keep.** A tap plays an idea, and the next one starts from the same part, not from the one before.
  Cancel or Undo brings the part back.
- **Keep is the other way to go deep.** The lists start again from what you kept. Going to another lane or page keeps what is
  heard as well, and Undo takes it back.
- **Notes placed by hand stay** in every lane of a melody but those that move the whole line.

`packages/midi/src/engine/deep.ts` makes the lists, `counting.ts` has the number rules and the groups, and `scales.ts` the
scales. To add a family, write it in the file of its tab and put it in a lane. To add a way, put it in its family, the
plainest first.

## Drums

`drumIdeas.ts`. For the open track alone, or for every track at once.

**Place**: the same hits somewhere else.

| It starts with | The rule |
| --- | --- |
| 2 steps later, 1 step later, 1 step sooner | The same rhythm, and the bar starts somewhere else in it |
| 2nd hit later, 2nd hit sooner, 3rd hit later | Only one hit moves by a step |
| Backwards, Backwards, from the last step, There and back | The same gaps from the end to the start |
| Quarters 1 1 3 4, Quarters 1 2 4 4, Quarters 1 2 4 3 | Cuts it in four and puts the parts in another order, some twice |
| Swap hits and rests, Rests become ghosts, Hits half way through each gap | Hits where it rested, and rests where it hit |
| Without every 2nd, Only every 2nd, Without every 3rd | Leaves hits out |
| 1 more hit, strong, 1 more hit, weak, 2 more hits, strong | Adds hits on the steps that weigh most, or least |
| Only on the beats, Only between the beats, Only the first half | Keeps the hits of one kind of step |

**Rhythm**: other steps, another length or another speed.

| It starts with | The rule |
| --- | --- |
| 5 spread out, 3 spread out, 7 spread out | So many hits, as evenly as they come (a Euclidean rhythm) |
| 3 3 4 2 4, 3 4 3 2 4, 6 5 5 | Groups of uneven size that fill the bar |
| Over after 12, Over after 14, Over after 15 | Starts over at a length of its own and drifts against the others |
| Speed × 1/2, Speed × 2, Speed × 3/2 | The same figure at another speed against the others |
| 3 in a bar, 3 in half a bar, 5 in a bar | A pulse that divides the bar into a number that it doesn’t have, exactly |
| Golden steps, Rabbits, Never three alike | A rule of numbers chooses the steps |
| Every 4 steps, Every 2 steps, Every 3 steps | The same distance all the time, across the bar |

**Loud**: the same hits with other accents.

| It starts with | The rule |
| --- | --- |
| Loud every 3rd, Loud every 3rd, from the 2nd, Loud every 2nd | The loud hits come at a distance of their own |
| Loud every 3 steps, Loud every 5 steps, Loud every 6 steps | The loud steps turn over the bar, whatever is hit on them |
| Louder to the end, Softer to the end, One wave | A shape of loudness over the whole loop |
| Strong steps loud, Weak steps loud, Loud and soft swapped | Loud where the bar is strong, or where it is weak |
| All the same, All ghosts, All loud | The same loudness for all of it |
| Only the 1st loud, Only the 2nd loud, Only the 3rd loud | One hit stands out |
| Ghost before each, Ghost after each, Ghosts on both sides | Soft hits beside the ones that are there |

**Detail**: what is inside a hit, and between two steps.

| It starts with | The rule |
| --- | --- |
| Double, the last hit, Double, every 2nd, Double, every 3rd | Two hits in the time of one |
| Flam, the last hit, Flam, every 2nd, Flam, every 3rd | A soft hit right before the loud one |
| Drag, the last hit, Drag, every 2nd, Drag, every 3rd | Two soft hits that lead into the loud one |
| Triplet, the last hit, Triplet, every 2nd, Triplet, every 3rd | Three hits in the time of two |
| Roll, the last hit, Roll, every 2nd, Roll, every 3rd | Four quick hits that get softer |
| Rising roll, the last hit, Rising roll, every 2nd, Rising roll, every 3rd | Six quick hits that get louder |
| Five in four, the last hit, Five in four, every 2nd, Five in four, every 3rd | Five hits over four steps |
| Seven in four, the last hit, Seven in four, every 2nd, Seven in four, every 3rd | Seven hits over four steps |
| Bouncing, the last hit, Bouncing, every 2nd, Bouncing, every 3rd | A ball that bounces faster and faster |
| Slowing down, the last hit, Slowing down, every 2nd, Slowing down, every 3rd | A roll that runs out of speed |
| Buzz, the last hit, Buzz, every 2nd, Buzz, every 3rd | So fast that it starts to have a pitch |
| In threes | The steps of each beat fall on triplets |
| In fives | The steps of each beat fall on fifths of it |
| In sevens | The steps of each beat fall on sevenths of it |
| Late second | The second step of each beat drags |
| Everything a bit late | Behind the others by the same amount |
| Late to the end | Each beat slows down |
| Only the beats late | Off the beat is on time, and the beat itself drags |
| Drag a little, Drag, Drag a lot | Each hit is a little later than the one before, until it starts over |
| Plain hits | No rolls, and every hit on its step |

**Form**: how it goes on over a few bars.

| It starts with | The rule |
| --- | --- |
| The last hit, one time in 2, The last hit, one time in 3, The last hit, one time in 4 | Some hits wait for their time around, as the conditions of a Digitakt do |
| Hits take turns in 2, Hits take turns in 3, Hits take turns in 4 | The hits take turns, so each time around has others |
| Fill 15 to 16, bar 4, Fill 15 to 16, bar 2, Fill 13 to 16, bar 4 | The last bar of four ends full |
| The fourth bar stops, Every other bar rests, Comes in on the fourth bar | Silence says that something ends |
| Build up, Fall apart, Build from the strong ones | One hit more each time, until all of it is there |
| Slide 1 step later a bar, Slide 2 steps later a bar, Slide 3 steps later a bar | Each time it comes some steps later, until it meets the bar again |
| Answer backwards, Answer half a bar later, Answer in the gaps | The second time is the first one turned around |
| AABA, AAAB, ABAC | One bar out of four is another one |

**Others**: what it does about another track.

| It starts with | The rule |
| --- | --- |
| Never with track 1, Never with track 2 | Leaves the steps of another track free |
| Only with track 1, Only with track 2 | Plays only where another track does |
| 2 after track 1, 2 after track 2, 1 after track 1 | Answers every hit of another track some steps later |
| In the gaps of track 1, In the gaps of track 2 | Plays exactly where another track rests |
| It or track 1, not both, It or track 2, not both | Both rhythms at once, without the hits they share |
| And track 1, softly, And track 2, softly | Its own hits, and softly those of another track |
| track 1 backwards, track 2 backwards, track 1 half a bar later | The rhythm of another track, turned around |
| Every rhythm to the next track, Every rhythm 1 track back, Every rhythm 2 tracks on | The rhythms change places, so each sound says what another one said |

## Bass

`bassIdeas.ts`. Ideas for the ground turn a bass that follows the chords into one with its own notes.

**Kick**: needs a kick on track 1 of Drums.

| It starts with | The rule |
| --- | --- |
| Between the kicks, Rather between | Never on a kick, so each has the low end to itself |
| On the kick, Rather on it | Both land as one sound |
| 2 steps behind it, 3 steps behind it, 1 step behind it | Comes so many steps after each kick, like its tail |
| 1 step before it, 2 steps before it, 3 steps before it | Comes before each kick, so the kick answers it |
| On it and +2, On it and +3, On it and +1 | On every kick, and again some steps later |
| Every gap, Every other gap, The middle of each gap | Plays exactly where the kick rests |
| Kick backwards, Kick half a bar later, Kick at half speed | The rhythm of the kick, turned around |

**Rhythm**: when it plays.

| It starts with | The rule |
| --- | --- |
| Skip the one, Come in on step 4, Come in on step 5 | The first beat is left to the drums |
| Off the beat, Off the beat, twice, Off the beat, now and then | Every hit falls between two beats |
| Half as much, A third of it, A quarter of it | Only the hits that weigh most are left |
| Wait, then move, Wait until 13, Wait until 12 | One long note, and a few more just before the bar ends |
| 3 3 3 3 4, 3 3 4 3 3, 4 3 3 3 3 | Groups of uneven size against the four of the drums |
| Every 2 steps, Every 4 steps, Every step | The same distance all the time, so only the notes move |
| Every 3 steps, across, Every 5 steps, across, Every 6 steps, across | One distance that never fits the bar |
| Over after 12 steps, Over after 14 steps, Over after 10 steps | Starts over before or after the bar does, so it falls elsewhere each time |
| 5 spread out, 3 spread out, 7 spread out | So many hits, as evenly as they come |
| 2 steps later, 1 step later, 1 step sooner | The same rhythm, and the bar starts somewhere else in it |
| Backwards, Hits where it rests, Halves swapped | The same hits in another order |
| Speed × 1/2, Speed × 2, Speed × 3/2 | The same rhythm at another speed |
| Every other bar answers, Every other bar rests, A hole in the fourth bar | What comes back is not quite the same |
| Slide 1 step a bar, Slide 2 steps a bar, Slide 3 steps a bar | Each bar comes some steps later than the last |
| Golden steps, Rabbits, Never three alike | A rule of numbers chooses the steps |
| With another track | Takes the rhythm of another part |

**Ground**: where it goes. These move the ground, and the others never do.

| It starts with | The rule |
| --- | --- |
| One note under it all, The 5th under it all, The 4th under it all | It stays while everything over it moves |
| Small steps down, Small steps up | The nearest other note each time, so the chords turn over |
| Down by half steps, Up by half steps, Down by whole steps | A slow slide by the same distance. Some notes leave the key |
| On the thirds, all, On the thirds, On the thirds, every other | The same chords stand on another of their notes |
| Move 2 steps early, Move 4 steps early, Move 1 step early | Each new note comes before its time or after it |
| Move half as often, Move a quarter as often | Each note stays for several, so the chords change over it |
| To the fifth, half way, To the third, half way, To the seventh, half way | Goes somewhere else half way through each |
| Backwards, The first stays, the rest backwards, Start on note 2 | The same notes in another order |
| Upside down, Upside down, out of the key | Where it went up it goes down, as far |
| A tritone away, every other, A tritone away, the last, A tritone away, all | Under a dominant chord, a tritone away is the same chord altered |
| The next, from a half step over, The next, from a half step under, The next, from its fifth | The end of each note already points at the next |
| Held 3 to 1, Held 1 to 3, Held 5 to 3 | The same notes, held unevenly |

**Notes**: what it plays around each note of the ground.

| It starts with | The rule |
| --- | --- |
| Only its note | Nothing but the note it rests on, so the harmony is clear |
| Octaves, Octaves 35%, Octaves 70% | The same note low and high: it moves, and the harmony doesn’t |
| Further around, Much further around, Far around | More notes of the chord, and then of the key |
| Chord 1 3, Chord 1 1↑, Chord 1 5 3 | A figure through the notes of each chord |
| Steps 1 2 3 4, Steps 1 6↓ 7↓ 1, Steps 1 7↓ 1 2 | A figure through the key, as a walking bass does |
| Half steps 0 12, Half steps 0 7, Half steps 0 7 12 | A figure of fixed distances, in the key or not |
| In from a half step, In from a step of the key, In from its fifth | What comes just before each move points at it |

**Touch**: how long, how loud, and how much it changes.

| It starts with | The rule |
| --- | --- |
| Long and low, 1 long note, 3 long notes | A few notes in a bar, held. More to feel than to follow |
| Short, Held to the next, Half held | How much air there is after each hit |
| Slide through, Every note slides, A few slides | Notes glide into the next. Set the sound to mono and legato |
| 1 loud, 2 loud, 5 loud | A few loud steps, and the rest stay back |
| 30% new each round, 60% new each round, 100% new each round | How much is new each round |

## Melody, this line

`melodyIdeas.ts`

**Shape**: the same rhythm with other pitches.

| It starts with | The rule |
| --- | --- |
| Same habits, Same habits 2, Same habits 3 | From each note it only goes where the tune has already gone |
| Backwards, Halves backwards | The same rhythm with the pitches from last to first |
| Upside down, Upside down +2, Upside down +4 | Every move up becomes one down of the same size |
| Low home every 2, Low fifth every 2, Low third every 2 | One note stays, so the others sound like they move around it |
| 3 notes, 2 notes, 4 notes | Every pitch goes to the nearest of the ones heard most, so each matters more |
| Start on note 2, Start on note 3, Start on note 4 | The same rhythm and pitches, but it starts on another one |
| Every 3rd pitch, Every 2nd pitch, Every 5th pitch | Reads the pitches in jumps, so it turns into another tune of the same notes |
| Moves × 2, Moves × ½, Moves × 3 | Its moves become larger or smaller around the first note |
| Neighbor +1 every 2, Neighbor −1 every 2, Neighbor +2 every 2 | Some notes become the neighbor of the one before, which turns jumps into figures |
| Half step under every 2, Half step over every 2, Half step under every 3 | Slides into some notes from a half step away, in the key or not |
| Octave up every 2, Octave down every 2, Octave up every 3 | Some notes leap an octave and the line breaks into two |
| Climb, Fall, Hill | The same pitches put in order |

**Scale**: other notes to choose from, up to another key or none.

| It starts with | The rule |
| --- | --- |
| C Dorian, C Phrygian, C Mixolydian | Another mode of the major scale on the same home |
| C Mixolydian ♭6, C Locrian ♮2, C Melodic minor | A mode of melodic minor, which jazz plays over altered chords |
| C Harmonic minor, C Dorian ♯4, C Phrygian ♮3 | A mode of harmonic minor, with its wide step |
| C Harmonic major, C Dorian ♭5, C Phrygian ♭4 | A mode of harmonic major, bright and dark at once |
| C Hungarian minor, C Double harmonic, C Lydian ♯2♯6 | A mode of the double harmonic scale, with two wide steps |
| C Minor pentatonic, C Suspended, C Hirajoshi | Five or six notes, so there is air between them |
| C Only fourths, C Whole tones, C Augmented | The same from many of its notes, so home blurs |
| In G, In F, In D | The whole tune goes to another key while the chords stay |
| Twelve tones 1, Twelve tones 2, Twelve tones 3 | No note comes back before all twelve were heard, so nothing is home |

**Rhythm**: when it plays.

| It starts with | The rule |
| --- | --- |
| 3 notes turning, 5 notes turning, 4 notes turning | A few pitches turn over the rhythm and never line up with it |
| 3 3 2, 3 2 3, 4 3 3 3 3 | Long and short hits that push against the beat |
| Every 3 steps, Every 2 steps, Every 5 steps | The same distance all the time, across the beat |
| 2 steps later, 1 step later, 3 steps later | The same tune, and the bar falls somewhere else in it |
| Lean over the bar | Holds into the next bar, so the chord changes under it |
| Breathe 30%, Breathe 50%, Breathe 20% | The silence lets the last note ring |
| Speed × 1/2, Speed × 2, Speed × 2/3 | The same tune at another speed |
| 5 over 16, 5 over 12, 5 over 14 | So many hits, as evenly as they come |
| Rhythm backwards, Hits where it rests | The rhythm from its end to its start, and the pitches as they were |
| Say all again +1, Say every 2 again +1, Say every 3 again +1 | Each note is said again right away, like an echo |
| Without every 3, Only every 3, Without every 2 | Leaves some notes out |
| 3 loud in 9, 2 loud in 7, 3 loud in 8 | The loud hits loop at a length of their own |
| Golden steps, Rabbits, Never three alike | A rule of numbers chooses the steps |
| With another track, between another track | Takes the rhythm of another part |

**Chords**: how it goes with the chords.

| It starts with | The rule |
| --- | --- |
| Never move | The same note feels different over each chord |
| Soften the clashes | Only a note that rubs steps aside |
| Outline the chords | The line alone lets you hear which chord plays |
| Go with the chords | The line and the chord travel together |
| Only colors | Every note is outside the chord and none rubs |
| A third over the chords | Travels with the chord, and never on its root |
| Against the chords | Goes down when the chord goes up |
| Ahead of the chords | Plays the next chord a beat before it comes |
| Behind the chords | Holds on to the chord before for a beat |
| Half step outside | Weak steps lean on each chord note from a half step under it |
| One note, One note 2, One note 3 | The same note means something else over each chord |
| Hold a color, Hold a color 2, Hold a color 3 | A long note just outside the chord feels open, as if it is not finished |
| Roll 1234, Roll 1324, Roll 1432 | The notes of the chord in an order |
| Thirds and sevenths, Only thirds, Only sevenths | Stays on one or two notes of each chord, so you hear how they lead on |
| Triad on the 9, Triad on the ♭3, Minor triad on the ♭3 | Plays another chord over each one that is there, from near to far outside |
| Slip +1 in the last three beats, Slip +1 in the last half, Slip −1 in the last three beats | Part of each bar slips out of the key and comes back |

**Form**: how it goes on.

| It starts with | The rule |
| --- | --- |
| New end, down home, New end, up home, New end, down to the fifth | The start comes again and its end is new, like an answer |
| Answer −2, Answer +2, Answer −3 | The same shape comes again somewhere else |
| Walk down home, Walk up home, Walk down home (3) | Small steps to the home note say that the phrase is over |
| Answer upside down, Answer backwards, Answer with a rest | What comes back is the same, turned around |
| Ladder +1, Ladder +1 half steps, Ladder −1 | The same bar four times, each a little further |
| AABA, AABA −2, AABA +4 | One bar goes somewhere else, and the others bring it back |
| Build up, Build from the end, Fall apart | One note more each time, until all of it is there |
| Slide 1 step a bar, Slide 2 steps a bar, Slide 3 steps a bar | Each time it comes some steps later, until it meets the bar again |
| Every 12 steps, Every 14 steps, Every 20 steps | Starts over at a length of its own, so it takes long to meet the bar |
| Moving hits, Steady hits, Never the same | What is new from round to round |

## Melody, lines together

`melodyTogether.ts`. The open line is the one the others are made from.

**Copies**: one tune several times.

| It starts with | The rule |
| --- | --- |
| One after another +3, One after another +2, One after another +4 | The same tune again a moment later |
| +4, moved +4, +8, moved +4, +3, moved +4 | The same tune later and somewhere else in the scale |
| Upside down +4, Backwards +4, Upside down +3 | The same tune later and turned around |
| Speeds 1 and 1/2, Speeds 1 and 2, Speeds 1 and 2/3 | The same tune at several speeds at once |
| Slide apart by 1, Slide apart by 2, Slide apart by 3 | They start as one, drift apart, and meet again much later |

**Voices**: lines that go along with the first.

| It starts with | The rule |
| --- | --- |
| Sing along −2, Sing along −5, Sing along +2 | Voices that move together make a simple tune fuller |
| Bells −1, Bells +1, Bells −2 | The other voice only has notes of the chord, the next one to the tune (Arvo Pärt’s tintinnabuli) |
| Fill the gaps, Fill the gaps 2, Fill the gaps 3 | Each line plays where the others rest, so they share one tune |
| Mirror, Mirror +2, Mirror +4 | One goes down when the other goes up, from the same note |
| Hocket, Hocket by 2, Hocket by 3 | One tune dealt out note by note, so no line has it alone |
| Roots held, Fifths held, Sevenths held | Long notes for the tune to stand on |
| Every 2nd note, held, Every 3rd note, held, Every 4th note, held | A slower version of the same tune under it: only some of its notes, held |

**Lengths**: where each one starts over, and who listens to whom.

| It starts with | The rule |
| --- | --- |
| All one bar, Lengths 16 12, Lengths 16 15 14 13 | Each line starts over at its own length, so they take long to meet |
| Step aside, Meet | Every line only starts later, where it meets the fewest hits of the others |
| Each starts +2, Each starts +1, Each starts +3 | Every line keeps its tune and comes in after the one before |
| Keep out of the way, Land together, Answer each hit | The others go on listening to the first line while it changes |

## Number rules

They choose steps by counting, and none of them fits a bar.

| Name | Steps it chooses |
| --- | --- |
| Golden steps | One and two steps apart in the order of the golden ratio |
| Rabbits | Gaps of 2 and 3 in the order of the Fibonacci word |
| Never three alike | The Thue-Morse sequence, which never says the same thing three times in a row |
| No gap twice | Every two hits are another distance apart (a Golomb ruler) |
| Widening | Each gap is one step longer than the last |
| Closing in | Each gap is one step shorter than the last |
| Primes | Only on the prime numbers |
| Square root of 2 | A pulse that no grid can hold, put on the nearest steps |
