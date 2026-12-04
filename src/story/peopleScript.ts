// Every word the people say, in one place. Their conversations (story/people/*.ts) cue lines from here by name;
// change the words here, never in the people's files. Register: STYLE.md (thou, thee, thy before a consonant,
// thine before a vowel; verbs with -est or -st after thou; few old words a line).

export const AMMAJI = {
  name: 'Ammaji',
  sub: 'the Ash-Reader',
  meet: [
    'Warm your hands, keeper. I am Ammaji. I read the names left in the ash.',
    'Five pyres here have gone cold. The first belongs to the Hanged King. His dead are still walking.',
    'Take the north gate into the Ashfields. The Banyan Road ends at his court. Give him his rites there.',
    'Keep this name-bead. Bring me three, and I can help you survive the road.',
  ],
  hub: ['Thou art back, and not yet ash. Sit. What wouldst thou have of me?'],
  meetReturned: [
    'I am Ammaji. I read the names left in the ash. I felt thy fire on the road.',
    'Take this Name-bead. Bring me three, and I can strengthen thee.',
  ],
  roads: {
    king: ['Take the north gate into the Ashfields and follow the Banyan Road. The King’s court is beyond the Gravedigger’s yard.'],
    river: ['Go past the King’s court and down to the Ghats. Follow the waterfront to the Toll Quay. The Ferryman is keeping the boats there.'],
    hours: ['Take the ferry from the Toll Quay. On the far bank, climb the Hill Road through the sick-houses. The Sister is still inside the Waiting House.'],
    unburned: ['Take the east gate here at the Last Pyre. Follow Burning Street through the cloth market. The Herald guards the procession’s court at the top of the rise.'],
    ember: [
      'Four pyres are burning. The south gate opens now. The steps beyond it lead down to the old furnace.',
      'The First Ember still holds the name of the keeper who lit it. Speak that name at the fire and finish their rites. Then we can see morning.',
    ],
    rest: [
      'I saw the sun rise over the river. The first keeper is at rest, and the city’s dead can sleep at last.',
      'The roads are open. Walk them if thou wilt, or rest here a while.',
    ],
  },
  replies: {
    lore: 'Read my ash.',
    beads: 'Here are three name-beads.',
    shop: 'Show me what thou hast for sale.',
    leave: 'Nothing. I am going.',
    road: 'Where should I go?',
  },
  lore: [
    'The ash remembers a life before thy fire. Thy name is missing; the river took it.',
    'I cannot read more yet. Bring me three Name-beads, and I can strengthen thee.',
  ],
  beadsThanks: [
    'The beads have given thee strength. Thou canst bear more harm now.',
    'Rest at a shrine before setting out. The road still holds the unburned dead.',
  ],
  kingWord: [
    'The smoke has lifted over the King’s court. Down at the river, I still see the boats piling up.',
    'Take the road out of the court to the Ghats. Find the Ferryman at the Toll Quay and get the dead across.',
  ],
};

export const LOHAR = {
  name: 'Lohar',
  sub: 'the Smith',
  meet: [
    'A keeper. Good. I feared the Gravedigger would find me first.',
    'I am Lohar. I forge the pyre-iron left among the ashes.',
    'Thy blade is chipped. Bring me Kauri and I will sharpen it. The greater work needs pyre-iron too.',
    'I can reach the Last Pyre from here. Find me there when your blade needs work.',
  ],
  pit: ['Back again. Show me thy blade, if it needs work.'],
  atHub: ['I have set up my forge here at the Last Pyre. Bring thy blade whenever it needs work.'],
  replies: {
    wares: 'Show me thy wares.',
    farewell: 'Farewell.',
  },
  kingWord: [
    'The King is burned. I heard the court fall quiet.',
    'My forge is at the Last Pyre. Bring me any iron you find on the road.',
  ],
};
