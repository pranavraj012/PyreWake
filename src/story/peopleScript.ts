// Every word the people say, in one place. Their conversations (story/people/*.ts) cue lines from here by name;
// change the words here, never in the people's files. Register: STYLE.md (thou, thee, thy before a consonant,
// thine before a vowel; verbs with -est or -st after thou; few old words a line).

export const AMMAJI = {
  name: 'Ammaji',
  sub: 'the Ash-Reader',
  meet: [
    'Come closer, keeper. I am Ammaji. I read the names left in the ash.',
    'The dead cannot rest while their bodies lie unburned. That is why the pyres must be tended.',
    'Begin with the Hanged King. Follow the Banyan Road through the Ashfields to his court.',
    'Take this Name-bead. Bring me three, and I can strengthen thee for the road.',
  ],
  hub: ['Thou art back, and not yet ash. Sit. What wouldst thou have of me?'],
  meetReturned: [
    'I am Ammaji. I read the names left in the ash. I felt thy fire on the road.',
    'Take this Name-bead. Bring me three, and I can strengthen thee.',
  ],
  roads: {
    king: ['Follow the Banyan Road through the Ashfields. The Hanged King waits in the court beyond the Gravedigger’s yard.'],
    river: ['The road beyond the King’s court leads down to the Ghats. Free the ferry, then cross the river.'],
    hours: ['Cross from the ferry to the Hill Road. Follow it through the sick-houses to the Sister of Hours.'],
    unburned: ['Take the east gate here at the Last Pyre. Follow the Burning Street to the procession. The Herald bars its court.'],
    ember: [
      'Four names are free. The south gate is open now. Go through it to the first pyre, beneath this ground.',
      'The First Ember has held its own keeper’s name since the first night. Give that name its rites, and the city can see morning.',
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
    'The King is burned. Morning has reached his court, but the river and the hill are still held in night.',
    'The road to the Ghats is open. Seek the Ferryman there; the dead are waiting for their crossing.',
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
