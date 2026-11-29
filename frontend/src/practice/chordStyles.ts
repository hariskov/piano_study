// The styles the backend can practise as progressions (session.start "progression"), with what to tell a beginner.
export const CHORD_STYLES: readonly { code: string; name: string; progression: string; explanation: string }[] = [
  { code: "pop", name: "Pop", progression: "I – V – vi – IV · in C: C G Am F", explanation: "The four chords behind countless pop songs." },
  { code: "rock", name: "Rock", progression: "I5 – IV5 – V5 – IV5 · in C: C5 F5 G5 F5", explanation: "Power chords: just the root and the fifth, strong and simple." },
  { code: "fifties", name: "50s / doo-wop", progression: "I – vi – IV – V · in C: C Am F G", explanation: "The 1950s ballad progression." },
  { code: "blues", name: "Blues", progression: "12-bar blues: I7 I7 I7 I7 · IV7 IV7 I7 I7 · V7 IV7 I7 V7", explanation: "Twelve bars of 7th chords on the first, fourth and fifth notes of the key." },
  { code: "jazz", name: "Jazz", progression: "ii7 – V7 – Imaj7 · in C: Dm7 G7 Cmaj7", explanation: "The ii–V–I, the most common move in jazz." },
  { code: "ragtime", name: "Ragtime", progression: "I – VI7 – II7 – V7 · in C: C A7 D7 G7", explanation: "Each 7th chord leads to the next, back home to the start." },
  { code: "boogie", name: "Boogie-woogie", progression: "12-bar blues with 6th chords · in C: C6 … F6 … G7", explanation: "The blues with bright 6th chords, as boogie-woogie pianists play it." },
];
