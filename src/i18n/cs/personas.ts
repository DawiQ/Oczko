// Czech: the computer characters.
import type { pl } from "../pl";

export const personas: typeof pl.personas = {
  zosia: {
    name: "Zuzka", withName: "Zuzkou", label: "Začátečnice", blurb: "Bere, dokud jsou karty hezké",
    says: {
      hello: "Můžu rozdávat?",
      hit: "Ještě jednu!",
      stand: "Mně už to stačí.",
      bust: "Jejda. Moc.",
      win: "Mám bod! Mám bod!",
      wow: "Ty jo!",
      yours: "Paráda!",
    },
  },
  kuba: {
    name: "Kuba", withName: "Kubou", label: "Snadný", blurb: "Končí už na 14",
    says: {
      hello: "Tak jedem.",
      hit: "Dobrý, dej sem.",
      stand: "Zůstávám.",
      bust: "Ale ne…",
      win: "Prosím pěkně.",
      wow: "Vážně?",
      yours: "Tak jo.",
    },
  },
  witek: {
    name: "Vítek", withName: "Vítkem", label: "Riskér", blurb: "Táhne až do 20, často má přes",
    says: {
      hello: "Dneska mám čuch.",
      hit: "Ještě jednu. Co se může pokazit?",
      stand: "Dobře. Tentokrát stačí.",
      bust: "Tak tohle se mohlo pokazit.",
      win: "Vždyť to říkám.",
      wow: "Tak tohle beru.",
      yours: "Klika. Čistá klika.",
    },
  },
  hela: {
    name: "Hela", withName: "Helou", label: "Opatrná", blurb: "Nemá ráda riziko — končí na 16",
    says: {
      hello: "Sedněte si, sedněte.",
      hit: "No, ještě jednu. Malou.",
      stand: "Mně to bohatě stačí.",
      bust: "To mi byl čert dlužen.",
      win: "Pomalu, ale jistě.",
      wow: "Propána!",
      yours: "Bravo, bravo.",
    },
  },
  ola: {
    name: "Olina", withName: "Olinou", label: "Střední", blurb: "Hraje rozumně, končí na 17",
    says: {
      hello: "Jen jednu partii. Vážně.",
      hit: "Beru.",
      stand: "Stačí.",
      bust: "Statisticky to muselo přijít.",
      win: "Rozum se vyplácí.",
      wow: "Dvě esa? To snad ne.",
      yours: "Dobrá práce.",
    },
  },
  marek: {
    name: "Marek", withName: "Markem", label: "Těžký", blurb: "Sleduje, kdo je ještě ve hře",
    says: {
      hello: "Hrajeme.",
      hit: "Kartu.",
      stand: "Stačí.",
      bust: "Smůla.",
      win: "Mhm.",
      wow: "Hm!",
      yours: "Slušné.",
    },
  },
  profesor: {
    name: "Profesor", withName: "Profesorem", label: "Expert", blurb: "Před každým tahem odhaduje šance",
    says: {
      hello: "Křída je? Sešit je?",
      hit: "Zkusme jednu hypotézu.",
      stand: "Zde se zastavím.",
      bust: "Hypotéza vyvrácena.",
      win: "Což bylo dokázati.",
      wow: "Fascinující!",
      yours: "Za jedna.",
    },
  },
  hrabia: {
    name: "Hrabě", withName: "Hrabětem", label: "Mistr", blurb: "Na každý tah zváží tisíce rozdání",
    says: {
      hello: "Smím přisednout?",
      hit: "Prosím jednu.",
      stand: "Děkuji, to stačí.",
      bust: "Skandál.",
      win: "Maličkost.",
      wow: "Klobouk dolů!",
      yours: "Gratuluji. Upřímně.",
    },
  },
};
