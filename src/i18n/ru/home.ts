// Russian: texts of the "home" area (the lobby, the tab bar, the settings).
import type { Tab } from "../../home/TabBar";
import type { pl } from "../pl";

export const home: typeof pl.home = {
  logoA11y: "Oczko — польская игра в 21",
  settings: "Настройки",
  friends: "С друзьями",
  friendsA11y: "С друзьями по Wi‑Fi",
  training: "Тренировка",
  houseRules: "Твои домашние правила",
  change: "Изменить",
  history: "История",
  /** A row for screen readers: a name and what a tap does */
  rowA11y: (title: string, subtitle: string) => `${title}. ${subtitle}`,
  /** The page of the notebook on the table: what is played. */
  today: "Сегодня играем",
  deal: "Раздать карты",
  seats: {
    who: "Кто садится?",
    add: "Поставить стул",
    remove: "Убрать стул",
  },
  resume: {
    title: "Незаконченная партия",
    button: "Играем дальше",
    /** Leaves it lying and sets up another one. */
    fresh: "Заново",
    scores: (list: { name: string; score: number }[]) => `Баллы: ${list.map((x) => `${x.name} ${x.score}`).join(", ")}`,
  },
  tabs: {
    play: "Стол",
    profile: "Профиль",
    rules: "Правила",
  } as Record<Tab, string>,
  settingsSheet: {
    title: "Настройки",
    sound: "Звук",
    haptics: "Вибрация",
    trainer: "Тренер за столом",
    trainerSub: "Риск перебора и шансы на победу во время хода",
    banter: "Реплики соперников",
    banterSub: "Короткие комментарии в облачках за столом",
    pace: "Темп соперников",
    slow: "Медленный",
    normal: "Обычный",
    fast: "Быстрый",
    houseRules: "Твои домашние правила",
    resetTips: "Показать советы заново",
    resetTipsSub: "Подсказки, когда что-то случается впервые",
    language: "Язык",
    /** "Автоматически (Русский)": the phone's language. */
    languageAuto: (current: string) => `Автоматически (${current})`,
  },
};
