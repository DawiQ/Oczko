// English: the computer characters.
import type { pl } from "../pl";

export const personas: typeof pl.personas = {
  zosia: {
    name: "Zoe", withName: "Zoe", label: "Beginner", blurb: "Draws while the cards look nice",
    says: {
      hello: "Can I deal?",
      hit: "One more!",
      stand: "That's enough for me.",
      bust: "Oops. Too many.",
      win: "I got a point! I got a point!",
      wow: "Oh, wow!",
      yours: "Pretty!",
    },
  },
  kuba: {
    name: "Jake", withName: "Jake", label: "Easy", blurb: "Stays as early as 14",
    says: {
      hello: "Right, let's go.",
      hit: "Go on, then.",
      stand: "I'm good.",
      bust: "Oh, come on…",
      win: "There you go.",
      wow: "Seriously?",
      yours: "Fair enough.",
    },
  },
  witek: {
    name: "Vince", withName: "Vince", label: "Daredevil", blurb: "Draws up to 20, often goes bust",
    says: {
      hello: "I've got a good feeling today.",
      hit: "One more. What could go wrong?",
      stand: "Fine. That'll do. This time.",
      bust: "So that's what could go wrong.",
      win: "What did I tell you?",
      wow: "Now that's more like it.",
      yours: "Luck. Pure luck.",
    },
  },
  hela: {
    name: "Hattie", withName: "Hattie", label: "Careful", blurb: "Doesn't like risk — stays at 16",
    says: {
      hello: "Sit down, dears, sit down.",
      hit: "Go on, one more. A little one.",
      stand: "That'll do me nicely.",
      bust: "What did I do that for?",
      win: "Slow and steady, that's me.",
      wow: "Good heavens!",
      yours: "Well done, dear.",
    },
  },
  ola: {
    name: "Ollie", withName: "Ollie", label: "Medium", blurb: "Plays it sensibly, stays at 17",
    says: {
      hello: "Just the one match. Really.",
      hit: "I'll take one.",
      stand: "That's enough.",
      bust: "Statistically, it had to happen.",
      win: "Common sense pays off.",
      wow: "Two aces? I don't believe it.",
      yours: "Good work.",
    },
  },
  marek: {
    name: "Mark", withName: "Mark", label: "Hard", blurb: "Watches who is still in the game",
    says: {
      hello: "Let's play.",
      hit: "Card.",
      stand: "Enough.",
      bust: "Oh well.",
      win: "Mhm.",
      wow: "Huh!",
      yours: "Not bad.",
    },
  },
  profesor: {
    name: "Professor", withName: "Professor", label: "Expert", blurb: "Works out the chances before every move",
    says: {
      hello: "Have we got chalk? A notebook?",
      hit: "Let's test a hypothesis.",
      stand: "I shall stop here.",
      bust: "Hypothesis disproved.",
      win: "As was to be shown.",
      wow: "Fascinating!",
      yours: "Full marks.",
    },
  },
  hrabia: {
    name: "The Count", withName: "the Count", label: "Master", blurb: "Weighs thousands of deals per move",
    says: {
      hello: "May I join you?",
      hit: "If you please.",
      stand: "Thank you, that will do.",
      bust: "Outrageous.",
      win: "A trifle.",
      wow: "Hats off!",
      yours: "Congratulations. Sincerely.",
    },
  },
};
