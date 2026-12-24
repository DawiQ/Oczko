// Ukrainian: texts of the "home" area (the lobby, the tab bar, the settings).
import type { pl } from "../pl";

export const home: typeof pl.home = {
  logoA11y: "Oczko — польська гра в 21",
  settings: "Налаштування",
  friends: "З друзями",
  friendsA11y: "З друзями через Wi‑Fi",
  training: "Тренування",
  houseRules: "Твої домашні правила",
  change: "Змінити",
  history: "Історія",
  /** A row for screen readers: a name and what a tap does */
  rowA11y: (title: string, subtitle: string) => `${title}. ${subtitle}`,
  /** The page of the notebook on the table: what is played. */
  today: "Сьогодні граємо",
  deal: "Роздати карти",
  seats: {
    who: "Хто сідає?",
    add: "Додати стілець",
    remove: "Прибрати стілець",
  },
  resume: {
    title: "Незавершена партія",
    button: "Граємо далі",
    /** Leaves it lying and sets up another one. */
    fresh: "Спочатку",
    scores: (list: { name: string; score: number }[]) => `Бали: ${list.map((x) => `${x.name} ${x.score}`).join(", ")}`,
  },
  tabs: {
    play: "Стіл",
    profile: "Профіль",
    rules: "Правила",
  },
  settingsSheet: {
    title: "Налаштування",
    sound: "Звук",
    haptics: "Вібрація",
    trainer: "Тренер за столом",
    trainerSub: "Ризик перебору й шанси на виграш під час ходу",
    banter: "Репліки суперників",
    banterSub: "Короткі коментарі в хмаринках за столом",
    pace: "Темп суперників",
    slow: "Повільний",
    normal: "Звичайний",
    fast: "Швидкий",
    houseRules: "Твої домашні правила",
    resetTips: "Показати поради знову",
    resetTipsSub: "Підказки в перших ситуаціях",
    language: "Мова",
    /** "Автоматично (Українська)": the phone's language. */
    languageAuto: (current: string) => `Автоматично (${current})`,
  },
};
