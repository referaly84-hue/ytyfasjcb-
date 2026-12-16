// @ts-nocheck
// Coach/player speech personas, MOTM/halftime/fallback/AI interviews & round/month awards
// Extracted from server.ts (40 top-level statements).



export function registerInterviewsAwardsModule(__srvCtx: any) {
  Object.defineProperties(__srvCtx, {
    assembleMatchInterviewsFromParts: { enumerable: true, configurable: true, get: () => assembleMatchInterviewsFromParts },
    awardLineSlotPenalty: { enumerable: true, configurable: true, get: () => awardLineSlotPenalty },
    awardLineSlots: { enumerable: true, configurable: true, get: () => awardLineSlots },
    awardMatchLine: { enumerable: true, configurable: true, get: () => awardMatchLine },
    awardNormPos: { enumerable: true, configurable: true, get: () => awardNormPos },
    awardPosBucket: { enumerable: true, configurable: true, get: () => awardPosBucket },
    buildContextualInterviewAnswer: { enumerable: true, configurable: true, get: () => buildContextualInterviewAnswer },
    buildDynamicMotmInterview: { enumerable: true, configurable: true, get: () => buildDynamicMotmInterview },
    buildFallbackMatchInterviews: { enumerable: true, configurable: true, get: () => buildFallbackMatchInterviews },
    buildTeamOfMonth: { enumerable: true, configurable: true, get: () => buildTeamOfMonth },
    buildTeamOfRound: { enumerable: true, configurable: true, get: () => buildTeamOfRound },
    ensureDistinctHalftimeSides: { enumerable: true, configurable: true, get: () => ensureDistinctHalftimeSides },
    ensureRoundAwardsWithAI: { enumerable: true, configurable: true, get: () => ensureRoundAwardsWithAI },
    formatAwardMonthLabelRu: { enumerable: true, configurable: true, get: () => formatAwardMonthLabelRu },
    generateMatchInterviewsWithAI: { enumerable: true, configurable: true, get: () => generateMatchInterviewsWithAI },
    getMatchMotm: { enumerable: true, configurable: true, get: () => getMatchMotm },
    hashStrSeed: { enumerable: true, configurable: true, get: () => hashStrSeed },
    isLegacyCannedInterview: { enumerable: true, configurable: true, get: () => isLegacyCannedInterview },
    normalizeQaList: { enumerable: true, configurable: true, get: () => normalizeQaList },
    resolveCoachSpeechPersona: { enumerable: true, configurable: true, get: () => resolveCoachSpeechPersona },
    resolvePlayerSpeechPersona: { enumerable: true, configurable: true, get: () => resolvePlayerSpeechPersona },
    stripOuterQuotes: { enumerable: true, configurable: true, get: () => stripOuterQuotes },
  });

function stripOuterQuotes(s: string): string {
  let out = String(s || "").trim();
  for (let i = 0; i < 3; i++) {
    const prev = out;
    if (
      (out.startsWith("«") && out.endsWith("»")) ||
      (out.startsWith("„") && out.endsWith("“")) ||
      (out.startsWith("“") && out.endsWith("”"))
    ) {
      out = out.slice(1, -1).trim();
    } else if (
      (out.startsWith('"') && out.endsWith('"')) ||
      (out.startsWith("'") && out.endsWith("'"))
    ) {
      out = out.slice(1, -1).trim();
    }
    if (out === prev) break;
  }
  return out;
}

function hashStrSeed(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function pickBySeed<T>(arr: T[], seed: number, offset = 0): T {
  return arr[(seed + offset) % arr.length];
}

type InterviewQAItem = { question: string; answer: string };

function normalizeQaList(raw: any, minCount = 0, maxCount = 4): InterviewQAItem[] {
  if (!Array.isArray(raw)) return [];
  const out: InterviewQAItem[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const q = stripOuterQuotes(String(item.question || item.q || "")).slice(0, 220).trim();
    const a = stripOuterQuotes(String(item.answer || item.a || item.text || "")).slice(0, 520).trim();
    if (q.length >= 6 && a.length >= 8) {
      out.push({ question: q, answer: a });
      if (out.length >= maxCount) break;
    }
  }
  return out.length >= minCount ? out : [];
}

type CoachVoiceArchetype =
  | "blunt_ironic"
  | "fiery_emotional"
  | "strict_demanding"
  | "calm_restraint"
  | "analytical_pragmatic"
  | "open_passionate";

type PlayerVoiceArchetype =
  | "hothead_edgy"
  | "veteran_leader"
  | "young_hungry"
  | "stoic_concise"
  | "flair_expressive";

function resolveCoachSpeechPersona(coach: any, seed = 0): {
  archetype: CoachVoiceArchetype;
  label: string;
  promptGuide: string;
} {
  const nameL = String(coach?.name || "").toLowerCase();
  const tempL = String(coach?.temperament || "").toLowerCase();
  const styleL = String(coach?.styleTitle || coach?.style || coach?.tactic || "").toLowerCase();
  const natL = String(coach?.nationality || "").toLowerCase();

  let archetype: CoachVoiceArchetype;
  if (/карпин/.test(nameL) || /харизмат|иронич|остр|прямолин|дерзк/.test(tempL)) {
    archetype = "blunt_ironic";
  } else if (/станкович|тедеско|абаскал|спаллет/.test(nameL) || /эмоц|вспыль|горяч|импульс|страст/.test(tempL)) {
    archetype = "fiery_emotional";
  } else if (/рахимов|мусаев|черчес|берды|син ён|талалаев|юран/.test(nameL) || /строг|требоват|жёстк|жестк|дисциплин/.test(tempL)) {
    archetype = "strict_demanding";
  } else if (/семак|шабаров|слуцк|николич|галактион|мориясу|иванкович/.test(nameL)) {
    if (/николич|галактион|мориясу|иванкович/.test(nameL) || /аналит|прагмат|опыт|систем/.test(tempL)) {
      archetype = "analytical_pragmatic";
    } else {
      archetype = "calm_restraint";
    }
  } else if (/личка|осиньк|игнашев/.test(nameL) || /открыт|атак|смел|тоталь/.test(tempL + " " + styleL)) {
    archetype = "open_passionate";
  } else if (/аналит|прагмат|расчёт|опыт/.test(tempL)) {
    archetype = "analytical_pragmatic";
  } else if (/сдержан|спокой|уравновеш|выдерж/.test(tempL)) {
    archetype = "calm_restraint";
  } else {
    const pool: CoachVoiceArchetype[] = [
      "blunt_ironic",
      "fiery_emotional",
      "strict_demanding",
      "calm_restraint",
      "analytical_pragmatic",
      "open_passionate"
    ];
    archetype = pool[Math.abs(seed) % pool.length];
  }

  const guides: Record<CoachVoiceArchetype, { label: string; promptGuide: string }> = {
    blunt_ironic: {
      label: "язвительно-прямолинейный",
      promptGuide: "Манера речи: жёсткая прямота, сухая ирония и сарказм. Ненавидит банальные вопросы — отвечает короткими рублеными фразами, может переспросить журналиста («А вы сами игру смотрели?»), поддеть прессу или честно назвать провал провалом без сглаживания углов."
    },
    fiery_emotional: {
      label: "взрывной и горячий",
      promptGuide: "Манера речи: на голом нерве и адреналине, короткие эмоциональные выплески, реплики с «!»; яростно защищает раздевалку или закипает из-за ошибок, судейских пауз и безволия. Говорит сердцем, иногда на грани срыва, не прячется за дипломатией."
    },
    strict_demanding: {
      label: "жёсткий и требовательный",
      promptGuide: "Манера речи: строгий, сухой, бескомпромиссный тон командира. Фиксирует конкретные просчёты в дисциплине и стыках, не терпит самодовольства даже после побед, может открыто пригрозить скамейкой тем, кто выключился из эпизода."
    },
    calm_restraint: {
      label: "сдержанный с холодком",
      promptGuide: "Манера речи: внешне ровный, тихий, без истерик и громких лозунгов; на колкие провокации отвечает коротко, сдержанно, но колюче и с достоинством — одной плотной фразой ставит журналиста на место, при этом не раздаёт дешёвого позитива."
    },
    analytical_pragmatic: {
      label: "холодный тактик-аналитик",
      promptGuide: "Манера речи: разбор по фазам, зонам, подборам и заменам, без соплей и общих слов. Если журналист задаёт дилетантский или провокационный вопрос — спокойно, чуть свысока разбирает эпизод на детали и указывает, что именно пошло не так."
    },
    open_passionate: {
      label: "открытый и живой",
      promptGuide: `Манера речи: искренний, разговорчивый, живой${natL && !/росси|белорус|украин|казах/.test(natL) ? " (с лёгкой прямой простотой иностранного специалиста без канцелярита)" : ""}; открыто говорит о риске, зрелище, ошибках своих и чужих, не боится самоиронии и честных признаний про нервы на бровке.`
    }
  };

  return {
    archetype,
    label: guides[archetype].label,
    promptGuide: guides[archetype].promptGuide
  };
}

function resolvePlayerSpeechPersona(pObj: any, pos = "ЦП", ageRaw?: any, seed = 0): {
  archetype: PlayerVoiceArchetype;
  label: string;
  promptGuide: string;
} {
  const charL = String(pObj?.character || "").toLowerCase();
  const styleL = String(pObj?.style || "").toLowerCase();
  const natL = String(pObj?.nation || pObj?.nationality || "").toLowerCase();
  const age = Number(ageRaw ?? pObj?.age ?? 25) || 25;
  const posU = String(pos || pObj?.pos || "ЦП").toUpperCase();

  let archetype: PlayerVoiceArchetype;
  if (/дерзк|жёстк|жестк|вспыль|упрям|конфликт|остр|прямолин|нетерп|бунтар|агресс|эмоц/.test(charL)) {
    archetype = "hothead_edgy";
  } else if (/лидер|вожак|капитан|опыт|авторитет|боев|характер|волев/.test(charL) || age >= 29) {
    archetype = "veteran_leader";
  } else if (age <= 21 || /молод|скромн|нервн|застенч|голодн|старат|горяч/.test(charL)) {
    archetype = "young_hungry";
  } else if (posU === "ВР" || posU === "GK" || /хладнокров|спокой|выдерж|сдержан|молчалив|суров|работяг/.test(charL)) {
    archetype = "stoic_concise";
  } else if ((natL && !/росси|белорус|казах/.test(natL)) || /креатив|технич|кураж|уверен|амбиц|артист|ярк|смел/.test(charL + " " + styleL)) {
    archetype = "flair_expressive";
  } else {
    const pool: PlayerVoiceArchetype[] = [
      "hothead_edgy",
      "veteran_leader",
      "young_hungry",
      "stoic_concise",
      "flair_expressive"
    ];
    archetype = pool[Math.abs(seed) % pool.length];
  }

  const guides: Record<PlayerVoiceArchetype, { label: string; promptGuide: string }> = {
    hothead_edgy: {
      label: "колючий и вспыльчивый",
      promptGuide: "Манера игрока: на взводе, язвительный, без фильтра. Огрызается на неудобные вопросы, открыто злится на судей, промахи или бардак на поле, может бросить встречный вопрос («Вы сами-то видели этот стык?») или обрезать разговор."
    },
    veteran_leader: {
      label: "жёсткий ветеран раздевалки",
      promptGuide: "Манера игрока: тяжёлый голос авторитета из раздевалки — без розовых очков, напрямую называет вещи своими именами («развалились на 10 минут», «так в футбол не играют»), требует ответственности от партнёров и от себя."
    },
    young_hungry: {
      label: "живой и нефильтрованный молодой",
      promptGuide: "Манера игрока: ещё не натренирован штампами пресс-службы — говорит сбитым дыханием на живом адреналине, искренне выпаливает про мандраж, злость на себя, подсказ тренера или радость без фальшивой скромности."
    },
    stoic_concise: {
      label: "сухой и немногословный",
      promptGuide: "Манера игрока: суровый, лаконичный, без лишних эмоций и красивых оборотов. Короткие рубленые фразы («Забей мы свои два — вопросов бы не было»), раздражается от пустого хайпа и журналистской драмы."
    },
    flair_expressive: {
      label: "эмоциональный и азартный",
      promptGuide: `Манера игрока: живой, эмоциональный, с драйвом${natL && !/росси|белорус|казах/.test(natL) ? " (прямые энергичные фразы без канцеляризмов)" : ""}; говорит про кураж, трибуны, жёсткие стыки и самолюбие, не стесняется самоиронии или дерзкой уверенности.`
    }
  };

  return {
    archetype,
    label: guides[archetype].label,
    promptGuide: guides[archetype].promptGuide
  };
}

function buildMatchPainPointsNote(params: {
  events: any[];
  homeName: string;
  awayName: string;
  hg: number;
  ag: number;
  htH: number;
  htA: number;
  stats?: any;
  derby?: boolean;
}): string[] {
  const { events = [], homeName, awayName, hg, ag, htH, htA, stats, derby } = params;
  const hooks: string[] = [];
  const goals = events.filter((e: any) => e?.type === "goal" || e?.type === "own_goal");
  const reds = events.filter((e: any) => e?.type === "red" || e?.type === "second_yellow");
  const vars = events.filter((e: any) => e?.type === "var" || e?.type === "ref_error" || e?.disallowedGoal);
  const penMisses = events.filter((e: any) => e?.type === "pen_miss");
  const lateGoals = goals.filter((e: any) => Number(e?.min || 0) >= 80);
  const ownGoals = goals.filter((e: any) => e?.type === "own_goal");
  const earlySubs = events.filter((e: any) => e?.type === "sub" && Number(e?.min || 0) <= 55);
  const hT = stats?.teams?.home || {};
  const aT = stats?.teams?.away || {};

  if (htH > htA && hg <= ag) {
    hooks.push(`«${homeName}» вела к перерыву (${htH}:${htA}), но упустила преимущество во 2-м тайме (${hg}:${ag}) — жёсткий повод спросить тренера и игроков о провале после перерыва.`);
  }
  if (htA > htH && ag <= hg) {
    hooks.push(`«${awayName}» вела к перерыву (${htH}:${htA}), но развалилась/отдала матч во 2-м тайме (${hg}:${ag}) — неудобный вопрос о характере и заменах.`);
  }
  if (goals.length >= 2) {
    for (let i = 1; i < goals.length; i++) {
      if (goals[i].team !== goals[i - 1].team && Number(goals[i].min || 0) - Number(goals[i - 1].min || 0) <= 7) {
        const lostFocus = goals[i].team === "home" ? awayName : homeName;
        hooks.push(`Быстрый ответный мяч: «${lostFocus}» пропустила на ${goals[i].min}' сразу после своего гола (${goals[i - 1].min}') — повод уколоть за потерю концентрации.`);
        break;
      }
    }
  }
  if (lateGoals.length) {
    const lg = lateGoals[lateGoals.length - 1];
    hooks.push(`Развязка на ${lg.min}-й минуте — острый вопрос про нервы, усталость и ошибки в концовке.`);
  }
  if (reds.length) {
    const r = reds[0];
    const rSide = r.team === "home" ? homeName : awayName;
    const rPl = Array.isArray(r.players) && r.players[0] ? r.players[0] : (r.person || "игрок");
    hooks.push(`Удаление (${r.min}', ${rPl}, «${rSide}») — жёсткий вопрос про дисциплину, потерю головы или спорность красной.`);
  }
  if (vars.length) {
    hooks.push(`Спорный VAR / судейский инцидент (${vars.map((v: any) => `${v.min}'`).join(", ")}) — провокационный вопрос: мешал судья или команда сама ищет оправдания.`);
  }
  if (ownGoals.length) {
    hooks.push(`Автогол на ${ownGoals[0].min}' — крайне неловкая тема для обороны и тренера.`);
  }
  if (penMisses.length) {
    hooks.push(`Нереализованный пенальти (${penMisses[0].min}') — болезненный вопрос про нервы бьющего и упущенный шанс.`);
  }
  if (Number(hT.sot ?? 99) <= 2 && hg === 0) {
    hooks.push(`«${homeName}» почти не била в створ дома (${hT.sot ?? 0} уд. в створ) — неудобный вопрос про стерильность атаки под свист трибун.`);
  }
  if (Number(aT.sot ?? 99) <= 2 && ag === 0) {
    hooks.push(`«${awayName}» практически не создала остроты в створ (${aT.sot ?? 0}) — вопрос, зачем вообще ехали играть настолько трусливо/беззубо.`);
  }
  if (earlySubs.length) {
    const es = earlySubs[0];
    const outNm = Array.isArray(es.players) && es.players[1] ? es.players[1] : "";
    if (outNm) hooks.push(`Ранняя замена ${outNm} на ${es.min}' — можно спросить тренера, был ли это провал выбора старта.`);
  }
  if (hg === 0 && ag === 0) {
    hooks.push(`Нулевая ничья 0:0 — колкий вопрос про отсутствие риска и скучную концовку для болельщиков.`);
  }
  if (Math.abs(hg - ag) >= 3) {
    const loser = hg < ag ? homeName : awayName;
    hooks.push(`Крупный разгром ${hg}:${ag} — безжалостный вопрос тренеру «${loser}» про провал плана, стыд перед фанатами и ответственность.`);
  }
  if (derby) {
    hooks.push(`Принципиальное дерби — повышенный градус, любая осечка или ошибка воспринимается как удар по самолюбию клуба.`);
  }
  return hooks.slice(0, 6);
}

function buildDynamicMotmInterview(f: any, best: any, homeName: string, awayName: string, _coachHome: any, _coachAway: any, match?: any) {
  const hg = Number(f?.hg ?? match?.stats?.teams?.home?.g ?? 0);
  const ag = Number(f?.ag ?? match?.stats?.teams?.away?.g ?? 0);
  const pTid = best?.teamId || f?.home;
  const isHome = pTid === f?.home || best?.side === "home";
  const myTeam = best?.teamName || best?.team || (isHome ? homeName : awayName);
  const oppTeam = isHome ? awayName : homeName;
  const gf = isHome ? hg : ag;
  const ga = isHome ? ag : hg;
  const diff = gf - ga;
  const seed = hashStrSeed(`${f?.id || ""}_${best?.playerId || best?.pid || best?.name || ""}_${hg}_${ag}`);
  const goals = Number(best?.goals || 0);
  const assists = Number(best?.assists || 0);
  const saves = Number(best?.saves || 0);
  const tackles = Number(best?.tackles || 0);
  const pos = String(best?.pos || "ЦП");
  const scoreStr = `${homeName} ${hg}:${ag} ${awayName}`;
  const evs: any[] = Array.isArray(match?.events) ? match.events : [];
  const hasVarOrRef = evs.some((ev) => ev?.type === "var" || ev?.type === "ref_error" || ev?.disallowedGoal || ev?.type === "pen_miss");
  const hasRed = evs.some((ev) => ev?.type === "red");
  const cardsCount = evs.filter((ev) => ev?.type === "yellow" || ev?.type === "red").length;
  const lateConceded = evs.some((ev) => (ev?.type === "goal" || ev?.type === "own_goal") && Number(ev?.min || 0) >= 82 && ((isHome && ev?.team === "away") || (!isHome && ev?.team === "home")));
  const lateScored = evs.some((ev) => (ev?.type === "goal" || ev?.type === "own_goal") && Number(ev?.min || 0) >= 80 && ((isHome && ev?.team === "home") || (!isHome && ev?.team === "away")));
  const pCard = (best?.playerId || best?.pid) && typeof __srvCtx.player === "function" ? __srvCtx.player(best.playerId || best.pid) : null;
  const persona = resolvePlayerSpeechPersona(pCard, pos, pCard?.age, seed);
  const arch = persona.archetype;
  const stHomeShots = Number(match?.stats?.teams?.home?.sh ?? 0);
  const stAwayShots = Number(match?.stats?.teams?.away?.sh ?? 0);
  const myShots = isHome ? stHomeShots : stAwayShots;
  const oppShots = isHome ? stAwayShots : stHomeShots;
  const edgeRoll = seed % 10;

  const qa: InterviewQAItem[] = [];

  if ((diff < 0 && (hasRed || hasVarOrRef || diff <= -2) && edgeRoll <= 3) || (lateConceded && diff <= 0 && edgeRoll <= 1)) {
    qa.push(
      {
        question: `Сразу после свистка (${scoreStr}) вы буквально пролетели мимо камер — настолько стыдно за концовку или внутри раздевалки уже летели бутсы?`,
        answer: pickBySeed(
          arch === "hothead_edgy"
            ? [
                `Слушайте, ну какой к чёрту флеш-разбор после ${scoreStr}? Сами всё видели — второй тайм мы просто бросили. Всё, что я думаю, я уже высказал в лицо парням в раздевалке.`,
                `Вы серьёзно хотите, чтобы я сейчас улыбался и нёс дежурную чушь про «сделаем выводы»? При ${scoreStr} внутри всё кипит, говорить красиво тут не о чем.`
              ]
            : arch === "stoic_concise"
              ? [
                  `Шоу на камеру не будет. Табло ${scoreStr} всё сказало лучше любых комментариев — сейчас закроемся в раздевалке и будем разбирать этот провал.`,
                  `Настроение паршивое. Оправдываться перед микрофоном глупо — надо молча проглотить это и пахать.`
                ]
              : [
                  `Честно? Желания подбирать мягкие слова ноль. При ${scoreStr} хочется провалиться сквозь газон, а не давать интервью с умным видом.`,
                  `Давайте без дежурных фраз. После такого матча в раздевалке тишина и злость — мужской разговор ещё впереди.`
                ],
          seed,
          31
        )
      },
      {
        question: hasVarOrRef || hasRed
          ? `Многие на трибунах уверены, что судья и VAR сломали игру — или «${myTeam}» просто сама искала крайнего?`
          : `Вас признали лучшим игроком матча, но команда осталась с нулём — не кажется, что партнёры сегодня просто не поддержали ваш уровень?`,
        answer: hasVarOrRef || hasRed
          ? pickBySeed([
              `Если я сейчас скажу про эти паузы и свистки всё, что думаю, завтра получу бан на месяц от КДК. Но при этом сами себе мы привезли достаточно, чтобы не прятаться за судью.`,
              `Судейство пусть разбирает кто-нибудь другой, мне дисквалификация не нужна. Но вопрос в другом — какого чёрта мы сами выключились в решающих эпизодах?`
            ], seed, 32)
          : pickBySeed([
              `Заберите эту статуэтку — она мне при ${scoreStr} вообще не нужна. Лучше бы я сыграл на пятёрку, но «${myTeam}» уехала бы с очками.`,
              `Футбол — не теннис, тут один человек ничего не тащит. Ошибки допустили все вместе, делить команду на «тащил» и «провалил» я не буду.`
            ], seed, 33)
      }
    );
    return { quote: qa[0].answer, qa, tacticsComment: "", mood: "refusal" };
  }

  // Вопрос 1: острый / неудобный ракурс по игре, вкладу и болевым точкам
  if (goals >= 2) {
    qa.push({
      question: diff <= 0
        ? `Вы положили ${goals === 3 ? "хет-трик" : "дубль"} в ворота «${oppTeam}», а команда всё равно не выиграла (${scoreStr}) — внутри нет ярости на партнёров сзади?`
        : `Оформили ${goals === 3 ? "хет-трик" : "дубль"} (${scoreStr}), но в паре моментов откровенно пожадничали и не отдали на пустые — поймали звезду по ходу матча?`,
      answer: diff <= 0
        ? pickBySeed(
            arch === "hothead_edgy"
              ? [
                  `А вы как думаете?! Забить столько и всё равно уйти без победы — это бесит до скрежета зубов. В раздевалке уже жёстко поговорили про то, как нельзя так разваливаться сзади.`,
                  `Ярость есть, но в первую очередь на всех нас целиком. Нельзя требовать от атаки по четыре гола в каждом туре, чтобы хоть как-то перекрывать привозы.`
                ]
              : [
                  `Обидно до безумия, конечно. Когда столько забиваешь, ждёшь победы, а тут уходишь с чувством, что весь труд спустили впустую.`,
                  `Не буду тыкать пальцем в защитников перед камерами, но внутри всё кипит — с такими подарками сопернику побеждать невозможно.`
                ],
            seed,
            1
          )
        : pickBySeed(
            arch === "flair_expressive"
              ? [
                  `Ха, когда летит так — хочется бить даже из раздевалки! Ладно, в одном эпизоде правда стоило покатить направо, партнёры уже напомнили мне об этом со смехом.`,
                  `На кураже не всегда поднимаешь голову, каюсь. Зато три очка в кармане — значит, риск себя оправдал.`
                ]
              : arch === "stoic_concise"
                ? [
                    `Никакой звезды нет — бил тогда, когда видел створ. По делу или нет, сейчас пересмотрим на видео, но счёт ${scoreStr} на табло.`,
                    `Форвард должен брать на себя, когда чувствует момент. Если бы забил третий с того угла, вы бы это назвали «классом», а не жадностью.`
                  ]
                : [
                    `Может, в одном моменте и перетянул одеяло на себя, на адреналине это бывает. Но лучше пробить самому, чем завозить мяч до потери.`,
                    `Честно, просто чувствовал, что сегодня мяч слушается ноги — вот и стрелял при первой возможности.`
                  ],
            seed,
            2
          )
    });
  } else if (goals === 1 && assists >= 1) {
    qa.push({
      question: `У вас 1+1 против «${oppTeam}», но отрезками казалось, что «${myTeam}» играла слишком вальяжно и едва не поплатилась — что за расслабленность?`,
      answer: pickBySeed(
        arch === "veteran_leader"
          ? [
              `Согласен, пижонство на 15 минут во втором тайме чуть не стоило нам всего матча. Как только начинаем катать мяч пятками — сразу получаем по башке, пора бы это усвоить.`,
              `Счёт убаюкал, хотя я кричал ребятам не сбавлять темп. Хорошо, что в концовке вовремя проснулись и дотерпели.`
            ]
          : arch === "young_hungry"
            ? [
                `Ой, да мы не специально расслабились — просто на секунду выдохнули, а «${oppTeam}» сразу накрыла! Сердце у самого в пятки ушло, когда они перехватили пару атак.`,
                `Честно, брака у меня самого хватало, просто повезло выжать максимум в двух ключевых атаках. Но нервов потратили кучу!`
              ]
            : [
                `Не вальяжность, а банальная потеря концентрации, когда ноги забиваются. На 1+1 смотреть приятно, но за этот провал в середине мне самому стыдно.`,
                `Против «${oppTeam}» чуть дашь слабину — сразу задохнёшься под их давлением. В перерыве и после игры это обсудили довольно громко.`
              ],
        seed,
        3
      )
    });
  } else if (goals === 1) {
    qa.push({
      question: diff > 0 && oppShots > myShots + 2
        ? `Ваш гол решил встречу ${scoreStr}, но по статистике «${oppTeam}» вас перебила — внутри нет ощущения, что сегодня просто отскочили?`
        : `Вы забили важный мяч в игре ${scoreStr}, но в остальном долго выпадали из эпизодов — тяжело входили в этот матч?`,
      answer: diff > 0 && oppShots > myShots + 2
        ? pickBySeed(
            arch === "hothead_edgy"
              ? [
                  `Называйте у себя в студии это «отскоком», как хотите. Побеждает не тот, кто набил больше ударов в пустоту, а тот, кто засунул мяч в сетку и выжил в стыках.`,
                  `Отскочили? Попробуйте сами 90 минут грызть газон против «${oppTeam}», а потом расскажете про везение. Мы свои моменты дожали — и всё.`
                ]
              : [
                  `Не назову это отскоком, хотя «${oppTeam}» реально прижала нас отрезками и заставила отбиваться на характере. Красоты мало, но три очка не пахнут.`,
                  `Да, мяч мы отдали, и нервов наелись с запасом. Зато не развалились и дождались своего единственного шанса.`
                ],
            seed,
            4
          )
        : pickBySeed(
            arch === "young_hungry"
              ? [
                  `Честно? Первые минут двадцать ноги вообще ватные были, всё не в темп. Хорошо, что после гола отпустило и пошла игра.`,
                  `Тяжело было зацепиться, защитники «${oppTeam}» буквально дышать не давали. Пришлось терпеть и ждать одного коридора.`
                ]
              : [
                  `Когда соперник висит на плечах весь матч, ярким не будешь каждую минуту. Моя задача — не пропадать в решающую секунду, и там я не дрогнул.`,
                  `Игры, где всё легко, бывают только на тренировке. Здесь приходилось выгрызать каждый метр, чтобы потом дождаться одного момента.`
                ],
            seed,
            5
          )
    });
  } else if (pos === "ВР" && saves >= 3) {
    const savesWord = (saves % 10 === 1 && saves % 100 !== 11) ? "спасение" : ([2, 3, 4].includes(saves % 10) && ![12, 13, 14].includes(saves % 100)) ? "спасения" : "спасений";
    qa.push({
      question: `${saves} ${savesWord} за вечер — вы сегодня реально злились на своих защитников, которые превратили штрафную в проходной двор?`,
      answer: pickBySeed(
        arch === "hothead_edgy" || arch === "veteran_leader"
          ? [
              `А вы слышали, как я на них орал весь второй тайм? Конечно злился! С десяти метров дают расстреливать без сопротивления — так нельзя, завтра разберёмся по-мужски.`,
              `В перерыве и в концовке голос сорвал, пока пытался их расставить. Хорошо, что отбились, но с такой игрой у своих ворот долго не протянешь.`
            ]
          : [
              `Не злился, но пару ласковых в перерыве и после угловых высказать пришлось — подбор на дуге мы отдали полностью.`,
              `Работа вратаря — подчищать там, где партнёры не успели. Но столько ударов допускать нельзя, защитники и сами это прекрасно понимают.`
            ],
        seed,
        6
      )
    });
  } else if (tackles >= 3) {
    qa.push({
      question: `У вас ${tackles} отборов, пара жёстких стыков на грани карточки — не было страха подвести команду и остаться вдесятером?`,
      answer: pickBySeed(
        arch === "hothead_edgy"
          ? [
              `Если выходить на поле и бояться вступить в стык — лучше сразу идти в шахматы. Судья сегодня и так свистел каждый чих, но ноги я убирать не собирался.`,
              `Кто-то же должен показывать зубы, когда «${oppTeam}» пытается задавить тебя дома. Играл жёстко, но в рамках.`
            ]
          : [
              `На грани всегда ходишь, когда центр поля горит. Главное — включать голову после предупреждения и не лететь в безрассудный подкат сзади.`,
              `С «${oppTeam}» иначе никак: уберёшь ногу — тебя сразу сомнут. Приходилось терпеть, хоть к концовке икры уже сводило.`
            ],
        seed,
        7
      )
    });
  } else {
    qa.push({
      question: `Приз лучшего ушёл вам, хотя на табло ${scoreStr}, а ярких хайлайтов было немного — сами-то не удивлены такой награде?`,
      answer: pickBySeed(
        arch === "stoic_concise"
          ? [
              `Удивлён или нет — не я эти призы раздаю. Отпахал свои 90 минут в черновой работе, остальное — ваши журналистские рейтинги.`,
              `Без красивых финтов тоже кто-то должен закрывать дыры и грызться за подборы. Статуэтка — приятный бонус, но не более.`
            ]
          : [
              `Честно, думал отдадут кому-то из тех, кто чаще бил по воротам. Но приятно, что заметили и весь тот объём бега, который не попадает в обзоры.`,
              `Для меня важнее, что мы выдержали характер в ключевых эпизодах. Приз можно хоть в раздевалке на всех распилить.`
            ],
        seed,
        8
      )
    });
  }

  // Вопрос 2: неудобный вопрос по нерву, судейству, концовке или качеству футбола
  if (hasVarOrRef || hasRed || cardsCount >= 5) {
    const cardsWord = (cardsCount % 10 === 1 && cardsCount % 100 !== 11) ? "карточка" : ([2, 3, 4].includes(cardsCount % 10) && ![12, 13, 14].includes(cardsCount % 100)) ? "карточки" : "карточек";
    qa.push({
      question: `В матче ${cardsCount} ${cardsWord}${hasRed ? ", удаление" : ""}${hasVarOrRef ? " и постоянные споры с VAR" : ""}. Это был футбол или больше цирк с претензиями к арбитру?`,
      answer: pickBySeed(
        arch === "hothead_edgy"
          ? [
              `Местами это реально превращалось в цирк — только поймаешь темп, снова свисток и пятиминутные совещания. Не понимаю, зачем так убивать динамику.`,
              `Слушайте, я бы вам сейчас наговорил на пару штрафов, но сдержусь. Судья просто потерял нить и начал тушить пожар карточками.`
            ]
          : arch === "veteran_leader"
            ? [
                `Когда градус такой высокий, провокации неизбежны. Но сами игроки тоже хороши — бегать толпой за судьёй вместо того, чтобы возвращаться в оборону, — детсад.`,
                `Паузы бесили обе команды, пульс падает, потом все нервничают. Кто быстрее затыкался и играл в мяч, тот и выживал.`
              ]
            : [
                `Нерва точно было больше, чем чистого футбола. С этими остановками ритм рвался постоянно, приходилось заставлять себя заново включаться.`,
                `Не хочется судить арбитра — у него своя работа, у нас своя. Но эмоций в какой-то момент стало слишком много.`
              ],
        seed,
        19
      )
    });
  } else if (lateScored || lateConceded) {
    qa.push({
      question: lateConceded
        ? `На последних минутах команда просто встала или это элементарная трусость прижалась к своим воротам против «${oppTeam}»?`
        : `Дожали «${oppTeam}» на самом флажке — откуда силы, или соперник сам подарил вам этот гол?`,
      answer: lateConceded
        ? pickBySeed(
            arch === "hothead_edgy"
              ? [
                  `Не называйте это трусостью — мы наелись так, что ноги не двигались, а в голове пошла паника. Да, прижались как идиоты и получили по делу.`,
                  `Обиднее всего, что сами отдали им мяч на 85-й. Как будто выключили голову и ждали финального свистка вместо того, чтобы кусаться.`
                ]
              : [
                  `Не трусость, просто усталость ударила в голову, начали отбиваться куда попало. «${oppTeam}» таких ошибок не прощает — сами виноваты.`,
                  `Сыграли слишком трусливо в последние пять минут, тут нечего спорить. Хотели сохранить результат и сами привезли себе проблемы.`
                ],
            seed,
            21
          )
        : pickBySeed(
            arch === "young_hungry"
              ? [
                  `В концовке уже не думаешь, что икры сводит — слышишь рёв трибун и просто летишь вперёд на адреналине! Мы чувствовали, что «${oppTeam}» поплыла.`,
                  `Не знаю, откуда взялись силы — наверное, из злости, что раньше не забили. До последнего верили, что залетит.`
                ]
              : [
                  `Никаких подарков — мы их додушили физически, потому что они к 85-й минуте уже еле дышали. Вытерпели и забрали своё.`,
                  `Дождались момента, когда соперник дрогнул в простой ситуации. В таких концовках решает не техника, а кто злее.`
                ],
            seed,
            22
          )
    });
  } else if (diff > 0 && edgeRoll % 3 !== 0) {
    qa.push({
      question: pickBySeed([
        `Что сегодня на поле дало вам тот самый кураж и уверенность против «${oppTeam}»?`,
        `Какой эпизод в матче ${scoreStr} лично для вас стал переломным?`,
        `Как в раздевалке встретили этот результат (${scoreStr}) — выплеснули эмоции или сил уже не осталось?`
      ], seed, 24),
      answer: pickBySeed(
        arch === "hothead_edgy"
          ? [
              `Приятно победить ${scoreStr}, но работы впереди ещё море — пару раз сами себе чуть не привезли. Главное, что в ключевые минуты не дрогнули и показали характер.`,
              `Когда трибуны так заряжают и игра идёт на встречных курсах, сам начинаешь заводиться. Хорошая победа, но задирать нос тут точно не с чего.`
            ]
          : arch === "young_hungry"
            ? [
                `Эмоции просто зашкаливают! Когда выходишь и чувствуешь, что партнёры доверяют мяч в сложной игре против «${oppTeam}», ноги сами несут вперёд!`,
                `В раздевалке сейчас шумно и жарко — ради таких вечеров и пашешь всю неделю на базе!`
              ]
            : arch === "stoic_concise"
              ? [
                  `Переломным стал момент, когда выдержали давление и забили своё. В раздевалке всё спокойно: порадовались, выдохнули и забыли до следующего тура.`,
                  `Выполнили то, о чём договаривались. По эмоциям всё нормально — рабочая победа.`
                ]
              : [
                  `Здорово помогли трибуны в нужный отрезок, плюс партнёры здорово открывались под передачи. В раздевалке сейчас отличная живая атмосфера — все выложились.`,
                  `При ${scoreStr} самое крутое чувство — когда видишь, что вся команда бьётся друг за друга до финального свистка.`
                ],
        seed,
        24
      )
    });
  } else {
    qa.push({
      question: diff > 0
        ? `Победа ${scoreStr} вроде бы есть, но на некоторых отрезках выглядели тяжеловато — чувствовали, что «${oppTeam}» могла перевернуть игру?`
        : diff === 0
          ? `После ${scoreStr} в раздевалке кто-то доволен ничьей, или там сейчас тишина как после поражения?`
          : `После ${scoreStr} язык вообще поворачивается говорить болельщикам «спасибо за поддержку», когда игра не пошла?`,
      answer: diff > 0
        ? pickBySeed([
            `Люди покупают билеты не ради переката в концовке, так что местами сами нервничали. Результат есть, но по содержанию есть что подкрутить.`,
            `С «${oppTeam}» легко не бывает — отрезками они прилично давили. Победу забрали, но если честно — в паре моментов пришлось потерпеть на зубах.`
          ], seed, 24)
        : diff === 0
          ? pickBySeed([
              `Какое «довольны»?! Все сидят злые, как после поражения. С такими моментами обязаны были дожимать «${oppTeam}», а не уходить с одним очком.`,
              `Никто не празднует. Ничья дома/в гостях при таком сюжете ощущается как два выброшенных очка.`
            ], seed, 25)
          : pickBySeed([
              `Извиняться на камеру каждый раз легко, но болельщикам от этого не теплее. Они приходят не на наши извинения смотреть — нам остаётся только пахать и вернуть долг на поле.`,
              `При ${scoreStr} тяжело смотреть трибунам в глаза. Они гнали до последнего, а мы в решающих эпизодах подкачали.`
            ], seed, 26)
    });
  }

  // Вопрос 3 (обязательный): личный укол / трибуны / эмоции
  qa.push({
    question: f?.derby
      ? `В дерби с «${oppTeam}» было больше ненависти и тычков, чем футбола — специально лезли под кожу сопернику или само закипело?`
      : `Если честно без заготовок: с каким чувством сейчас пойдёте в автобус и что больше всего бесит по итогам вечера?`,
    answer: f?.derby
      ? pickBySeed(
          arch === "hothead_edgy"
            ? [
                `Это дерби, а не товарищеский спарринг! Если соперник начинает толкаться исподтишка и болтать — молчать никто не будет, пусть знают, куда приехали.`,
                `Само закипело с первых минут, на стадионе искрило так, что кровь закипала. Ради такого нерва дерби и существуют.`
              ]
            : [
                `В дерби без искр не бывает, никто не хочет убирать ноги. Провокаций хватало с обеих сторон, главное — оставлять это всё на газоне после свистка.`,
                `Трибуны заводили с разминки, отсюда и градус. Где-то эмоции перехлестнули, но характер проверили по полной.`
              ],
          seed,
          27
        )
      : pickBySeed(
          arch === "stoic_concise"
            ? [
                `С чувством дикой усталости. Бесит только количество невынужденного брака в простых передачах — всё остальное переживём.`,
                `Дойду до раздевалки, выдохну — и через час уже забуду этот матч. Следующий тур на носу.`
              ]
            : arch === "young_hungry"
              ? [
                  `До сих пор в голове крутится пара эпизодов, где мог сыграть умнее — наверное, полночи уснуть не смогу, буду прокручивать в голове!`,
                  `Адреналин ещё не отпустил, ноги гудят, но настроение живое — ради таких эмоциональных качелей и играем.`
                ]
              : [
                  `Бесит то, что сами создаём себе лишние проблемы на ровном месте, а потом героически их решаем. Но эмоций сегодня хапнули с избытком.`,
                  diff >= 0
                    ? `Выдохнем только по дороге домой — вымотались знатно, но хотя бы с чувством, что не зря пахали.`
                    : `С мерзким осадком внутри. Спать сегодня нормально точно не получится.`
                ],
          seed,
          28
        )
  });

  // Вопрос 4 (примерно в половине матчей или на горячих играх): трибуны / раздевалка / личный нерв
  if (qa.length < 4 && ((seed & 1) === 1 || f?.derby || Math.abs(diff) >= 2 || hasVarOrRef)) {
    qa.push({
      question: diff > 0
        ? `Награду лучшего игрока уже успели подколоть в раздевалке или все сейчас просто падают без сил?`
        : diff === 0
          ? `После таких качелей (${scoreStr}) вообще есть желание разбирать свои личные цифры, или хочется быстрее забыть этот вечер?`
          : `После поражения ${scoreStr} личное признание лучшим вообще хоть что-то значит или скорее злит ещё сильнее?`,
      answer: diff > 0
        ? pickBySeed(
            arch === "young_hungry"
              ? [
                  `Да уже пошутили, что теперь с меня ужин для всей команды! Но если честно — без пацанов и трибун я бы ничего не сделал.`,
                  `Сил почти нет, но шутки уже пошли! Хорошая победа, в автобусе будет весело.`
                ]
              : [
                  `В раздевалке сначала тишина на минуту — все выжаты в ноль. А потом, конечно, подколы начнутся, как без этого.`,
                  `Статуэтка — это приятно, но главное, что уезжаем с нормальным настроением и не зря оставили здесь все силы.`
                ],
            seed,
            29
          )
        : diff === 0
          ? pickBySeed([
              `Какие цифры при ${scoreStr}? Обидно терять очки в таком матче, так что до утра ещё буду прокручивать упущенные моменты.`,
              `Даже смотреть статистику не хочу — важен счёт на табло, а он сегодня оставил горький осадок.`
            ], seed, 30)
          : pickBySeed([
              `Только злит ещё больше. Толку от личных оценок, когда на табло ${scoreStr} и мы уходим с пустыми руками?`,
              `Отдал бы эту статуэтку кому угодно, лишь бы переиграть пару эпизодов и забрать результат.`
            ], seed, 31)
    });
  }

  const mood = diff < 0
    ? "irritated"
    : (hasVarOrRef || hasRed || lateConceded)
      ? "tense"
      : (arch === "hothead_edgy" || edgeRoll <= 3 ? "blunt" : (arch === "young_hungry" || arch === "flair_expressive" ? "fired_up" : "proud"));
  return {
    quote: qa[0]?.answer || `Матч ${scoreStr} оставил слишком много нервов и вопросов к самим себе.`,
    qa,
    tacticsComment: "",
    mood
  };
}

function isLegacyCannedInterview(q: string, t: string): boolean {
  const txt = `${q || ""} ${t || ""}`;
  return /Мы настраивались на тяжёлую борьбу в матче против серьёзного соперника|Мы готовились к трудному матчу, соперник оказал серьезное сопротивление|Матч получился напряжённым, но мы держали концентрацию|Установка .+ сработала: мы действовали компактно и знали, как использовать слабые зоны соперника|Установка тренера была предельно ясной: надёжность сзади/.test(txt);
}

function buildContextualInterviewAnswer(question: string, f: any, motm: any, HName: string, AName: string, match: any, sideCoach: any): string {
  const q = question.toLowerCase();
  const hg = Number(f?.hg ?? match?.stats?.teams?.home?.g ?? 0);
  const ag = Number(f?.ag ?? match?.stats?.teams?.away?.g ?? 0);
  const isHome = (motm.teamId && motm.teamId === f.home) || motm.teamName === HName;
  const myTeam = motm.teamName || (isHome ? HName : AName);
  const oppTeam = isHome ? AName : HName;
  const gf = isHome ? hg : ag;
  const ga = isHome ? ag : hg;
  const diff = gf - ga;
  const coachName = sideCoach?.name || "главный тренер";
  const goals = Number(motm.goals || 0);
  const assists = Number(motm.assists || 0);
  const saves = Number(motm.saves || 0);
  const rating = motm.rating || "7.5";
  const evs: any[] = Array.isArray(match?.events) ? match.events : [];
  const cardsCount = evs.filter((ev) => ev.type === "yellow" || ev.type === "red").length;
  const penCount = evs.filter((ev) => ev.type === "penalty").length;
  const seed = hashStrSeed(`${f.id}_${question}_${motm.name}`);
  const pCard = (motm.pid || motm.playerId) && typeof __srvCtx.player === "function" ? __srvCtx.player(motm.pid || motm.playerId) : null;
  const persona = resolvePlayerSpeechPersona(pCard, motm.pos || "ЦП", pCard?.age, seed);
  const arch = persona.archetype;

  if (/зарплат|денег|деньг|контракт|трансфер|уход|уйдё|уйдеш|европ|агент|слух|лимит/.test(q)) {
    return pickBySeed(
      arch === "hothead_edgy"
        ? [
            `Вы серьёзно лезете ко мне с деньгами и агентскими сказками сразу после ${HName} ${hg}:${ag} ${AName}? Следующий вопрос, пока я вообще не ушёл.`,
            `Кормить телеграм-каналы я не нанимался. Всё про контракты идите спрашивайте у агентов, я вышел говорить про футбол.`
          ]
        : [
            `Давайте без этого жёлтого шума в микст-зоне. Свой контракт и слухи я с журналистами обсуждать не собираюсь — следующий вопрос.`,
            `Сразу после такого матча думать о суммах и слухах? Без комментариев.`
          ],
      seed,
      1
    );
  }

  if (/конфликт|ссор|скандал|крик|ругал|наорал|недовол|разлад|стыд|провал|позор|отскок|повезло/.test(q)) {
    return pickBySeed(
      arch === "hothead_edgy"
        ? [
            `А что, в раздевалке все должны сидеть с чашкой чая и улыбаться?! Да, орали друг на друга — и правильно, без жёсткого пихача команда превращается в плюшевую.`,
            diff > 0
              ? `«Отскок» — это вы себе для заголовков придумали. На табло ${hg}:${ag}, мы выгрызли это зубами, хотя по второму тайму к себе вопросов вагон.`
              : `Провал — он и есть провал, чего тут юлить. Если ждёте от меня красивых сказок про «не повезло» — не по адресу.`
          ]
        : arch === "stoic_concise"
          ? [
              `Обычный мужской разговор внутри коллектива. То, что было в раздевалке, там и останется.`,
              diff > 0
                ? `На табло ${hg}:${ag}. Всё остальное — разговоры для студии.`
                : `Сыграли слабо, сами виноваты. Прятаться за словами смысла нет.`
            ]
          : [
              `Не ищите жёлтых сенсаций там, где кипят нормальные мужские эмоции. Да, поговорили жёстко и без дипломатии — иначе никак.`,
              diff >= 0
                ? `В раздевалке никто не прятал глаза: даже при ${hg}:${ag} мы сами понимаем, где начудили.`
                : `За такую игру оправдываться нелепо — мы реально провалили ключевой отрезок против «${oppTeam}».`
            ],
      seed,
      2
    );
  }

  if (/забив|гол|удар|момент|реализ|атак|дубл|хет|хет-трик|мяч|пробил/.test(q)) {
    if (goals > 0) {
      return pickBySeed(
        arch === "young_hungry"
          ? [
              `Когда мяч влетел, меня чуть не разорвало от эмоций! Но честно — потом запороли пару моментов, и в концовке реально трясло, как бы не аукнулось.`,
              `Против «${oppTeam}» там доли секунды были — даже не целился толком, просто прошил угол. Жаль, не добили их ещё парой мячей.`
            ]
          : [
              `Забил — хорошо, только толку хвалиться при счёте ${hg}:${ag}, когда мы транжирили стопроцентные моменты? С такой реализацией в следующем туре накажут.`,
              `Ничего лишнего в том эпизоде: защитник «${oppTeam}» зевнул, я воткнул в угол. Но вообще впереди мы сыграли слишком академично.`
            ],
        seed,
        3
      );
    }
    if (assists > 0) {
      return `Я своё в подыгрыше сделал, но если мы будем так бездарно пороть моменты у ворот «${oppTeam}» (${hg}:${ag}), никаких ассистов не хватит.`;
    }
    return diff >= 0
      ? `Честно? По таким подходам обязаны были забивать «${oppTeam}» больше (${hg}:${ag}). Бесит, когда возишься у чужой штрафной, а последнего точного удара нет.`
      : `У нас сегодня впереди была полная стерильность, как будто забыли, где ворота «${oppTeam}». Отмазки про невезение — для слабых.`;
  }

  if (/тренер|установ|схем|тактик|замен|перерыв|раздевал/.test(q)) {
    return pickBySeed(
      arch === "hothead_edgy"
        ? [
            `По заменам и рисунку идите и спрашивайте у ${coachName} — он сейчас рядом пройдёт. Моё дело — пахать на поле, хотя после 65-й минуты мы реально зря сели назад.`,
            `В перерыве в раздевалке было жарко, стекла чуть не дрожали. ${coachName} жёстко прошёлся по всем — и правильно сделал.`
          ]
        : [
            `Вы правда ждёте, что я в прямом эфире начну разбирать решения ${coachName}? По тактике и заменам вопросы к нему.`,
            `В раздевалке дипломатии не было, поговорили прямо. Нам есть что предъявить друг другу и без прессы.`
          ],
      seed,
      4
    );
  }

  if (/суд|арбитр|вар|var|пенальт|карточ|фол|удален|свист/.test(q)) {
    return pickBySeed(
      arch === "hothead_edgy"
        ? [
            penCount > 0 || cardsCount >= 4
              ? `А вы сами эти свистки видели?! ${cardsCount} карточек и сплошные остановки. Дальше промолчу, иначе завтра мне прилетит бан и штраф.`
              : `Арбитр сегодня будто в свою игру играл. Но валить ${hg}:${ag} только на свистки я не стану — сами напривозили.`,
            `Если я скажу вам всё, что думаю про бригаду, следующий месяц проведу на трибуне. Без комментариев.`
          ]
        : [
            `Оценивать судей себе дороже — за лишнее слово сразу КДК накинет дисквалификацию. Кто смотрел матч, всё понял сам.`,
            `Паузы действительно ломали ритм и бесили обе стороны, но результат ${hg}:${ag} мы сами отпустили/забрали своими руками.`
          ],
      seed,
      5
    );
  }

  if (/болельщ|трибун|фанат|поддерж|атмосфер|стадион|дерби/.test(q)) {
    return diff >= 0
      ? `Спасибо тем, кто реально гнал нас вперёд, а не начал свистеть после первой ошибки. В матче с «${oppTeam}» нерв с трибун ощущался каждой клеткой.`
      : `Болельщикам сейчас плевать на наши извинения — за ${hg}:${ag} они имеют полное право освистывать нас на выходе со стадиона.`;
  }

  if (/оцен|форм|лучш|игрок|сам|довол|устал|физич|сейв|вратар|защит/.test(q)) {
    if (motm.pos === "ВР" || saves > 0) {
      return `Какой толк от ${saves} сейвов и оценки ${rating}, если защитники «${myTeam}» дают «${oppTeam}» расстреливать меня с десяти метров?! Хвалить себя точно не за что.`;
    }
    return arch === "stoic_concise"
      ? `Оставьте оценки ${rating} статистическим сайтам. Мне от них ни холодно ни жарко.`
      : `Засуньте эту оценку ${rating} в архив. Когда на поле столько нервов и брака, гордиться личными цифрами смешно.`;
  }

  if (/соперник|команд|счёт|счет|результ|ничь|побед|пораж|дальш|следующ|таблиц/.test(q)) {
    return diff > 0
      ? `Три очка в матче ${hg}:${ag} забрали, но без эйфории: с такой расхлябанностью отрезками более злой соперник нас просто переедет.`
      : diff === 0
        ? `Ничья ${hg}:${ag} с «${oppTeam}» — это потеря двух очков впустую. Улыбаться тут нечему.`
        : `Проиграли ${hg}:${ag} по делу, потому что «${oppTeam}» в стыках оказался злее. Больше добавить нечего.`;
  }

  return pickBySeed(
    arch === "stoic_concise"
      ? [
          `Коротко: есть вопросы и к себе, и к игре (${HName} ${hg}:${ag} ${AName}). Лишнего говорить не буду.`,
          `Эмоций после «${oppTeam}» ноль, одна усталость. Всё остальное разберём на базе.`
        ]
      : [
          `Слушайте, вы задаёте вопрос так, будто не видели, что творилось на газоне (${HName} ${hg}:${ag} ${AName}). Эмоции сейчас зашкаливают, красивых фраз не ждите.`,
          `Сразу после такой рубки с «${oppTeam}» (${hg}:${ag}) говорить хочется меньше всего. Внутри «${myTeam}» и так хватает жёстких вопросов друг к другу.`
        ],
    seed,
    6
  );
}

function getMatchMotm(match, fixture, homeName, awayName, coachHome, coachAway) {
  if (fixture?.tech) return null;
  const cached = Array.isArray(match?.ratings) && match.ratings.length ? match.ratings : null;
  const ratings = cached || __srvCtx.computeMatchRatings(match, fixture, homeName, awayName);
  if (!ratings.length) {
    const hg = Number(fixture?.hg ?? 0);
    const ag = Number(fixture?.ag ?? 0);
    const fallbackSide = ag > hg ? "away" : "home";
    const winTid = fallbackSide === "away" ? fixture?.away : fixture?.home;
    const winName = fallbackSide === "away" ? awayName : homeName;
    const fallbackP = __srvCtx.squadOf(winTid)[0] || __srvCtx.squadOf(fixture?.home)[0] || __srvCtx.squadOf(fixture?.away)[0];
    if (fallbackP) {
      const tObj = __srvCtx.team(fallbackP.teamId) || __srvCtx.team(winTid);
      const tNm = winName || tObj?.name || homeName;
      const r = +(7.4 + (hg !== ag ? 0.5 : 0.2)).toFixed(1);
      const pseudoBest = {
        pid: fallbackP.id,
        playerId: fallbackP.id,
        name: fallbackP.name,
        pos: fallbackP.pos || "ЦП",
        rating: r,
        team: tNm,
        teamName: tNm,
        teamId: tObj?.id || winTid,
        side: fixture?.home === fixture?.away ? fallbackSide : ((tObj?.id || winTid) === fixture?.away ? "away" : "home"),
        goals: 0,
        assists: 0,
        saves: 0,
        tackles: 0
      };
      const dyn = buildDynamicMotmInterview(fixture, pseudoBest, homeName, awayName, coachHome, coachAway, match);
      return {
        ...pseudoBest,
        teamLogo: __srvCtx.teamLogo(tObj?.id || winTid),
        headline: `«${fallbackP.name}: жёсткий разбор встречи ${homeName} — ${awayName} (${hg}:${ag})»`,
        interview: {
          headline: `«${fallbackP.name}: жёсткий разбор встречи ${homeName} — ${awayName} (${hg}:${ag})»`,
          quote: dyn.quote,
          tacticsComment: dyn.tacticsComment,
          mood: dyn.mood || "blunt"
        }
      };
    }
    return null;
  }
  const hg = Number(fixture?.hg ?? match?.stats?.teams?.home?.g ?? 0);
  const ag = Number(fixture?.ag ?? match?.stats?.teams?.away?.g ?? 0);
  const winTid = hg > ag ? fixture?.home : (ag > hg ? fixture?.away : null);
  const aiMotmId = match?.aiMotmId ? String(match.aiMotmId) : "";
  const topRating = ratings.reduce((mx, r) => Math.max(mx, Number(r?.rating || 0)), 0);
  const best = [...ratings].sort((a, b) =>
    b.rating - a.rating ||
    (aiMotmId && Math.abs(Number(b.rating || 0) - topRating) <= 0.1 ? ((String(b.playerId) === aiMotmId ? 1 : 0) - (String(a.playerId) === aiMotmId ? 1 : 0)) : 0) ||
    b.goals - a.goals ||
    b.assists - a.assists ||
    ((winTid && b.teamId === winTid ? 1 : 0) - (winTid && a.teamId === winTid ? 1 : 0)) ||
    b.saves - a.saves ||
    b.tackles - a.tackles
  )[0];
  let headline = `«${best.name}: без сглаживания углов после ${homeName} — ${awayName}»`;
  if (best.goals >= 3) {
    headline = `«${best.name} оформил хет-трик в матче ${homeName} — ${awayName}!»`;
  } else if (best.goals === 2) {
    headline = `«${best.name} оформил дубль в напряжённой встрече ${homeName} — ${awayName}»`;
  } else if (best.goals >= 1 && best.assists >= 1) {
    headline = `«${best.name} (${best.goals}+${best.assists}) вытащил атаку в матче ${homeName} — ${awayName}»`;
  } else if (best.goals >= 1) {
    headline = `«${best.name}: важный гол и честная оценка игры»`;
  } else if (best.assists >= 2) {
    headline = `«${best.name} отдал ${best.assists} голевые передачи в игре ${homeName} — ${awayName}»`;
  } else if (best.pos === "ВР" && best.saves >= 3) {
    headline = `«${best.name} (${best.saves} сейвов) откровенно высказался о работе обороны»`;
  } else if (best.tackles >= 3) {
    headline = `«${best.name} выиграл ключевые стыки (${best.tackles} отборов) в нервной игре»`;
  }
  const aiInt = match?.aiMotmInterview;
  const dyn = buildDynamicMotmInterview(fixture, best, homeName, awayName, coachHome, coachAway, match);
  const finalHeadline = (aiInt?.headline && aiInt.headline.length >= 8) ? aiInt.headline : headline;
  const aiQa = normalizeQaList(aiInt?.qa, 1, 4);
  const finalQa = aiQa.length ? aiQa : dyn.qa;
  const finalQuote = (aiInt?.quote && aiInt.quote.length >= 12) ? aiInt.quote : (finalQa[0]?.answer || dyn.quote);
  const finalMood = aiInt?.mood || dyn.mood || "blunt";
  return {
    ...best,
    pid: best.playerId,
    teamName: best.team,
    teamLogo: __srvCtx.teamLogo(best.teamId),
    headline: finalHeadline,
    interview: {
      headline: finalHeadline,
      quote: finalQuote,
      qa: finalQa,
      tacticsComment: "",
      mood: finalMood
    }
  };
}

function computeHalftimeScoreFromEvents(events: any[]): [number, number] {
  let htH = 0, htA = 0;
  const evs = Array.isArray(events) ? events : [];
  const hasHtMarker = evs.some((ev: any) => ev?.type === "halftime");
  for (const ev of evs) {
    if (ev?.type === "halftime") break;
    if (!hasHtMarker && Number(ev?.min || 0) > 45) break;
    if (ev?.type === "goal" || ev?.type === "own_goal") {
      if (ev.team === "home") htH++;
      else if (ev.team === "away") htA++;
    }
  }
  return [htH, htA];
}

function getFirstHalfEvents(events: any[]): any[] {
  const evs = Array.isArray(events) ? events : [];
  const hasHtMarker = evs.some((ev: any) => ev?.type === "halftime");
  const out: any[] = [];
  for (const ev of evs) {
    if (ev?.type === "halftime") break;
    if (!hasHtMarker && Number(ev?.min || 0) > 45) break;
    if (Number(ev?.min ?? 0) >= 0) out.push(ev);
  }
  return out;
}

function getPosGroupRu(posRaw: string): "GK" | "DEF" | "MID" | "FWD" {
  const p = String(posRaw || "").toUpperCase();
  if (p === "ВР" || p === "GK") return "GK";
  if (["ЦЗ", "ЛЗ", "ПЗ", "ЛФЗ", "ПФЗ", "ЗЩ", "ЗАЩ", "DEF", "CB", "LB", "RB"].includes(p)) return "DEF";
  if (["ЦФ", "ЛВ", "ПВ", "НП", "ФРВ", "ЛН", "ПН", "FWD", "ST", "CF", "LW", "RW"].includes(p)) return "FWD";
  return "MID";
}

function normalizeInterviewQ(q: string): string {
  return String(q || "")
    .toLowerCase()
    .replace(/«[^»]*»/g, " ")
    .replace(/\d+[:\-]\d+|\d+/g, " ")
    .replace(/[^\p{L}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function areQuestionsTooSimilar(qA: string, qB: string): boolean {
  const nA = normalizeInterviewQ(qA);
  const nB = normalizeInterviewQ(qB);
  if (!nA || !nB) return false;
  if (nA === nB) return true;
  const tokA = new Set(nA.split(" ").filter((w) => w.length >= 3));
  const tokB = new Set(nB.split(" ").filter((w) => w.length >= 3));
  if (!tokA.size || !tokB.size) return false;
  let inter = 0;
  for (const w of tokA) if (tokB.has(w)) inter++;
  const union = tokA.size + tokB.size - inter;
  return union > 0 && (inter / union) >= 0.58;
}

function ensureDistinctHalftimeSides(ht: any, fallbackHt?: any) {
  if (!ht?.home || !ht?.away) return ht;
  const homeQa: InterviewQAItem[] = Array.isArray(ht.home.qa) ? ht.home.qa : [];
  const awayQa: InterviewQAItem[] = Array.isArray(ht.away.qa) ? ht.away.qa : [];
  if (!homeQa.length || !awayQa.length) return ht;
  const fbAwayQa: InterviewQAItem[] = Array.isArray(fallbackHt?.away?.qa) ? fallbackHt.away.qa : [];
  const nextAwayQa: InterviewQAItem[] = [];
  for (let i = 0; i < awayQa.length; i++) {
    const item = awayQa[i];
    const collides = homeQa.some((h) => areQuestionsTooSimilar(h.question, item.question));
    if (!collides) {
      nextAwayQa.push(item);
      continue;
    }
    const replacement = fbAwayQa.find((cand) =>
      !homeQa.some((h) => areQuestionsTooSimilar(h.question, cand.question)) &&
      !nextAwayQa.some((prev) => areQuestionsTooSimilar(prev.question, cand.question))
    );
    if (replacement) {
      nextAwayQa.push({ ...replacement });
    } else if (awayQa.length > 1) {
      // Keep non-colliding AI items without injecting hardcoded template prose
      continue;
    } else {
      nextAwayQa.push(item);
    }
  }
  if (nextAwayQa.length) {
    ht.away.qa = nextAwayQa;
    if (nextAwayQa[0]?.answer) ht.away.quote = nextAwayQa[0].answer;
  }
  return ht;
}

function pickHalftimeInterviewPlayer(side: "home" | "away", f: any, ctx: any, events: any[]) {
  const tid = f?.[side];
  const teamName = __srvCtx.sideDisplayName(f, side);
  const starters: string[] = Array.isArray(ctx?.lineup?.[side]?.starters) ? ctx.lineup[side].starters : [];
  const firstHalf = getFirstHalfEvents(events);
  const scoreMap = new Map<string, number>();
  const pidByName = new Map<string, string>();
  const allPool = (starters.length ? starters : __srvCtx.squadOf(tid).map((p: any) => p.id)).filter(Boolean);
  for (const pid of allPool) {
    scoreMap.set(pid, 0);
    const nm = String(ctx?.names?.[pid] || __srvCtx.player(pid)?.name || "").trim().toLowerCase();
    if (nm) pidByName.set(nm, pid);
  }
  for (const ev of firstHalf) {
    if (ev?.team !== side) continue;
    const w = ev.type === "goal" || ev.type === "own_goal" ? 5
      : ev.type === "save" || ev.type === "post" ? 3
      : ev.type === "yellow" || ev.type === "red" || ev.type === "penalty" ? 2
      : ev.type === "shot" || ev.type === "tackle" || ev.type === "highlight" ? 1 : 0;
    if (!w) continue;
    const pids: string[] = Array.isArray(ev.pids) ? ev.pids : [];
    const names: string[] = Array.isArray(ev.players) ? ev.players : [];
    pids.forEach((pid, idx) => {
      if (scoreMap.has(pid)) scoreMap.set(pid, (scoreMap.get(pid) || 0) + (idx === 0 ? w : Math.max(1, w - 2)));
    });
    names.forEach((nm, idx) => {
      const pid = pidByName.get(String(nm || "").trim().toLowerCase());
      if (pid) scoreMap.set(pid, (scoreMap.get(pid) || 0) + (idx === 0 ? w : Math.max(1, w - 2)));
    });
  }
  const ranked = [...allPool].sort((a, b) => (scoreMap.get(b) || 0) - (scoreMap.get(a) || 0));
  const activePool = ranked.filter((pid) => (scoreMap.get(pid) || 0) > 0);
  const pickFrom = activePool.length >= 2 ? activePool.slice(0, Math.min(4, activePool.length)) : allPool;
  const seed = hashStrSeed(`${f?.id || "fx"}_${side}_${tid || side}_${firstHalf.length}_${side === "home" ? 17 : 53}_ht_player`);
  const chosenPid = pickFrom.length ? pickFrom[seed % pickFrom.length] : "";
  const pObj = chosenPid ? __srvCtx.player(chosenPid) : null;
  return {
    playerId: chosenPid || `${side}_ht_p`,
    playerName: ctx?.names?.[chosenPid] || pObj?.name || "Игрок основы",
    pos: ctx?.pos?.[chosenPid] || pObj?.pos || "ЦП",
    teamId: tid,
    teamName,
    teamLogo: __srvCtx.teamLogo(tid)
  };
}

function buildFallbackMatchInterviews(params: {
  fixture: any;
  events: any[];
  ctx: any;
  homeName: string;
  awayName: string;
  coachHome?: any;
  coachAway?: any;
  motm?: any;
  finalScore?: [number, number];
}) {
  const { fixture: f, events = [], ctx, homeName, awayName } = params;
  if (f?.tech) return null;
  const coachHome = params.coachHome || ctx?.coaches?.home?.coach || __srvCtx.getCoachForTeam(f?.home);
  const coachAway = params.coachAway || ctx?.coaches?.away?.coach || __srvCtx.getCoachForTeam(f?.away);
  const hg = Number(params.finalScore?.[0] ?? f?.hg ?? f?.final?.[0] ?? 0);
  const ag = Number(params.finalScore?.[1] ?? f?.ag ?? f?.final?.[1] ?? 0);
  const [htH, htA] = events.length
    ? computeHalftimeScoreFromEvents(events)
    : (Array.isArray(f?.ht) ? [Number(f.ht[0] || 0), Number(f.ht[1] || 0)] : [0, 0]);
  const htHomeP = pickHalftimeInterviewPlayer("home", f, ctx, events);
  const htAwayP = pickHalftimeInterviewPlayer("away", f, ctx, events);
  const seed = hashStrSeed(`${f?.id || "m"}_${homeName}_${awayName}_${hg}_${ag}`);

  const cHomeName = coachHome?.name || `Тренер «${homeName}»`;
  const cAwayName = coachAway?.name || `Тренер «${awayName}»`;

  const firstHalfEvs = getFirstHalfEvents(events);
  const htGoals = firstHalfEvs
    .filter((ev: any) => ev?.type === "goal" || ev?.type === "own_goal")
    .map((ev: any) => ({
      side: ev.team === "away" ? "away" : "home" as "home" | "away",
      min: Number(ev.min || 0),
      scorer: String(ev.players?.[0] || "").trim(),
      assist: String(ev.players?.[1] || "").trim(),
      isOwn: ev.type === "own_goal"
    }));
  const firstGoal = htGoals[0] || null;
  const lastGoal = htGoals.length ? htGoals[htGoals.length - 1] : null;
  const htHasRed = firstHalfEvs.some((ev: any) => ev?.type === "red" || ev?.type === "second_yellow");
  const htRedSide = firstHalfEvs.find((ev: any) => ev?.type === "red" || ev?.type === "second_yellow")?.team || null;
  const htHasVar = firstHalfEvs.some((ev: any) => ev?.type === "var" || ev?.type === "ref_error" || ev?.disallowedGoal);
  const htYcHome = firstHalfEvs.filter((ev: any) => ev?.type === "yellow" && ev?.team === "home").length;
  const htYcAway = firstHalfEvs.filter((ev: any) => ev?.type === "yellow" && ev?.team === "away").length;
  const htShotsHome = firstHalfEvs.filter((ev: any) => (ev?.type === "shot" || ev?.type === "goal" || ev?.type === "save" || ev?.type === "post") && ev?.team === "home").length;
  const htShotsAway = firstHalfEvs.filter((ev: any) => (ev?.type === "shot" || ev?.type === "goal" || ev?.type === "save" || ev?.type === "post") && ev?.team === "away").length;
  const htSavesHome = firstHalfEvs.filter((ev: any) => ev?.type === "save" && ev?.team === "home").length;
  const htSavesAway = firstHalfEvs.filter((ev: any) => ev?.type === "save" && ev?.team === "away").length;
  const htHasPost = firstHalfEvs.some((ev: any) => ev?.type === "post");
  const htHasSub = firstHalfEvs.some((ev: any) => ev?.type === "sub" || ev?.type === "injury");

  const stTeams = f?.st?.teams || ctx?.stats?.teams || {};
  const fullHasRed = events.some((ev: any) => ev?.type === "red") || Number(stTeams?.home?.rc || 0) > 0 || Number(stTeams?.away?.rc || 0) > 0;
  const fullHasVar = events.some((ev: any) => ev?.type === "var" || ev?.type === "ref_error" || ev?.disallowedGoal) || Number(stTeams?.home?.refF || 0) > 0 || Number(stTeams?.away?.refF || 0) > 0;
  const fullHasLateGoal = events.some((ev: any) => (ev?.type === "goal" || ev?.type === "own_goal") && Number(ev?.min || 0) >= 80) || !!f?.lateGoal75;
  const fullHasSubs = events.some((ev: any) => ev?.type === "sub") || Number(stTeams?.home?.sub || 0) > 0 || Number(stTeams?.away?.sub || 0) > 0;
  const isComebackHome = htH < htA && hg >= ag;
  const isComebackAway = htA < htH && ag >= hg;
  const blownLeadHome = htH > htA && hg <= ag;
  const blownLeadAway = htA > htH && ag <= hg;
  const fullShotsHome = Number(stTeams?.home?.sh ?? htShotsHome);
  const fullShotsAway = Number(stTeams?.away?.sh ?? htShotsAway);

  const coachHomePersona = resolveCoachSpeechPersona(coachHome, seed);
  const coachAwayPersona = resolveCoachSpeechPersona(coachAway, seed ^ 0x51f29a13);

  const buildPreCoachQa = (isHomeSide: boolean): InterviewQAItem[] => {
    const persona = isHomeSide ? coachHomePersona : coachAwayPersona;
    const arch = persona.archetype;
    const opp = isHomeSide ? awayName : homeName;
    const myTeam = isHomeSide ? homeName : awayName;
    const cSeed = seed ^ (isHomeSide ? 0x10293847 : 0x74839201);
    const includeSharpPre = !!f?.derby || (cSeed % 3 === 0);
    const wantPreCount = (cSeed & 1) === 0 ? 3 : 4;

    // 1. Состав, игровой план и стартовые акценты (живой футбольный вопрос, без лишней враждебности)
    const q1 = isHomeSide
      ? pickBySeed([
          `На какие сильные качества «${myTeam}» сегодня делаете ставку в первых 20 минутах против «${opp}»?`,
          `Как выбирали стартовый состав под «${opp}» — отталкивались от своих связок или подстраивались под соперника?`,
          `Ждать от «${myTeam}» высокого прессинга с первой минуты или начнёте матч более осторожно?`
        ], cSeed, 1)
      : pickBySeed([
          `Матч в гостях у «${opp}» — что сегодня будет главным в вашей игре, чтобы забрать инициативу?`,
          `Кого у «${opp}» считаете самым опасным в завершении, и кто в вашем старте должен его выключить?`,
          `Какой темп навяжете на старте против «${opp}» — пойдёте в смелый обмен атаками или сыграете от структуры?`
        ], cSeed, 2);

    const a1ByArch: Record<CoachVoiceArchetype, string[]> = {
      blunt_ironic: isHomeSide
        ? [
            `А я сейчас возьму и выложу вам весь наш план на первые 20 минут, чтобы тренеру «${opp}» даже думать не пришлось? Выйдем и покажем на поле.`,
            `Выбирали тех, кто на этой неделе реально пахал на базе, а не красиво смотрится на бумаге. Остальное увидите через десять минут.`
          ]
        : [
            `Сначала надо мяч у «${opp}» отобрать и не привезти себе стандарты, а уже потом рассуждать про инициативу. Ничего сверхсекретного тут нет.`,
            `Опасна вся команда, когда ей даёшь свободные зоны. Мы приехали не смотреть, кто у них звезда, а биться за результат.`
          ],
      fiery_emotional: isHomeSide
        ? [
            `Ставка одна — энергия, смелость и движение! Перед своими трибунами нельзя прятаться, надо сразу дать «${opp}» почувствовать, кто здесь хозяин!`,
            `Хочу увидеть огонь в глазах с первой секунды! Ребята готовы рвать в каждом единоборстве!`
          ]
        : [
            `Какой темп? Боевой! Приехали к «${opp}» играть сердцем и не отступать ни на шаг! Пусть трибуны гудят — нам это только добавит адреналина!`,
            `Не собираемся стоять у своей штрафной и ждать чуда — будем кусаться и искать голы!`
          ],
      strict_demanding: isHomeSide
        ? [
            `В старте вышли те, кто доказал готовность на тренировках. Главное с первой минуты — дисциплина в перестроениях и жёсткость в стыках.`,
            `Никакой суеты: чётко держим свои зоны, быстро работаем с мячом и не проигрываем подборы.`
          ]
        : [
            `На чужом поле всё решают компактность и игровая дисциплина. Позволим «${opp}» легко проходить центр — будут проблемы.`,
            `Каждый знает своего игрока и свою зону ответственности. Главное — отработать без провалов все 90 минут.`
          ],
      calm_restraint: isHomeSide
        ? [
            `Отталкивались прежде всего от собственного тонуса и свежести игроков. Важно спокойно войти в игру и контролировать мяч в середине поля.`,
            `У «${opp}» крепкий подбор исполнителей, поэтому постараемся сыграть собранно и без лишней спешки.`
          ]
        : [
            `Учли особенности «${opp}», но стараемся прежде всего навязать свой ритм. На выезде важно сохранить холодную голову в стартовом отрезке.`,
            `Состав максимально сбалансированный на сегодняшний день — рассчитываем на грамотный контроль темпа.`
          ],
      analytical_pragmatic: isHomeSide
        ? [
            `Ключ — скорость перехода из обороны в атаку и перекрытие полуфлангов «${opp}». Стартовое сочетание подобрано именно под эти фазы.`,
            `Соперник сильно реагирует на давление в первой зоне, поэтому постараемся правильно использовать свободное пространство за их линией.`
          ]
        : [
            `Против «${opp}» критически важно правильно управлять дистанциями между линиями и не разрываться при потере мяча.`,
            `Выбор старта завязан на подборах и быстрых выходах через фланг — именно там видим зоны для наших атак.`
          ],
      open_passionate: isHomeSide
        ? [
            `Очень хочется порадовать стадион живым, атакующим футболом! Мы не собираемся закрываться — будем пробовать играть первым номером.`,
            `Поставили ребят, которые не боятся брать игру на себя. Надеюсь, получится яркий матч с первых минут!`
          ]
        : [
            `Конечно уважаем «${opp}», но прятаться смысла нет — постараемся играть смело и искать шансы у чужих ворот.`,
            `Перед такими матчами всегда приятное волнение. Ребята в отличном настроении, хочется проверить себя на этом уровне.`
          ]
    };

    // 2. Атмосфера стадиона, дорога, погода и физический тонус
    const q2 = isHomeSide
      ? pickBySeed([
          `Как оцените состояние газона и готовность команды к сегодняшней погоде?`,
          `Домашние трибуны сегодня гонят вперёд с первой минуты — это больше помогает или добавляет лишнего мандража?`,
          `В таком плотном графике удалось полностью восстановить лидеров к стартовому свистку?`
        ], cSeed, 3)
      : pickBySeed([
          `Как команда перенесла дорогу к «${opp}» — ноги не тяжёлые после выезда?`,
          `Насколько тяжело играть при полном чужом стадионе и привычных для «${opp}» условиях поля?`,
          `Погода и газон сегодня внесут коррективы в игру вашей команды или готовы к любым условиям?`
        ], cSeed, 4);

    const a2ByArch: Record<CoachVoiceArchetype, string[]> = {
      blunt_ironic: isHomeSide
        ? [
            `Газон одинаковый для обеих команд, мяч круглый — жаловаться на погоду точно не наш профиль.`,
            `Если игрок мандражирует от поддержки собственных болельщиков — ему лучше поменять профессию.`
          ]
        : [
            `Мы не пешком сюда шли. Все в одинаковом календаре, никто про усталость в раздевалке не ноет.`,
            `Трибуны в футбол не играют — на поле выходят одиннадцать на одиннадцать.`
          ],
      fiery_emotional: isHomeSide
        ? [
            `Наши болельщики — это двенадцатый игрок! Когда слышишь такой гул с трибун, силы сами появляются!`,
            `Никакой усталости в таком матче быть не может — на таком адреналине все несутся как заведённые!`
          ]
        : [
            `Чем громче чужой стадион, тем приятнее заставить его замолчать хорошей игрой! Дорогу пережили нормально, все заряжены!`,
            `Погода? Пусть хоть град пойдёт — сегодня характеры проверятся в деле!`
          ],
      strict_demanding: isHomeSide
        ? [
            `Восстановление прошло строго по графику. Те, кто полностью готов к борьбе, сейчас в основе.`,
            `Трибуны ждут качественной работы и отдачи — вот об этом команде и нужно думать.`
          ]
        : [
            `Логистика продумана заранее, оправданий по дороге или газону у нас нет и не будет.`,
            `На выезде важно сразу привыкнуть к полю и не дарить сопернику простых ошибок.`
          ],
      calm_restraint: isHomeSide
        ? [
            `Ребята хорошо восстановились, медицинский штаб сработал чётко. Поддержка трибун, конечно, вдохновляет.`,
            `Поле в нормальном рабочем состоянии, погода футбольная — всё располагает к хорошей игре.`
          ]
        : [
            `Дорога прошла спокойно, успели размяться и адаптироваться. Физически команда в полном порядке.`,
            `Атмосфера на стадионе отличная — приятно играть на такой арене, даже в гостях.`
          ],
      analytical_pragmatic: isHomeSide
        ? [
            `По нагрузкам все ключевые показатели в норме, пару позиций освежили точечно под сегодняшний темп.`,
            `В таких погодных условиях важнее надёжнее работать с мячом в первой фазе и не заигрываться у своей штрафной.`
          ]
        : [
            `Скорректировали предматчевую разминку с учётом перелёта/переезда, чтобы первые 15 минут пройти без потери резкости.`,
            `Покрытие чуть быстрее/вязче обычного — придётся точнее дозировать передачи на ход.`
          ],
      open_passionate: isHomeSide
        ? [
            `Стадион сегодня просто шикарный! Ради такой атмосферы мы все и любим футбол — парни прямо светятся перед выходом.`,
            `Конечно график плотный, но на такой поляне и с такими трибунами усталость отходит на второй план.`
          ]
        : [
            `Дорога была длинная, не буду скрывать, но поулыбались, выспались и уже соскучились по игре. Стадион здесь классный!`,
            `Чужие трибуны всегда бодрят — здорово, когда на матче живой шум, а не тишина.`
          ]
    };

    // 3. Ротация / стандарты / отдельные игроки / интрига
    const q3 = pickBySeed([
      `Насколько серьёзную роль сегодня могут сыграть стандартные положения и скамейка запасных?`,
      `Почему в запасе остались несколько заметных исполнителей — бережёте их как козыри на второй тайм?`,
      `За счёт чего планируете удивить «${opp}» в средней линии и на флангах?`
    ], cSeed, 5);

    const a3ByArch: Record<CoachVoiceArchetype, string[]> = {
      blunt_ironic: [
        `Стандарты всегда решают половину таких матчей — тут Америку открывать не надо. А запасные на то и запасные, чтобы выходить и переворачивать, если кто-то в старте заснул.`,
        `Удивлять никого фокусами мы не собираемся — в футболе всё равно всё упирается в качество паса, единоборств и реализации.`
      ],
      fiery_emotional: [
        `У нас вся скамейка горит желанием выйти и помочь! Сегодня победят все восемнадцать-двадцать человек, а не только стартовые одиннадцать!`,
        `Каждый угловой, каждый штрафной сегодня — как мини-финал! Надо грызться за каждый мяч!`
      ],
      strict_demanding: [
        `На стандартах разобрали каждого игрока «${opp}», спрос за персональную опеку будет строгий. Резерв готов усилить игру в любую минуту.`,
        `Фланги и подборы решат очень многое. Кто не доработает в глубину — быстро уступит место свежему партнёру.`
      ],
      calm_restraint: [
        `Матч длинный, 90 минут на одном дыхании сейчас пройти сложно, поэтому замены во втором тайме точно будут иметь вес.`,
        `Постарались сбалансировать опыт и скорость в середине. Стандартам тоже уделили достаточно внимания.`
      ],
      analytical_pragmatic: [
        `При плотной обороне стандарты часто дают до трети реальных моментов, особенно при смене зон. А скамейку держим под усиление флангов после 60-й минуты.`,
        `Задача — создавать численное преимущество на краях и вовремя перегружать дальнюю штангу.`
      ],
      open_passionate: [
        `Скамейка у нас сегодня очень бодрая — знаю, что парни выйдут и обязательно добавят огня! И да, над угловыми на тренировках хорошо поработали.`,
        `Люблю, когда фланги летают и идут смелые подачи или прострелы. Надеюсь, зрители сегодня это увидят.`
      ]
    };

    // 4. Колкий / неудобный вопрос — задаётся НЕ каждый раз, а только при поводе (дерби / ~1 из 3 матчей)!
    const q4Sharp = f?.derby
      ? pickBySeed([
          `Градус дерби уже зашкаливает — уверены, что ваши игроки не нахватают глупых карточек ещё до перерыва?`,
          `В прошлых стычках с «${opp}» эмоций и провокаций было больше, чем футбола — сегодня готовы к давлению на нервы?`
        ], cSeed, 6)
      : pickBySeed([
          `Критиков хватает: многие сомневаются в выбранной схеме/старте на «${opp}» — готовы взять удар на себя, если первый тайм посыплется?`,
          `Команду в последнее время упрекают за спады в концовках и простые потери — что сегодня изменится на деле, а не на словах?`
        ], cSeed, 7);

    const q4Normal = pickBySeed([
      `Есть какой-то личный счёт или особая мотивация у команды конкретно против «${opp}»?`,
      `Какой результат и качество футбола после финального свистка вас сегодня полностью устроят?`
    ], cSeed, 8);

    const a4SharpByArch: Record<CoachVoiceArchetype, string[]> = {
      blunt_ironic: [
        `Ответственность за результат всегда на тренере — это не новость. А критики пусть сначала попробуют неделю потренировать команду, потом поговорим.`,
        `На словах тут распинаетесь вы перед камерой, а мы выходим на газон работать. Всё покажет табло через два часа.`
      ],
      fiery_emotional: [
        `Я всегда первым стою за своих ребят и удар беру на себя! Но сегодня я уверен в них на двести процентов — мы выйдем биться!`,
        `Провокации будут? Пусть попробуют! Мы не балет пришли танцевать, но отвечать будем игрой и характером!`
      ],
      strict_demanding: [
        `За глупые карточки за споры и расхлябанность у нас жёсткий спрос. Эмоции должны идти в отбор, а не в разговоры с судьёй.`,
        `Меня критика со стороны не волнует. Потребуется перестройка по ходу тайма — проведём без колебаний.`
      ],
      calm_restraint: [
        `Голоса со стороны всегда будут, это часть нашей работы. В команде достаточно зрелых игроков, чтобы спокойно держать свой план.`,
        `Главное — не поддаваться эмоциям и выполнять то, о чём договорились.`
      ],
      analytical_pragmatic: [
        `Прошлые ошибки разобраны по эпизодам, скорректировали страховку в опорной зоне. Остальное проверим в реальной динамике игры.`,
        `Схема на бумаге мало что значит — важны дистанции и своевременные переключения.`
      ],
      open_passionate: [
        `Конечно, если что-то пойдёт не так — вся шишка моя, тут даже обсуждать нечего! Но мне нравится, как ребята заряжены сегодня.`,
        `Уверен, получится честный мужской футбол без лишней грязи — хочется именно игры!`
      ]
    };

    const a4NormalByArch: Record<CoachVoiceArchetype, string[]> = {
      blunt_ironic: [
        `Устроит победа и ноль привозов у своих ворот — всё просто.`,
        `Особая мотивация у нас одна: набрать максимум очков и не дарить ничего «${opp}».`
      ],
      fiery_emotional: [
        `Меня устроит только победа и чтобы после свистка ни одному игроку не было стыдно смотреть в глаза болельщикам!`,
        `В каждой игре выходим за победой — другого настроя у нас просто нет!`
      ],
      strict_demanding: [
        `Устроит строгое выполнение плана, самоотдача до последней минуты и три очка в таблице.`,
        `Личных счётов в спорте быть не должно — важен только результат команды.`
      ],
      calm_restraint: [
        `Устроит качественный, сбалансированный футбол и положительный результат по итогам 90 минут.`,
        `На каждый матч выходим с максимальным уважением к сопернику и желанием победить.`
      ],
      analytical_pragmatic: [
        `Хочется увидеть компактность без провалов в переходах и высокую реализацию созданных подходов.`,
        `Каждый матч — проверка нашей структуры, и против «${opp}» это особенно хороший тест.`
      ],
      open_passionate: [
        `Очень хочется и победить, и подарить людям зрелище! Когда уходишь со стадиона под аплодисменты — это лучший итог.`,
        `Против «${opp}» всегда получаются интересные матчи, так что мотивации более чем достаточно!`
      ]
    };

    const items: InterviewQAItem[] = [
      { question: q1, answer: pickBySeed(a1ByArch[arch], cSeed, 9) },
      { question: q2, answer: pickBySeed(a2ByArch[arch], cSeed, 10) },
      { question: q3, answer: pickBySeed(a3ByArch[arch], cSeed, 11) }
    ];

    if (wantPreCount >= 4) {
      items.push({
        question: includeSharpPre ? q4Sharp : q4Normal,
        answer: pickBySeed((includeSharpPre ? a4SharpByArch : a4NormalByArch)[arch], cSeed, 12)
      });
    } else if (includeSharpPre) {
      items[2] = {
        question: q4Sharp,
        answer: pickBySeed(a4SharpByArch[arch], cSeed, 12)
      };
    }

    return items;
  };

  const preHomeQa = buildPreCoachQa(true);
  const preAwayQa = buildPreCoachQa(false);

  const makeHtPlayerQa = (isHomeSide: boolean): InterviewQAItem[] => {
    const side: "home" | "away" = isHomeSide ? "home" : "away";
    const pMeta = isHomeSide ? htHomeP : htAwayP;
    const pGroup = getPosGroupRu(pMeta.pos);
    const pName = pMeta.playerName || "Игрок";
    const pObj = pMeta.playerId ? __srvCtx.player(pMeta.playerId) : null;
    const myGoals = isHomeSide ? htH : htA;
    const oppGoals = isHomeSide ? htA : htH;
    const myTeam = isHomeSide ? homeName : awayName;
    const opp = isHomeSide ? awayName : homeName;
    const d = myGoals - oppGoals;
    const sideSeed = seed ^ (isHomeSide ? 0x13579bdf : 0x2468ace1);
    const pPersona = resolvePlayerSpeechPersona(pObj, pMeta.pos, pObj?.age, sideSeed);
    const pArch = pPersona.archetype;

    const pScored = htGoals.find((g) => g.side === side && g.scorer && g.scorer.toLowerCase() === pName.toLowerCase());
    const pAssisted = htGoals.find((g) => g.side === side && g.assist && g.assist.toLowerCase() === pName.toLowerCase());
    const pCarded = firstHalfEvs.some((ev: any) =>
      ev?.type === "yellow" &&
      ev?.team === side &&
      Array.isArray(ev?.players) &&
      ev.players.some((nm: string) => String(nm || "").toLowerCase() === pName.toLowerCase())
    );
    const myShots = isHomeSide ? htShotsHome : htShotsAway;
    const oppShots = isHomeSide ? htShotsAway : htShotsHome;
    const mySaves = isHomeSide ? htSavesHome : htSavesAway;
    const myYc = isHomeSide ? htYcHome : htYcAway;

    const list: InterviewQAItem[] = [];

    // Вопрос 1 — острый, неудобный и живой, строго по 1-му тайму и роли (хозяева vs гости)
    if (d === 0 && htH > 0) {
      const scoredFirstHere = firstGoal?.side === side && lastGoal?.side !== side;
      const equalizedHere = firstGoal && firstGoal.side !== side && lastGoal?.side === side;
      if (scoredFirstHere) {
        list.push(isHomeSide ? {
          question: `Повели на ${firstGoal.min}-й, но сами же подарили «${opp}» ответный мяч до перерыва (${htH}:${htA}) — откуда эта минутная расхлябанность дома?`,
          answer: pickBySeed(
            pArch === "hothead_edgy"
              ? [
                  `Да выключились после гола как дети! Сами встали на пять минут и получили по заслугам — сейчас в раздевалке будет очень громко.`,
                  `Бесит жутко, конечно. Повели — и сразу начали катать мяч назад вместо того, чтобы добивать «${opp}».`
                ]
              : pArch === "stoic_concise"
                ? [
                    `Расслабились на одном подборе, соперник наказал. Никакой трагедии при ${htH}:${htA} нет, но повторять такие подарки нельзя.`,
                    `Потеряли плотность в центре на пару минут — вот и гол.`
                  ]
                : [
                    `На радостях чуть бросили доигрывать эпизод в середине, «${opp}» тут же поймала разрыв. Обидно, дома такие мячи нельзя пускать.`,
                    `Слишком рано поверили, что игра под контролем — соперник мгновенно спустил нас на землю.`
                  ],
            sideSeed,
            1
          )
        } : {
          question: `Вели в гостях после ${firstGoal.min}-й, но под шумом трибун посыпались к перерыву (${htH}:${htA}) — не сдюжили психологически?`,
          answer: pickBySeed(
            pArch === "hothead_edgy"
              ? [
                  `Никто не посыпался, не преувеличивайте! Пропустили со стыдного эпизода, когда не вынесли мяч, и всё — будем злее во втором тайме.`,
                  `Трибуны тут ни при чём, сами себе привезли нервотрёпку в простой ситуации.`
                ]
              : [
                  `После нашего гола «${opp}» буквально полетела вперёд, пошла серия стандартов. Досадно не дотерпеть до свистка пару минут.`,
                  `Обидно отдавать преимущество на чужом поле, но по игре мы точно не слабее — всё решится после паузы.`
                ],
            sideSeed,
            2
          )
        });
      } else if (equalizedHere) {
        const lateEq = lastGoal.min >= 38;
        list.push(isHomeSide ? {
          question: `${lateEq ? `Спаслись прямо перед свистком` : `Отыгрались`} на ${lastGoal.min}-й (${htH}:${htA}), но до этого трибуны уже начинали посвистывать — что с вами творилось в начале тайма?`,
          answer: pickBySeed(
            pArch === "young_hungry"
              ? [
                  `Сами не поняли, почему так тяжело вошли — как будто гири на ногах были! Хорошо, что после гола отпустило и весь стадион снова погнал вперёд.`,
                  `Тяжело было в первые двадцать минут, свист с трибун давил, но этот мяч вернул нам воздух!`
                ]
              : [
                  `Сыграли откровенно вяло в дебюте, уступали в стыках — трибуны имели право злиться. Хорошо, что вовремя проснулись и сломали сценарий «${opp}».`,
                  `Пока раскачивались, сами создали себе проблемы. Этот гол в раздевалку должен перевернуть игру в нашу сторону.`
                ],
            sideSeed,
            3
          )
        } : {
          question: `После пропущенного гола казалось, что «${opp}» вас сейчас дожмёт, но вы сравняли (${htH}:${htA}) — соперник сам бросил играть или вы переломили?`,
          answer: pickBySeed(
            pArch === "veteran_leader"
              ? [
                  `Не ждите, что мы будем благодарить соперника — сами перетерпели их стартовый навал и заставили их ошибаться. В перерыве ещё жёстко договорим, как дожать.`,
                  `В раздевалку уходим с правильной злостью. Сначала проспали старт, но потом показали зубы.`
                ]
              : [
                  `Наконец перестали пулять мяч куда попало и начали открываться между линиями. Этот гол сильно сбил кураж хозяевам.`,
                  `Просто выдержали первые 15 минут штурма и поймали свой момент — на выезде это дорогого стоит.`
                ],
            sideSeed,
            4
          )
        });
      } else if (isHomeSide) {
        list.push({
          question: `К перерыву ${htH}:${htA}, а в концовке у чужой штрафной было больше суеты и брака, чем мысли — сами запутались или «${opp}» перекусила ваш центр?`,
          answer: pickBySeed(
            pArch === "hothead_edgy"
              ? [
                  `Слишком много мельчим у штрафной — вместо удара начинаем искать лишний пас пяткой! Надо бить и лезть в стык, а не красоваться.`,
                  `Да никто нас не перекусывал, просто в последней передаче сами пороли простые мячи.`
                ]
              : [
                  `Спешим в решающем касании, когда «${opp}» сжимается к центру. В раздевалке тренер точно поправит эти открывания — сейчас он недоволен.`,
                  `Моменты вроде есть, но без последней искры — пока играем слишком предсказуемо для их защитников.`
                ],
            sideSeed,
            5
          )
        });
      } else {
        list.push({
          question: `На табло ${htH}:${htA}, игра идёт на встречных курсах — в раздевалке не боитесь, что во втором тайме «${opp}» просто перебегает вас в таком хаосе?`,
          answer: pickBySeed([
            `В таком открытом футболе на выезде всегда ходишь по лезвию, но зато и у них сзади дыры. Кто меньше наошибается в голове, тот и заберёт матч.`,
            `Да пусть бегут вперёд — за их спинами уже полно пространства, нам просто нужно точнее доводить первый пас до атаки.`
          ], sideSeed, 6)
        });
      }
    } else if (d === 0) {
      if (isHomeSide) {
        list.push({
          question: myShots >= oppShots + 2
            ? `Трибуны уже закипают от нулей на табло при вашем перевесе — почему мяч вообще не лезет в ворота «${opp}»?`
            : `Скучные 0:0 дома к перерыву: у «${myTeam}» не видно огня в атаке — экономите силы или вообще не знаете, как вскрывать «${opp}»?`,
          answer: myShots >= oppShots + 2
            ? pickBySeed(
                pArch === "hothead_edgy"
                  ? [
                      `Подходов куча, а в решающий момент то бьём в блок, то не хватает злости пропихнуть мяч с мясом! Сами себя раздражаем этими 0:0.`,
                      `«${opp}» вдесятером стоит в штрафной, под каждый удар бросаются, а мы играем слишком чисто и вежливо.`
                    ]
                  : [
                      `Позиции для удара вроде находим, но не хватает наглости в обыгрыше один в один у дуги. Во втором тайме надо рисковать смелее.`,
                      `Пытаемся завести мяч чуть ли не в пустые, вместо того чтобы чаще бить и идти на добивание.`
                    ],
                sideSeed,
                7
              )
            : pickBySeed([
                `Огонь есть, просто вязкая игра пошла в середине — «${opp}» перекрыла центр, пришлось упираться в фланги. После паузы точно ускоримся.`,
                `Не надо называть это экономией сил — идёт тяжёлая позиционная рубка, где одна ошибка может решить всё.`
              ], sideSeed, 8)
        });
      } else {
        list.push({
          question: oppShots >= myShots + 2
            ? `«${opp}» давила весь тайм, вы отбились на 0:0 — это план сработал или просто повезло, что ноги у соперника не туда смотрели?`
            : `Вязкие выездные 0:0 с минимумом остроты с вашей стороны — вы приехали сюда исключительно отбиваться?`,
          answer: oppShots >= myShots + 2
            ? pickBySeed(
                pArch === "stoic_concise"
                  ? [
                      `Если мы на нуле — значит, план пока работает. Хозяева всегда бегут в первые полчаса, дальше им станет тяжелее.`,
                      `Везение без черновой работы не приходит. Все пахали сзади, теперь надо цепляться за мяч впереди.`
                    ]
                  : [
                      `Да, дома «${opp}» сильно душила, приходилось стелиться под удары, где-то выручило и везение. Но в раздевалке точно попросят смелее выходить в контратаки.`,
                      `Отбиваться 90 минут тяжело — сейчас переведём дух и начнём чаще кусаться на чужой половине.`
                    ],
                sideSeed,
                9
              )
            : pickBySeed([
                `Никто не ставил задачу просто стоять в своей штрафной, но хозяева вяжут выход из обороны. Во втором тайме нужно больше смелости впереди.`,
                `Выездное очко пока в руках, но если не начнём создавать остроту у ворот «${opp}», до финального свистка будет очень жарко.`
              ], sideSeed, 10)
        });
      }
    } else if (d > 0) {
      list.push(isHomeSide ? {
        question: `Ведёте ${htH}:${htA} к перерыву, но в последние десять минут чуть не привезли себе ответный — откуда эта вальяжность раньше времени?`,
        answer: pickBySeed(
          pArch === "veteran_leader"
            ? [
                `Вот и я в раздевалке сейчас буду ругаться из-за этих последних минут! Счёт ${htH}:${htA} вообще ничего не гарантирует, ещё тайм пахать.`,
                `Чуть поймали расслабон на фоне трибун — хорошо, что свисток на перерыв прозвучал вовремя, остудит головы.`
              ]
            : [
                `Счёт скользкий, нельзя так садиться и отдавать инициативу. Сейчас тренер нам быстро напомнит, что матч ещё не выигран.`,
                `Сами почувствовали, что чуть сбросили скорость в прессинге — во втором тайме надо сразу идти за следующим мячом.`
              ],
          sideSeed,
          11
        )
      } : {
        question: `В гостях вы сенсационно/уверенно ведёте ${htH}:${htA}, стадион свистит своим — боитесь, что во втором тайме «${opp}» устроит вам адский штурм?`,
        answer: pickBySeed(
          pArch === "flair_expressive"
            ? [
                `Пусть свистят — значит, всё делаем правильно! Пусть штурмуют, у нас тогда ещё больше пространства появится за их спинами.`,
                `Такая тишина на чужом стадионе — лучшая награда за первый тайм. Но расслабляться нельзя ни на секунду.`
              ]
            : [
                `Штурм точно будет, дома «${opp}» так просто не сдастся. Главное — не вжаться в свою штрафную с первой минуты после перерыва.`,
                `Пока сработала и дисциплина, и наглость в атаке. Но все понимают, что самые тяжёлые 45 минут ещё впереди.`
              ],
          sideSeed,
          12
        )
      });
    } else {
      list.push(isHomeSide ? {
        question: `Проигрывать дома к перерыву ${htH}:${htA} — прямо сейчас в раздевалке будет жёсткий разбор полётов? Как вообще объяснить такой провал при своих трибунах?`,
        answer: pickBySeed(
          pArch === "hothead_edgy"
            ? [
                `А чего тут объяснять?! Проиграли почти все стыки на своей половине и ходили пешком в ключевых эпизодах. Сейчас в раздевалке мало никому не покажется!`,
                `Стыдно перед трибунами за такой первый тайм, если говорить честно. Пора просыпаться, иначе завтра будет неловко смотреть людям в глаза.`
              ]
            : pArch === "young_hungry"
              ? [
                  `Очень тяжело уходить в раздевалку под гул своих болельщиков... Везде опоздали на полшага, сами подарили «${opp}» уверенность. Надо выходить и грызть землю.`,
                  `Да, сейчас тренер разнесёт нас по делу — мы сами упустили нить игры в простых эпизодах.`
                ]
              : [
                  `Объяснение простое: проиграли борьбу в середине и сами дали «${opp}» свободу. В перерыве нужен жёсткий, честный разговор без оправданий.`,
                  `Плохо сыграли в первых 45 минутах, нет смысла искать отговорки. Либо резко меняем отношение, либо упустим матч окончательно.`
                ],
          sideSeed,
          13
        )
      } : {
        question: `На выезде вы горите ${htH}:${htA} — команда просто не выдержала давления «${opp}» или это следствие грубых ошибок сзади?`,
        answer: pickBySeed([
          `Скорее сами подарили хозяевам лёгкие заходы в штрафную, когда теряли мяч при выходе. Выдержать давление можно, если не привозить себе на ровном месте.`,
          `«${opp}» действительно взвинтила темп, а мы задрожали в паре простых эпизодов. Но разница не критичная — один мяч всё вернёт.`
        ], sideSeed, 14)
      });
    }

    // Вопрос 2 — колкий/эмоциональный фокус по роли, эпизоду и характеру (разные углы для хозяев и гостей!)
    if (pScored) {
      list.push({
        question: `Вы забили на ${pScored.min}-й, но в паре других эпизодов ошибались в простых передачах — адреналин мешает или ноги уже тяжёлые?`,
        answer: pickBySeed(
          pArch === "young_hungry"
            ? [
                `После гола реально чуть захлестнуло эмоциями, хотелось сразу бежать за вторым — отсюда и спешка в пасе! В перерыве выдохну.`,
                `Да, пару раз поторопился — сам на себя злюсь за тот брак, надо сыграть попроще и надёжнее.`
              ]
            : [
                `Брака хватало, не спорю — темп жёсткий, «${opp}» сразу накрывает со спины. Но главное, что в решающей точке всё-таки наказали.`,
                `Когда бьёшься в такой плотности, чистых касаний не бывает. Сейчас поправлю прицел в раздевалке.`
              ],
          sideSeed,
          15
        )
      });
    } else if (pAssisted) {
      list.push({
        question: `Отдали голевой пас на ${pAssisted.min}-й, но кроме этого момента вас почти не было видно на мяче — «${opp}» плотно закрыла?`,
        answer: pickBySeed(
          pArch === "hothead_edgy"
            ? [
                `Меня двое постоянно держат за майку без мяча — вот и приходится уводить их и открывать зоны партнёрам! Если вам этого не видно с бровки — смотрите шире.`,
                `Пусть хоть трое держат, мне достаточно одного свободного метра, чтобы сделать гол.`
              ]
            : [
                `Плотно играют по мне с первой минуты, воздуха почти нет. Приходится больше работать без мяча и ждать одной ошибки защитников.`,
                `Необязательно таскать мяч весь тайм, если один точный пас вскрывает всю оборону.`
              ],
          sideSeed,
          16
        )
      });
    } else if (pGroup === "GK") {
      list.push({
        question: mySaves >= 2
          ? `Вы уже ${mySaves} раз спасали команду — в раздевалке собираетесь жёстко предъявить защитникам за такой проходной двор?`
          : `Первый тайм потребовал от вас постоянного крика на оборону — не кажется, что защитники сегодня плывут?`,
        answer: mySaves >= 2
          ? pickBySeed(
              pArch === "hothead_edgy" || pArch === "veteran_leader"
                ? [
                    `А я и на поле уже наорал на них так, что на верхнем ярусе слышали! Нельзя так терять игроков на дуге — сейчас в раздевалке договорим.`,
                    `Спасать — моя работа, но не по пять раз за тайм с убойной дистанции! Надо просыпаться сзади.`
                  ]
                : [
                    `Пару раз прозевали подбор и дали бить слишком свободно. Без злости, но жёстко разберём эти эпизоды сейчас на доске.`,
                    `Ребята стараются стелиться под мяч, просто в паре моментов потеряли концентрацию при переходах.`
                  ],
              sideSeed,
              17
            )
          : `Приходится постоянно подсказывать голосом — «${opp}» хитро меняет зоны, и на полсекунды замолкать нельзя.`
      });
    } else if (pCarded) {
      list.push({
        question: `Вы уже висите на жёлтой карточке и постоянно спорите с судьёй — не боитесь оставить «${myTeam}» вдесятером во втором тайме?`,
        answer: pickBySeed(
          pArch === "hothead_edgy"
            ? [
                `Так если арбитр свистит только в одну сторону, как тут молчать?! Ладно, голову придётся остудить — подводить парней удалением я точно не собираюсь.`,
                `Обещаю без глупых подкатов сзади, но убирать ноги я тоже не буду — это футбол, а не танцы.`
              ]
            : [
                `Спорить сейчас правда бессмысленно — судья и так жёсткий, второй горчичник никому не нужен. В перерыве выдохну и буду действовать чище корпусом.`,
                `Понимаю риск, поэтому во втором тайме придётся играть на опережение головой, без лишнего риска в стыках.`
              ],
          sideSeed,
          18
        )
      });
    } else if (isHomeSide && (htHasVar || htHasRed || htHasPost)) {
      list.push({
        question: htHasRed
          ? `Удаление в первом тайме ударило по команде — внутри нет злости за такую недисциплинированность или считаете красную высосанной из пальца?`
          : htHasVar
            ? `VAR уже убил кучу нервов и темпа до перерыва — эти вечные паузы выводят игроков из себя?`
            : `Каркас ворот уже спас вас от верного гола — звоночек прозвенел, а оборона всё равно трещит?`,
        answer: htHasRed
          ? `Эмоции сейчас бьют через край, судейство комментировать опасно. Но теперь выбора нет — придётся пахать за двоих.`
          : htHasVar
            ? `Когда стоишь и мёрзнешь три минуты, пока кто-то там смотрит кино, весь ритм пропадает. Бесит всех на поле, но приходится терпеть.`
            : `Хорошо, что штанга выручила, но второй раз так не пронесёт. Надо просыпаться на подборах, пока «${opp}» нас не наказала.`
      });
    } else if (!isHomeSide && (htHasSub || myYc >= 2 || htYcHome + htYcAway >= 3)) {
      list.push({
        question: htHasSub
          ? `Ранние перестановки ещё в первом тайме сломали ваши связки — команда вообще понимает сейчас, кто куда бежит?`
          : `Уже ${htYcHome + htYcAway} жёлтых за первый тайм — вы вышли играть в футбол или сводить счёты на костях?`,
        answer: htHasSub
          ? `Первые минут пять после перестановки правда путались в передаче игроков, но потом перекричались и подстроились.`
          : `Это жёсткая мужская рубка, где никто не хочет отдать ни сантиметра. Иногда искры летят, но в рамках борьбы.`
      });
    } else if (isHomeSide) {
      const homeAngleQ: Record<"GK" | "DEF" | "MID" | "FWD", InterviewQAItem> = {
        GK: {
          question: `Когда «${opp}» резко переводит на дальнюю, ваши защитники будто теряются — почему нет элементарного подсказа?`,
          answer: `При шуме трибун не всегда слышат с первого раза, приходится руками буквально расставлять. Сейчас в перерыве разберём эти смещения.`
        },
        DEF: {
          question: `Форварды «${opp}» пару раз развернули вашу оборону слишком легко — не хватает скорости или взаимопонимания?`,
          answer: pArch === "stoic_concise"
            ? `Проспали два разворота на линии. Скорости хватает, просто нельзя зевать за спиной.`
            : `В паре эпизодов не успели подстраховать друг друга — неприятный момент, в перерыве уже намечается жёсткий разбор.`
        },
        MID: {
          question: `В центре поля вы часто теряете мяч под давлением «${opp}» — партнёры прячутся от паса или вы сами передерживаете?`,
          answer: pArch === "hothead_edgy"
            ? `Когда поднимаешь голову, а все стоят и смотрят — естественно приходится тащить самому! Надо больше движения без мяча.`
            : `И то и другое: соперник жмёт плотно, а мы иногда делаем лишнее касание вместо игры в стенку.`
        },
        FWD: {
          question: `У вас почти нет чистых моментов у ворот «${opp}» — полузащита до вас мяч не доносит или вы сами застряли в кармане у защитников?`,
          answer: pArch === "flair_expressive"
            ? `Стоит чуть оторваться — сразу двое виснут на спине. Но дайте мне два хороших паса на ход во втором тайме, и разговор будет другим.`
            : `Пока мало быстрых переводов вперёд — защитники успевают сесть. В раздевалке договоримся, как чаще запускать мяч за спины.`
        }
      };
      list.push(homeAngleQ[pGroup]);
    } else {
      const awayAngleQ: Record<"GK" | "DEF" | "MID" | "FWD", InterviewQAItem> = {
        GK: {
          question: `Под таким давлением стадиона «${opp}» вам уже приходилось кричать на партнёров — боитесь, что в конце концов концентрация дрогнет?`,
          answer: `Если не кричать — точно дрогнет. Пока держим штрафную, но во втором тайме нельзя привозить глупые угловые и фолы у дуги.`
        },
        DEF: {
          question: `Фланги «${opp}» раз за разом вскрывают вашу зону — крайние защитники просто не успевают за темпом?`,
          answer: `Нагрузка дикая, вингеры не всегда успевают вернуться на помощь. В перерыве надо перераспределить подстраховку, иначе во втором тайме додавят.`
        },
        MID: {
          question: `Вы слишком много бегаете без мяча — хватит ли вообще бензина на второй тайм против «${opp}»?`,
          answer: pArch === "young_hungry"
            ? `Дыхалка горит, не буду врать! Но адреналин держит, сейчас переведём дух в раздевалке и снова попрём.`
            : `Без мяча бегать всегда в два раза тяжелее. Нужно не просто выбивать вперёд, а забирать контроль хотя бы отрезками.`
        },
        FWD: {
          question: `Вы весь тайм провели в черновой беготне, почти не видя чужой штрафной — не раздражает такая роль на выезде?`,
          answer: pArch === "hothead_edgy"
            ? `Раздражает, конечно, когда бегаешь за защитниками вместо того, чтобы бить по воротам! Но ради команды приходится пахать и ждать одного шанса.`
            : `На выезде форварду всегда несладко — сначала грызёшь прессинг, потом ловишь один момент. Терпения пока хватает.`
        }
      };
      list.push(awayAngleQ[pGroup]);
    }

    // Вопрос 3 (обязательный): накал / счёт / разбор 2-го тайма
    if (htH + htA >= 3) {
      list.push(isHomeSide ? {
        question: `Счёт ${htH}:${htA} уже к перерыву — болельщикам весело, а вам самим не стыдно за такой бардак в обороне с обеих сторон?`,
        answer: `Весело всем, кроме тренеров и вратарей! В перерыве точно услышим про дисциплину сзади, но бросать атаку мы тоже не станем.`
      } : {
        question: `Качели ${htH}:${htA} выжали кучу сил — во втором тайме закроетесь на замок или продолжите эту перестрелку?`,
        answer: `В гостях играть в русскую рулетку опасно — первые десять минут после паузы нужно успокоить мяч, а там посмотрим, кто дрогнет.`
      });
    } else if (f?.derby) {
      list.push(isHomeSide ? {
        question: `В дерби с «${opp}» стычки после свистка почти на каждом метре — личная неприязнь уже зашкаливает?`,
        answer: `На дерби друзей нет — никто не хочет уступать ни дюйма, отсюда и постоянные искры. Главное, не сжечь себя красной карточкой.`
      } : {
        question: `Весь стадион «${opp}» освистывает каждое ваше касание в дерби — это злит или подстёгивает?`,
        answer: `Чем громче свистят, тем сильнее хочется заткнуть трибуны хорошим голом. Такая злость только заводит.`
      });
    } else {
      list.push(isHomeSide ? {
        question: `Что самое важное нужно поменять за эти 15 минут в раздевалке, чтобы второй тайм пошёл по вашему сценарию против «${opp}»?`,
        answer: pickBySeed(
          pArch === "stoic_concise"
            ? [
                `Быстрее двигать мяч в касание и не проигрывать подборы перед штрафной.`,
                `Меньше брака в простых передачах и больше агрессии на чужой половине.`
              ]
            : [
                `Нужно добавить скорости при переходе в атаку и смелее лезть в штрафную «${opp}», пока они не успели перестроиться.`,
                `Убрать ненужную спешку в последней трети — подходы есть, пора уже превращать их в моменты.`
              ],
          sideSeed,
          21
        )
      } : {
        question: `На второй тайм выходите с ощущением, что «${opp}» по силам дожать, или главная задача — не развалиться под давлением трибун?`,
        answer: pickBySeed(
          pArch === "hothead_edgy"
            ? [
                `Если думать только как бы не пропустить — точно пропустишь! Выйдем кусаться и искать свои шансы.`,
                `Да чего их бояться? Обычные люди, тоже ошибаются — надо просто давить на слабые зоны.`
              ]
            : [
                `Главное — перетерпеть первые десять минут после паузы, а дальше у «${opp}» появятся разрывы, за которые можно зацепиться.`,
                `Точно не собираемся стоять в своей штрафной — нужно чаще цепляться за мяч и огрызаться впереди.`
              ],
          sideSeed,
          22
        )
      });
    }

    // Вопрос 4 (опционально для живого 3–4 формата): атмосфера / физика / личный настрой
    if (list.length < 4 && ((sideSeed & 1) === 1 || htH + htA >= 3 || f?.derby)) {
      list.push(isHomeSide ? {
        question: `По ощущениям на поле, у вас вообще хватает свежести, чтобы взвинтить темп после перерыва против «${opp}»?`,
        answer: pickBySeed([
          `Ноги пока свежие, адреналин держит — дома при своих трибунах на морально-волевых всегда добавляешь.`,
          `Темп приличный, конечно подсели к 40-й минуте, но сейчас переведём дух и снова включим высокий прессинг.`
        ], sideSeed, 23)
      } : {
        question: `Насколько сильно шум трибун и погода сегодня мешают подсказу внутри вашей команды?`,
        answer: pickBySeed([
          `Крик на поле стоит такой, что в пяти метрах уже не слышно — приходится буквально руками показывать, кто кого держит.`,
          `К атмосфере уже привыкли после первых десяти минут, больше мешает собственная спешка в простых эпизодах.`
        ], sideSeed, 24)
      });
    }

    return list;
  };

  const makePostCoachQa = (isHomeSide: boolean): InterviewQAItem[] => {
    const persona = isHomeSide ? coachHomePersona : coachAwayPersona;
    const arch = persona.archetype;
    const myGoals = isHomeSide ? hg : ag;
    const oppGoals = isHomeSide ? ag : hg;
    const myShots = isHomeSide ? fullShotsHome : fullShotsAway;
    const oppShots = isHomeSide ? fullShotsAway : fullShotsHome;
    const opp = isHomeSide ? awayName : homeName;
    const d = myGoals - oppGoals;
    const isComeback = isHomeSide ? isComebackHome : isComebackAway;
    const isBlown = isHomeSide ? blownLeadHome : blownLeadAway;
    const cSeed = seed ^ (isHomeSide ? 0x31415926 : 0x27182818);

    const sharpPostWin = oppShots > myShots + 2 || isBlown || (cSeed % 3 === 0);
    const q1 = d > 0
      ? (oppShots > myShots + 2
          ? `Победа ${hg}:${ag} в кармане, но «${opp}» переиграла вас по моментам и прижала в концовке — самим не тревожно за такое качество футбола?`
          : sharpPostWin
            ? `Выиграли ${hg}:${ag} у «${opp}», но отрезками команда заметно проседала — что именно до сих пор вызывает вопросы?`
            : pickBySeed([
                `Победа ${hg}:${ag} над «${opp}» — что сегодня в действиях команды сработало лучше всего?`,
                `За счёт чего удалось переломить «${opp}» и довести матч до победы ${hg}:${ag}?`
              ], cSeed, 7))
      : d === 0
        ? (isHomeSide
            ? (sharpPostWin
                ? `Домашние ${hg}:${ag} против «${opp}» под свист части трибун — признаёте, что потеряли два очка из-за собственных просчётов?`
                : `Ничья ${hg}:${ag} с «${opp}» на своём поле — чего не хватило, чтобы дожать соперника?`)
            : `Ничья ${hg}:${ag} на выезде — довольны одним очком или всё-таки обидно, что упустили победу?`)
        : (d <= -2
            ? `Крупное поражение ${hg}:${ag} от «${opp}» — в какой момент команда просто развалилась, и не пора ли встряхнуть основу жёсткими мерами?`
            : `Поражение ${hg}:${ag} от «${opp}» — что именно пошло не по вашему плану в этой встрече?`);

    const a1ByArch: Record<CoachVoiceArchetype, string[]> = {
      blunt_ironic: d > 0
        ? [
            `Тревожно? Нет, тревожно было бы при 0:3 на табло. Да, во втором тайме местами играли откровенно плохо — я об этом ребятам прямо в раздевалке сказал, эйфории ноль.`,
            `Моменты у «${opp}» считают пусть статистики. Мы забили больше, хотя вопросов к содержанию — особенно по потерям в центре — у меня вагон.`
          ]
        : d === 0
          ? [
              `Признаю — сами себе привезли проблемы. При таком количестве брака в последней трети ждать подарков смешно. Устраивает ли меня 1 очко? Конечно нет.`,
              `Вы так спрашиваете, будто мы на тренировку приехали за одним очком. Выходили выигрывать, но сами не реализовали то, что обязаны были забивать.`
            ]
          : [
              `«Развалились» — жёстко, но по второму тайму близко к правде. План на доске не бегает, бегают люди — сегодня мы проиграли слишком много дуэлей. Буду спрашивать жёстко.`,
              `Если проиграли ${hg}:${ag} — значит, и я ошибся, и игроки не выполнили элементарных вещей. Прятаться за красивые фразы смысла не вижу.`
            ],
      fiery_emotional: d > 0
        ? [
            `Да, я сам чуть голос не сорвал у бровки в концовке! Мы сами подарили «${opp}» эти нервы, но команда отдала сердце и выгрызла победу! Это дорогого стоит!`,
            `Не хочу сейчас разбирать ошибки с кислой миной — парни вытащили тяжелейшую битву, хотя претензий к нашим потерям хватает, завтра поговорим!`
          ]
        : d === 0
          ? [
              `Обидно до слёз отпускать такой матч дома! Моментов создали достаточно, но когда не забиваешь своё — потом дрожишь до 95-й минуты!`,
              `Ребята бились, как львы, на выезде против «${opp}», но одно очко после такого сценария ощущается как удар под дых!`
            ]
          : [
              `Мне стыдно за то, как мы отдали ключевые минуты! Так выключаться из борьбы нельзя — я первый несу ответственность, но и игроки должны посмотреть в зеркало!`,
              `Не могу спокойно это переваривать! Когда команда перестаёт грызть газон после пропущенного мяча — это недопустимо!`
            ],
      strict_demanding: d > 0
        ? [
            `Три очка есть, но качеством концовки я категорически недоволен. Если кто-то решил, что после финального свистка все молодцы — завтра на базе быстро спустим на землю.`,
            `Позволили «${opp}» слишком много стандартов и подборов. По самоотдаче вопросов меньше, по дисциплине — предостаточно.`
          ]
        : d === 0
          ? [
              `Терять очки при таком сценарии — недопустимо. Нам не хватило злости в чужой штрафной и хладнокровия в ключевой момент.`,
              `Ничья на выезде не повод для радости, когда сам отдаёшь эпизоды. Работаем дальше, спрос с каждого будет жёсткий.`
            ]
          : [
              `Сегодня мы уступили в характере и игровой дисциплине. Кто не выдерживает конкуренции и выключается в эпизодах — сядет на скамейку, фамилии значения не имеют.`,
              `Провалили ключевые переходы, допустили элементарные ошибки при опеке. Разбор будет крайне жёстким.`
            ],
      calm_restraint: d > 0
        ? [
            `В таких матчах главное — результат, хотя конечно не всё получалось так, как планировали. Знаем свои слабые места и спокойно будем их поправлять.`,
            `Не нужно драматизировать: соперник заставил нас много обороняться, но команда проявила терпение.`
          ]
        : d === 0
          ? [
              `Болельщиков можно понять — всегда хочется победы дома. Не хватило точности в завершении, но в целом команда старалась держать структуру.`,
              `Сложный выезд против хорошего соперника. При иных обстоятельствах могли дожать, но результат принимаем спокойно.`
            ]
          : [
              `Спокойно проанализируем ошибки на видео, сейчас на эмоциях выводы делать не стоит. Ответственность за поражение всегда на главном тренере.`,
              `Сегодня «${opp}» лучше использовала свои моменты. Нам не хватило свежести и чистоты решений — нужно быстрее переключиться к следующему туру.`
            ],
      analytical_pragmatic: d > 0
        ? [
            `Проседание во втором тайме связано с усталостью в опорной зоне и потерями после перехвата. Взяли три очка за счёт компактности в штрафной, но над выходом из-под прессинга ещё работать и работать.`,
            `Статистика ударов не всегда отражает качество моментов. Да, позволили «${opp}» несколько опасных подходов с фланга — это явный просчёт, который разберём.`
          ]
        : d === 0
          ? [
              `Мы контролировали нужные зоны, но в последней фазе не сработало качество принятия решений. При счёте ${hg}:${ag} упустили два чистых подхода.`,
              `Потеря баланса между атакой и подстраховкой не дала дожать «${opp}». Обидная потеря очков по содержанию игры.`
            ]
          : [
              `Перелом случился в тот момент, когда мы перестали успевать за сменой флангов и проиграли подборы перед штрафной. При ${hg}:${ag} оправдываться бессмысленно — по делу уступили в деталях.`,
              `Не сработала задумка в средней линии, физически подсели раньше соперника. Будем корректировать сочетания.`
            ],
      open_passionate: d > 0
        ? [
            `Уф, чуть не поседел в последние десять минут! Честно скажу: футбол был местами хаотичный, но мне нравится, что команда не трусила и шла забивать.`,
            `Да, «${opp}» давила прилично, в конце пришлось потерпеть — зато болельщики увидели живой матч с эмоциями, а не скучную возню.`
          ]
        : d === 0
          ? [
              `Обидно, конечно, но такой футбол мне ближе, чем закрытые 0:0 без моментов. Жаль только, что не дожали в концовке — публика заслуживала победы.`,
              `В каких-то эпизодах сами заигрались и открыли зоны, за что и поплатились. Но за желание играть вперёд я ребят не упрекну.`
            ]
          : [
              `Не буду врать и приукрашивать: сегодня «${opp}» была острее и злее, а мы сыграли ниже своего уровня. Очень больно так проигрывать, надо извиниться перед фанатами.`,
              `Риск в нашем стиле не всегда приносит победу — сегодня ошибки в обороне перечеркнули всё.`
            ]
    };

    const list: InterviewQAItem[] = [
      { question: q1, answer: pickBySeed(a1ByArch[arch], cSeed, 1) }
    ];

    if (isBlown) {
      list.push({
        question: `Вы вели к перерыву, а во втором тайме всё посыпалось — в раздевалке не ту установку дали или сами игроки бросили играть?`,
        answer: pickBySeed(
          arch === "blunt_ironic"
            ? [`Ага, я в перерыве специально зашёл и сказал: «Ребята, давайте встанем и отдадим матч». Конечно нет! Вышли расслабленные, думали дело сделано — и получили урок.`]
            : arch === "fiery_emotional"
              ? [`Я предупреждал их в перерыве, буквально кричал, чтобы не смели сбавлять темп! Вышли на поле — и на первые десять минут будто забыли всё, о чём говорили!`]
              : [`Предупреждали о реакции «${opp}», но потеряли концентрацию в начале второго тайма. Психологический сбой после первого пропущенного мяча сломал нам игру.`],
          cSeed,
          2
        )
      });
    } else {
      list.push({
        question: fullHasSubs
          ? (isHomeSide
              ? `Не кажется, что ваши замены во втором тайме скорее сбили ритм и ослабили команду, чем усилили игру?`
              : `Вышедшие со скамейки почти не цеплялись за мяч — резерв сейчас просто не тянет уровень основы?`)
          : `Почему вы так и не освежили игру заменами/основой в концовке, когда футболисты уже еле волочили ноги?`,
        answer: fullHasSubs
          ? pickBySeed(
              arch === "blunt_ironic"
                ? [`Вы оцениваете замены только по голам, а я — по объёму и травмам. Кто-то вошёл хорошо, кто-то слабовато, но основа к тому моменту уже выдохлась.`]
                : arch === "strict_demanding"
                  ? [`От вышедших со скамейки я действительно ждал гораздо большей агрессии. Не все попали в ритм — это факт, который они услышат лично.`]
                  : [`Нужно было освежить движение в конкретных зонах — часть ребят сработала здорово, но не все сразу попали в темп такой нервной игры.`],
              cSeed,
              3
            )
          : `Нельзя ломать структуру ради галочки, когда матч идёт на зубах. Концовку доигрывали на морально-волевых — устали все, но дотерпели.`
      });
    }

    if (isComeback) {
      list.push({
        question: `В первом тайме команда выглядела обречённо — что такое жёсткое вы сказали в перерыве, что после паузы вышел другой коллектив?`,
        answer: pickBySeed(
          arch === "fiery_emotional"
            ? [`Дипломатии в перерыве не было — поговорили на повышенных тонах по-мужски! Ребята разозлились на самих себя и перевернули эту игру!`]
            : arch === "blunt_ironic"
              ? [`Пришлось напомнить пару простых истин без подбора красивых слов. Помогло — наконец-то начали бегать и выигрывать подборы.`]
              : [`В перерыве успокоили эмоции, перестроили давление и договорились смелее лезть в штрафную «${opp}». Характер команды сработал.`],
          cSeed,
          4
        )
      });
    } else if (fullHasLateGoal) {
      list.push({
        question: `Гол на последних минутах всё перевернул — это провал вашей/чужой физподготовки или элементарная паника в голове?`,
        answer: pickBySeed(
          arch === "strict_demanding"
            ? [`На 85-й минуте устают все, но выключать голову и стоять смотреть футбол нельзя — за такую секундную халатность наказывают мгновенно.`]
            : [`На финише уже решают нервы, концентрация и кто меньше ошибается в простой ситуации.`],
          cSeed,
          5
        )
      });
    }

    if (fullHasRed || fullHasVar) {
      list.push({
        question: `Судейство, карточки и VAR снова на первых полосах — считаете, что арбитр повлиял на итог, или не будете прятаться за свистки?`,
        answer: pickBySeed(
          arch === "fiery_emotional"
            ? [`Я могу взорваться прямо здесь, но завтра КДК просто выпишет мне штраф и бан! Все видели эти паузы и решения, выводы делайте сами!`]
            : arch === "blunt_ironic"
              ? [`Если я честно отвечу на ваш вопрос про арбитра и VAR — следующие пару матчей буду сидеть на трибуне. Так что улыбаемся и молчим.`]
              : arch === "calm_restraint"
                ? [`Прятаться за судейство мы не будем — в спорных эпизодах разберутся профильные органы, а нам надо разбираться прежде всего со своей игрой.`]
                : [`Паузы с VAR действительно рвали ритм игры и выводили футболистов из себя, но искать оправдание только в бригаде арбитров неправильно.`],
          cSeed,
          6
        )
      });
    }
    if (list.length < 3) {
      list.push({
        question: d > 0
          ? `Эта победа ${hg}:${ag} придаст спокойствия перед следующим туром, или уже сейчас видите, где команда может посыпаться в более тяжёлой игре?`
          : d === 0
            ? `Какой разговор сейчас был в раздевалке после ${hg}:${ag} — с облегчением выдохнули или жёстко прошлись по ошибкам?`
            : `Как собираетесь поднимать команду психологически после ${hg}:${ag} — кнутом на разборе или спокойной паузой перед следующим туром?`,
        answer: pickBySeed(
          arch === "blunt_ironic"
            ? [
                d > 0
                  ? `Спокойствие в футболе — это когда ты на пенсии. У нас уже завтра разбор тех моментов, где мы чуть не привезли себе проблемы.`
                  : `В раздевалке никто не улыбался. Ошибки разберём без красивых слов — к следующему туру должны выходить с другой головой.`
              ]
            : arch === "fiery_emotional"
              ? [
                  d > 0
                    ? `Эйфории не будет — порадовались пять минут и забыли! Против более злого соперника эти провалы нам не простят!`
                    : `Поговорили жёстко и по-мужски! Главное сейчас — не опустить головы, а выйти на следующий матч злыми и голодными!`
                ]
              : arch === "strict_demanding"
                ? [
                    `Завтра видеоразбор и спрос с каждого по эпизодам. Нам нужна стабильность, а не качели от матча к матчу.`
                  ]
                : [
                    d > 0
                      ? `Радуемся результату сегодня, но понимаем, что в деталях ещё можно заметно прибавить к следующей игре.`
                      : `Сделаем выводы спокойно, на холодную голову, и постараемся быстрее вернуть команде уверенность перед следующим туром.`
                  ],
          cSeed,
          8
        )
      });
    }

    if (list.length < 4 && ((cSeed & 1) === 1 || f?.derby || Math.abs(d) >= 2)) {
      list.push({
        question: isHomeSide
          ? `Как оцените атмосферу на трибунах и реакцию стадиона на ваш футбол сегодня?`
          : `После такого выезда (${hg}:${ag}) что в первую очередь скажете болельщикам, которые проделали дорогу за командой?`,
        answer: isHomeSide
          ? pickBySeed(
              d > 0
                ? [`Трибуны сегодня дали мощный импульс, приятно уходить под аплодисменты — команда этот заряд чувствовала весь второй тайм.`]
                : [`Болельщики имеют полное право быть недовольными, когда нет победы дома. Они поддерживали до конца, а отблагодарить их результатом мы не сумели.`],
              cSeed,
              9
            )
          : pickBySeed(
              d >= 0
                ? [`Огромное спасибо каждому, кто приехал поддержать нас на чужом поле — их было отлично слышно даже в самые нервные минуты.`]
                : [`Перед ребятами на гостевом секторе сейчас особенно неловко. Они потратили время и деньги, а мы не показали свой уровень.`],
              cSeed,
              10
            )
      });
    }
    return list;
  };

  const htHomeQa = makeHtPlayerQa(true);
  const htAwayQa = makeHtPlayerQa(false);
  const postHomeQa = makePostCoachQa(true);
  const postAwayQa = makePostCoachQa(false);

  const pseudoMotm = params.motm || getMatchMotm({ events, ctx }, { ...f, hg, ag }, homeName, awayName, coachHome, coachAway);
  const dynMotm = pseudoMotm ? buildDynamicMotmInterview(f, pseudoMotm, homeName, awayName, coachHome, coachAway, { events, stats: ctx?.stats }) : null;
  const motmOut = pseudoMotm ? {
    playerId: pseudoMotm.pid || pseudoMotm.playerId,
    playerName: pseudoMotm.name,
    pos: pseudoMotm.pos || "ЦП",
    teamId: pseudoMotm.teamId,
    teamName: pseudoMotm.teamName || pseudoMotm.team || homeName,
    teamLogo: pseudoMotm.teamLogo || __srvCtx.teamLogo(pseudoMotm.teamId),
    rating: pseudoMotm.rating || 7.5,
    headline: pseudoMotm.headline || `«${pseudoMotm.name}: без прикрас после матча ${homeName} — ${awayName}»`,
    quote: pseudoMotm.interview?.quote || dynMotm?.quote || `Матч получился слишком нервным (${hg}:${ag}) — вопросов к самим себе хватает.`,
    qa: normalizeQaList(pseudoMotm.interview?.qa, 1, 4).length ? normalizeQaList(pseudoMotm.interview?.qa, 1, 4) : (dynMotm?.qa || []),
    tacticsComment: "",
    mood: pseudoMotm.interview?.mood || dynMotm?.mood || "blunt"
  } : null;

  return {
    source: "formula",
    preMatch: {
      home: { coachName: cHomeName, teamId: f?.home, teamName: homeName, teamLogo: __srvCtx.teamLogo(f?.home), quote: preHomeQa[0].answer, qa: preHomeQa },
      away: { coachName: cAwayName, teamId: f?.away, teamName: awayName, teamLogo: __srvCtx.teamLogo(f?.away), quote: preAwayQa[0].answer, qa: preAwayQa }
    },
    halftime: {
      htScore: [htH, htA],
      home: { ...htHomeP, quote: htHomeQa[0].answer, qa: htHomeQa },
      away: { ...htAwayP, quote: htAwayQa[0].answer, qa: htAwayQa }
    },
    postMatch: {
      home: { coachName: cHomeName, teamId: f?.home, teamName: homeName, teamLogo: __srvCtx.teamLogo(f?.home), quote: postHomeQa[0].answer, qa: postHomeQa },
      away: { coachName: cAwayName, teamId: f?.away, teamName: awayName, teamLogo: __srvCtx.teamLogo(f?.away), quote: postAwayQa[0].answer, qa: postAwayQa }
    },
    motm: motmOut
  };
}

async function generateMatchInterviewsWithAI(params: {
  fixture: any;
  events: any[];
  ctx: any;
  light?: boolean;
  lightStats?: any;
  finalScore?: [number, number];
  existing?: any;
  missingSections?: {
    preHome?: boolean;
    preAway?: boolean;
    htHome?: boolean;
    htAway?: boolean;
    postHome?: boolean;
    postAway?: boolean;
    motm?: boolean;
  };
}) {
  const f = params.fixture;
  if (f?.tech) {
    return {
      interviews: null,
      hasPart1Ai: false,
      hasPart2Ai: false,
      hasAnyAi: false,
      preliminaryRatingsRes: { ratings: [], source: "formula", aiMotmId: null }
    };
  }
  const events = params.events || [];
  const ctx = params.ctx || {};
  const homeName = __srvCtx.sideDisplayName(f, "home");
  const awayName = __srvCtx.sideDisplayName(f, "away");
  const coachHome = ctx?.coaches?.home?.coach || __srvCtx.getCoachForTeam(f?.home);
  const coachAway = ctx?.coaches?.away?.coach || __srvCtx.getCoachForTeam(f?.away);
  const [hg, ag] = params.finalScore || [Number(f?.hg ?? f?.final?.[0] ?? 0), Number(f?.ag ?? f?.final?.[1] ?? 0)];
  const prelimStats = __srvCtx.computeStats(events, ctx, { final: true });
  if (params.light && params.lightStats) __srvCtx.applyLightStats(prelimStats, params.lightStats, ctx);
  const prelimMotm = getMatchMotm({ events, ctx, stats: prelimStats }, { ...f, hg, ag }, homeName, awayName, coachHome, coachAway);
  const baseObj = params.existing && typeof params.existing === "object"
    ? JSON.parse(JSON.stringify(params.existing))
    : buildFallbackMatchInterviews({
        fixture: f,
        events,
        ctx,
        homeName,
        awayName,
        coachHome,
        coachAway,
        motm: prelimMotm,
        finalScore: [hg, ag]
      });

  if (typeof __srvCtx.hasLLM !== "function" || !__srvCtx.hasLLM() || typeof __srvCtx.llmJSON !== "function") {
    return baseObj;
  }

  try {
    const [htH, htA] = baseObj.halftime.htScore;
    const firstHalfEvLines: string[] = [];
    const secondHalfEvLines: string[] = [];
    let subsCount = 0;
    let cardsCount = 0;
    for (const ev of events) {
      if (ev?.type === "sub") subsCount++;
      if (ev?.type === "yellow" || ev?.type === "red") cardsCount++;
      if (["goal", "own_goal", "red", "penalty", "var", "ref_error", "post", "save", "sub", "injury"].includes(ev?.type)) {
        const sLbl = ev.team === "home" ? homeName : ev.team === "away" ? awayName : "";
        const pl = Array.isArray(ev.players) && ev.players.length ? ` (${ev.players.join(", ")})` : "";
        const line = `${ev.min}' ${ev.type}${sLbl ? ` [${sLbl}]` : ""}${pl}: ${String(ev.text || "").slice(0, 95)}`;
        if (Number(ev?.min || 0) <= 45) {
          if (firstHalfEvLines.length < 14) firstHalfEvLines.push(line);
        } else {
          if (secondHalfEvLines.length < 16) secondHalfEvLines.push(line);
        }
      }
    }
    const hT = prelimStats?.teams?.home || {};
    const aT = prelimStats?.teams?.away || {};
    const possH = Array.isArray(prelimStats?.poss) ? prelimStats.poss[0] : 50;
    const htHomeCard = baseObj.halftime.home.playerId ? __srvCtx.player(baseObj.halftime.home.playerId) : null;
    const htAwayCard = baseObj.halftime.away.playerId ? __srvCtx.player(baseObj.halftime.away.playerId) : null;
    const motmCard = (prelimMotm?.pid || prelimMotm?.playerId) ? __srvCtx.player(prelimMotm.pid || prelimMotm.playerId) : null;
    const seed = hashStrSeed(`${f?.id || "m"}_${homeName}_${awayName}_${hg}_${ag}`);
    const cHomePersona = resolveCoachSpeechPersona(coachHome, seed);
    const cAwayPersona = resolveCoachSpeechPersona(coachAway, seed ^ 0x51f29a13);
    const htHomePersona = resolvePlayerSpeechPersona(htHomeCard, baseObj.halftime.home.pos, htHomeCard?.age, seed ^ 0x13579bdf);
    const htAwayPersona = resolvePlayerSpeechPersona(htAwayCard, baseObj.halftime.away.pos, htAwayCard?.age, seed ^ 0x2468ace1);
    const motmPersona = resolvePlayerSpeechPersona(motmCard, baseObj.motm?.pos || "ЦП", motmCard?.age, seed ^ 0x7a3b91cd);
    const painPoints = buildMatchPainPointsNote({
      events,
      homeName,
      awayName,
      hg,
      ag,
      htH,
      htA,
      stats: prelimStats,
      derby: !!f?.derby
    });

    const sys = `Ты — жёсткий спортивный корреспондент в микст-зоне и на пресс-конференции РПЛ + сценарист живых футбольных диалогов.
Твоя главная задача — УНИЧТОЖИТЬ однотипность и пресс-службовский картон! Каждый спикер должен звучать КАК РАЗНЫЙ ЖИВОЙ ЧЕЛОВЕК со своим характером, ритмом речи, эмоциями и реакцией на давление.

ЖЕЛЕЗНЫЕ ПРАВИЛА РЕАЛИЗМА:
1. РАЗНЫЕ МАНЕРЫ ОБЩЕНИЯ (КРИТИЧНО!):
   - Никогда не заставляй обоих тренеров и игроков говорить одним ровным «журнальным» языком!
   - Строго соблюдай переданный ниже голосовой паспорт каждого спикера (кто-то язвит и бросает встречные вопросы журналисту, кто-то взрывается с «!», кто-то суров и рубит короткими фразами, кто-то сдержан с холодком, кто-то говорит как молодой игрок на адреналине или уставший ветеран).
2. БАЛАНС ОБЫЧНЫХ И НЕУДОБНЫХ ВОПРОСОВ (КАК В РЕАЛЬНОЙ ЖИЗНИ!):
   - Не делай КАЖДОЕ интервью сплошным допросом с наездами! Большинство вопросов — живые, предметные и футбольные (выбор старта, атмосфера трибун, конкретные голы/сейвы, физика, дорога, интрига матча).
   - Очень неудобные и колкие вопросы задавай НЕ всегда, а ИНОГДА и ПО ДЕЛУ: когда в матче есть реальная болевая точка (упущенное преимущество, провальная замена, красная, привоз, ноль ударов, разгром, спорный VAR) либо примерно в 1 из 3–4 вопросов для журналистской остроты.
3. ЖИВЫЕ, КОЛКИЕ И ЭМОЦИОНАЛЬНЫЕ ОТВЕТЫ (БЕЗ ШТАМПОВ ПРЕСС-СЛУЖБЫ):
   - СТРОГО ЗАПРЕЩЕНЫ штампы вроде «мы настраивались на тяжёлую борьбу», «ребята отдали все силы», «будем работать на тренировках», «главное — три очка и командный дух».
   - Даже на обычный вопрос спикер отвечает в своём характере: с живыми эмоциями, иронией, усталостью, самокритикой, встречной репликой или (на особенно провокационный вопрос при плохом исходе) коротким отказом. Без матерной брани.
   - НИ ОДИН вопрос в рамках всего матча не должен повторяться или зеркалить другой блок!
4. ГЛАВНЫЕ ТРЕНЕРЫ ТОЛЬКО ДО И ПОСЛЕ МАТЧА:
   - ДО МАТЧА (preMatchHome, preMatchAway): ОБЯЗАТЕЛЬНО по 3–4 РАЗНЫХ вопроса и ответа каждому тренеру (состав и стартовый план, атмосфера/погода/выезд, стандарты/скамейка и, при случае, один колючий вопрос — БЕЗ предсказаний счёта и минут голов!).
   - ПОСЛЕ МАТЧА (postMatchHome, postMatchAway): ОБЯЗАТЕЛЬНО по 3–4 РАЗНЫХ вопроса и характерных ответа каждому тренеру по итогам игры.
5. В ПЕРЕРЫВЕ (halftimePlayerHome, halftimePlayerAway): интервью дают ТОЛЬКО 2 игрока — по одному от каждой команды (тренеров в перерыве НЕ интервьюируем!). ОБЯЗАТЕЛЬНО по 3–4 ПОЛНОСТЬЮ РАЗНЫХ вопроса и ответа строго по событиям 1-го тайма и счёту ${htH}:${htA} (игроки НЕ знают 2-й тайм!). КАТЕГОРИЧЕСКИ ЗАПРЕЩЕНО задавать обоим игрокам одинаковые, шаблонные или зеркальные вопросы!
6. ЛУЧШИЙ ИГРОК МАТЧА ПОСЛЕ МАТЧА (motmQa): ОБЯЗАТЕЛЬНО 3–4 РАЗНЫХ живых вопроса и эмоциональных ответа (вплоть до раздражения или отказа при тяжёлом поражении). СТРОГО ЗАПРЕЩЕНО спрашивать лучшего игрока о тактике, схемах или установках тренера, и игрок НЕ должен рассуждать о тактике!
Отвечай строго одним JSON-объектом.`;

    const miss = params.missingSections;
    const onlyMissingHint = miss
      ? `\nСгенерируй как минимум следующие недостающие блоки (остальные можно также выдать свежими или краткими): ${Object.entries(miss).filter(([, v]) => v).map(([k]) => k).join(", ")}.`
      : "";

    const user = `Матч: ${homeName} ${hg}:${ag} ${awayName} (после 1-го тайма ${htH}:${htA})${f?.derby ? " — ДЕРБИ" : ""}${f?.pen ? `, серия пенальти ${f.pen.hg}:${f.pen.ag}` : ""}.
Турнир: ${__srvCtx.compName(f) || f.comp} (${__srvCtx.roundLabel(f) || ""}). Погода: ${f?.weatherShort || f?.weather || "обычная"}.
Статистика: владение ${possH}:${100 - possH}%, удары ${hT.sh ?? 0}:${aT.sh ?? 0} (в створ ${hT.sot ?? 0}:${aT.sot ?? 0}), xG ${hT.xg ?? 0}:${aT.xg ?? 0}, карточки: ${cardsCount}, замен: ${subsCount}.

ГОЛОСОВЫЕ ПАСПОРТА И ХАРАКТЕРЫ СПИКЕРОВ (ОБЯЗАТЕЛЬНО СОБЛЮДАЙ РАЗНИЦУ!):
- Тренер «${homeName}» (до и после матча): ${baseObj.preMatch.home.coachName} | характер: ${coachHome?.temperament || "уравновешенный"} | архетип: ${cHomePersona.label}. ${cHomePersona.promptGuide}
- Тренер «${awayName}» (до и после матча): ${baseObj.preMatch.away.coachName} | характер: ${coachAway?.temperament || "уравновешенный"} | архетип: ${cAwayPersona.label}. ${cAwayPersona.promptGuide}
- Игрок «${homeName}» в перерыве: ${baseObj.halftime.home.playerName} (${baseObj.halftime.home.pos}${htHomeCard?.age ? `, ${htHomeCard.age} л.` : ""}${htHomeCard?.character ? `, характер: ${htHomeCard.character}` : ""}) | архетип: ${htHomePersona.label}. ${htHomePersona.promptGuide}
- Игрок «${awayName}» в перерыве: ${baseObj.halftime.away.playerName} (${baseObj.halftime.away.pos}${htAwayCard?.age ? `, ${htAwayCard.age} л.` : ""}${htAwayCard?.character ? `, характер: ${htAwayCard.character}` : ""}) | архетип: ${htAwayPersona.label}. ${htAwayPersona.promptGuide}
- Лучший игрок матча (MOTM, после матча): ${baseObj.motm?.playerName || baseObj.halftime.home.playerName} (${baseObj.motm?.teamName || homeName}, поз. ${baseObj.motm?.pos || "ЦП"}${motmCard?.age ? `, ${motmCard.age} л.` : ""}, оценка ${baseObj.motm?.rating || "7.6"}, голы ${prelimMotm?.goals || 0}, ассисты ${prelimMotm?.assists || 0}, сейвы ${prelimMotm?.saves || 0}, отборы ${prelimMotm?.tackles || 0}${motmCard?.character ? `, характер: ${motmCard.character}` : ""}) | архетип: ${motmPersona.label}. ${motmPersona.promptGuide}

БОЛЕВЫЕ ТОЧКИ МАТЧА (ИСПОЛЬЗУЙ ДЛЯ ОСТРЫХ ВОПРОСОВ ПО СИТУАЦИИ, А НЕ В КАЖДОМ ПУНКТЕ):
${painPoints.length ? painPoints.map((h) => `- ${h}`).join("\n") : `- Обычная боевая игра без явных скандалов: сочетай предметные футбольные вопросы и редкую журнальную колкость.`}

События 1-го тайма (ТОЛЬКО для перерыва):
${firstHalfEvLines.length ? firstHalfEvLines.join("\n") : "Упорная позиционная борьба без голов и удалений в первом тайме."}

События 2-го тайма и концовки:
${secondHalfEvLines.length ? secondHalfEvLines.join("\n") : "Второй тайм прошёл в плотной борьбе без крупных инцидентов."}${onlyMissingHint}

Верни строго JSON вида (В КАЖДОМ массиве ОБЯЗАТЕЛЬНО по 3–4 РАЗНЫХ вопроса и ответа!):
{
  "preMatchHome": [ { "question": "вопрос 1", "answer": "..." }, { "question": "вопрос 2", "answer": "..." }, { "question": "вопрос 3", "answer": "..." } ],
  "preMatchAway": [ { "question": "вопрос 1", "answer": "..." }, { "question": "вопрос 2", "answer": "..." }, { "question": "вопрос 3", "answer": "..." } ],
  "halftimePlayerHome": [ { "question": "вопрос 1 по 1-му тайму", "answer": "..." }, { "question": "вопрос 2", "answer": "..." }, { "question": "вопрос 3", "answer": "..." } ],
  "halftimePlayerAway": [ { "question": "другой вопрос 1 по 1-му тайму", "answer": "..." }, { "question": "вопрос 2", "answer": "..." }, { "question": "вопрос 3", "answer": "..." } ],
  "postMatchHome": [ { "question": "вопрос 1", "answer": "..." }, { "question": "вопрос 2", "answer": "..." }, { "question": "вопрос 3", "answer": "..." } ],
  "postMatchAway": [ { "question": "вопрос 1", "answer": "..." }, { "question": "вопрос 2", "answer": "..." }, { "question": "вопрос 3", "answer": "..." } ],
  "motmHeadline": "яркий нешаблонный заголовок для интервью лучшего игрока",
  "motmQa": [ { "question": "не про тактику! 1", "answer": "..." }, { "question": "вопрос 2", "answer": "..." }, { "question": "вопрос 3", "answer": "..." } ],
  "motmMood": "tense | irritated | proud | blunt | refusal | fired_up"
}`;

    const aiRes: any = await __srvCtx.aiCtx.run({ ai: true, calls: 0, cap: 2 }, async () =>
      __srvCtx.llmJSON(sys, user, { task: "match-interviews", temp: 0.88, max: 8500 })
    );
    if (aiRes && typeof aiRes === "object") {
      const applyQaPureAi = (target: any, rawList: any, legacyStr: any, maxQ: number, onlyIfMissing: boolean): boolean => {
        if (!target) return false;
        if (onlyIfMissing && target._isAi) return true;
        const qa = normalizeQaList(rawList, 1, maxQ);
        if (qa.length) {
          target.qa = qa;
          target.quote = qa[0].answer;
          target._isAi = true;
          return true;
        }
        const s = stripOuterQuotes(String(legacyStr || "")).slice(0, 420).trim();
        if (s.length >= 12) {
          target.quote = s;
          target.qa = [{ question: "Как вы оцените этот эпизод и игру?", answer: s }];
          target._isAi = true;
          return true;
        }
        return false;
      };

      const onlyMiss = !!miss;
      applyQaPureAi(baseObj.preMatch.home, aiRes.preMatchHome, typeof aiRes.preMatchHome === "string" ? aiRes.preMatchHome : "", 4, onlyMiss);
      applyQaPureAi(baseObj.preMatch.away, aiRes.preMatchAway, typeof aiRes.preMatchAway === "string" ? aiRes.preMatchAway : "", 4, onlyMiss);
      applyQaPureAi(baseObj.halftime.home, aiRes.halftimePlayerHome, aiRes.halftimeHome, 4, onlyMiss);
      applyQaPureAi(baseObj.halftime.away, aiRes.halftimePlayerAway, aiRes.halftimeAway, 4, onlyMiss);
      ensureDistinctHalftimeSides(baseObj.halftime);
      applyQaPureAi(baseObj.postMatch.home, aiRes.postMatchHome, typeof aiRes.postMatchHome === "string" ? aiRes.postMatchHome : "", 4, onlyMiss);
      applyQaPureAi(baseObj.postMatch.away, aiRes.postMatchAway, typeof aiRes.postMatchAway === "string" ? aiRes.postMatchAway : "", 4, onlyMiss);

      if (baseObj.motm && (!onlyMiss || !baseObj.motm._isAi)) {
        const mh = stripOuterQuotes(String(aiRes.motmHeadline || "")).slice(0, 160).trim();
        if (mh.length >= 8) baseObj.motm.headline = mh;
        const mQa = normalizeQaList(aiRes.motmQa, 1, 4);
        if (mQa.length) {
          baseObj.motm.qa = mQa;
          baseObj.motm.quote = mQa[0].answer;
          baseObj.motm._isAi = true;
        } else {
          const mq = stripOuterQuotes(String(aiRes.motmQuote || "")).slice(0, 600).trim();
          if (mq.length >= 12) {
            baseObj.motm.quote = mq;
            baseObj.motm._isAi = true;
          }
        }
        baseObj.motm.tacticsComment = "";
        if (aiRes.motmMood) baseObj.motm.mood = String(aiRes.motmMood).slice(0, 32);
      }
      baseObj.source = "ai";
    }
  } catch (e: any) {
    console.warn("generateMatchInterviewsWithAI fallback:", e?.message || e);
  }
  ensureDistinctHalftimeSides(baseObj.halftime);
  return baseObj;
}

function assembleMatchInterviewsFromParts(params: {
  fixture: any;
  events: any[];
  ctx: any;
  part1?: any;
  part2?: any;
  ratingsData?: any;
  finalScore?: [number, number];
}) {
  const f = params.fixture;
  const events = params.events || [];
  const ctx = params.ctx || {};
  const homeName = __srvCtx.sideDisplayName(f, "home");
  const awayName = __srvCtx.sideDisplayName(f, "away");
  const coachHome = ctx?.coaches?.home?.coach || __srvCtx.getCoachForTeam(f?.home);
  const coachAway = ctx?.coaches?.away?.coach || __srvCtx.getCoachForTeam(f?.away);
  const [hg, ag] = params.finalScore || [Number(f?.hg ?? f?.final?.[0] ?? 0), Number(f?.ag ?? f?.final?.[1] ?? 0)];
  const prelimStats = __srvCtx.computeStats(events, ctx, { final: true });
  const preliminaryRatingsRes = (params.ratingsData && Array.isArray(params.ratingsData.ratings) && params.ratingsData.ratings.length > 0)
    ? __srvCtx.mergeMatchRatingsResult(__srvCtx.computeMatchRatings({ events, ctx, stats: prelimStats }, { ...f, hg, ag }, homeName, awayName), params.ratingsData)
    : null;
  const prelimMotm = getMatchMotm({
    events,
    ctx,
    stats: prelimStats,
    ...(preliminaryRatingsRes ? {
      ratings: preliminaryRatingsRes.ratings,
      aiMotmId: preliminaryRatingsRes.aiMotmId,
      aiMotmInterview: preliminaryRatingsRes.aiMotmInterview
    } : {})
  }, { ...f, hg, ag }, homeName, awayName, coachHome, coachAway);

  const fallback = buildFallbackMatchInterviews({
    fixture: f,
    events,
    ctx,
    homeName,
    awayName,
    coachHome,
    coachAway,
    motm: prelimMotm,
    finalScore: [hg, ag]
  });

  const p1 = params.part1 && typeof params.part1 === "object" ? params.part1 : null;
  const p2 = params.part2 && typeof params.part2 === "object" ? params.part2 : null;
  const rd = params.ratingsData && typeof params.ratingsData === "object" ? params.ratingsData : null;

  const applyQaBlock = (target: any, rawItem: any, maxQ: number): boolean => {
    if (!target || rawItem == null) return false;
    const rawList = Array.isArray(rawItem) ? rawItem : (Array.isArray(rawItem?.qa) ? rawItem.qa : null);
    const qa = rawList ? normalizeQaList(rawList, 1, maxQ) : [];
    if (qa.length) {
      target.qa = qa;
      target.quote = qa[0].answer;
      target._isAi = true;
      return true;
    }
    const legacyStr = typeof rawItem === "string" ? rawItem : (rawItem?.quote || rawItem?.answer || "");
    const s = stripOuterQuotes(String(legacyStr || "")).slice(0, 420).trim();
    if (s.length >= 12) {
      target.quote = s;
      target.qa = [{ question: "Короткий комментарий по ситуации", answer: s }];
      target._isAi = true;
      return true;
    }
    return false;
  };

  let hasPreHomeAi = false;
  let hasPreAwayAi = false;
  let hasHtHomeAi = false;
  let hasHtAwayAi = false;
  let hasPostHomeAi = false;
  let hasPostAwayAi = false;
  let hasMotmAi = false;

  if (p1) {
    hasPreHomeAi = applyQaBlock(fallback.preMatch.home, p1.preMatchHome ?? p1.preMatch?.home, 4);
    hasPreAwayAi = applyQaBlock(fallback.preMatch.away, p1.preMatchAway ?? p1.preMatch?.away, 4);

    const idx = ctx?.names ? __srvCtx.indexNames(ctx) : [];
    for (const side of ["home", "away"] as const) {
      const rawHt = side === "home"
        ? (p1.halftimePlayerHome ?? p1.halftimeHome ?? p1.halftime?.home)
        : (p1.halftimePlayerAway ?? p1.halftimeAway ?? p1.halftime?.away);
      if (!rawHt) continue;
      const candName = typeof rawHt === "object" && !Array.isArray(rawHt)
        ? String(rawHt.playerName || rawHt.name || rawHt.player || "").trim()
        : "";
      if (candName && idx.length) {
        const pid = __srvCtx.resolve(idx, candName, side);
        if (pid) {
          const pObj = __srvCtx.player(pid);
          fallback.halftime[side].playerId = pid;
          fallback.halftime[side].playerName = ctx?.names?.[pid] || pObj?.name || candName;
          fallback.halftime[side].pos = ctx?.pos?.[pid] || pObj?.pos || fallback.halftime[side].pos;
        }
      }
      const okHt = applyQaBlock(fallback.halftime[side], rawHt, 4);
      if (side === "home") hasHtHomeAi = okHt;
      else hasHtAwayAi = okHt;
    }
  }

  if (p2) {
    hasPostHomeAi = applyQaBlock(fallback.postMatch.home, p2.postMatchHome ?? p2.postMatch?.home, 4);
    hasPostAwayAi = applyQaBlock(fallback.postMatch.away, p2.postMatchAway ?? p2.postMatch?.away, 4);
  }

  const miRaw = rd?.motmInterview || rd?.motm_interview || p2?.motmInterview || p2?.motm_interview || p2?.motm || null;
  if (fallback.motm && miRaw && typeof miRaw === "object") {
    const mh = stripOuterQuotes(String(miRaw.headline || "")).slice(0, 160).trim();
    if (mh.length >= 8) fallback.motm.headline = mh;
    const mQa = normalizeQaList(miRaw.qa, 1, 4);
    if (mQa.length) {
      fallback.motm.qa = mQa;
      fallback.motm.quote = mQa[0].answer;
      fallback.motm._isAi = true;
      hasMotmAi = true;
    } else {
      const mq = stripOuterQuotes(String(miRaw.quote || "")).slice(0, 600).trim();
      if (mq.length >= 12) {
        fallback.motm.quote = mq;
        fallback.motm._isAi = true;
        hasMotmAi = true;
      }
    }
    fallback.motm.tacticsComment = "";
    if (miRaw.mood) fallback.motm.mood = String(miRaw.mood).slice(0, 32);
  }

  const hasPart1Ai = hasPreHomeAi || hasPreAwayAi || hasHtHomeAi || hasHtAwayAi;
  const hasPart2Ai = hasPostHomeAi || hasPostAwayAi || hasMotmAi;
  const allAiComplete = hasPreHomeAi && hasPreAwayAi && hasHtHomeAi && hasHtAwayAi && hasPostHomeAi && hasPostAwayAi && (!fallback.motm || hasMotmAi);

  if (hasPart1Ai || hasPart2Ai) {
    fallback.source = "ai";
  }
  ensureDistinctHalftimeSides(fallback.halftime);

  return {
    interviews: fallback,
    hasPart1Ai,
    hasPart2Ai,
    hasAnyAi: hasPart1Ai || hasPart2Ai,
    allAiComplete,
    missingSections: {
      preHome: !hasPreHomeAi,
      preAway: !hasPreAwayAi,
      htHome: !hasHtHomeAi,
      htAway: !hasHtAwayAi,
      postHome: !hasPostHomeAi,
      postAway: !hasPostAwayAi,
      motm: Boolean(fallback.motm && !hasMotmAi),
    },
    preliminaryRatingsRes
  };
}

var RU_AWARD_MONTHS = [
  "Январь", "Февраль", "Март", "Апрель", "Май", "Июнь",
  "Июль", "Август", "Сентябрь", "Октябрь", "Ноябрь", "Декабрь"
];

function formatAwardMonthLabelRu(ym) {
  const [y, m] = String(ym || "").split("-");
  const idx = parseInt(m, 10) - 1;
  return idx >= 0 && idx < 12 ? `${RU_AWARD_MONTHS[idx]} ${y}` : String(ym || "");
}

function awardPosBucket(pos) {
  const p = String(pos || "").toUpperCase();
  if (p === "ВР" || p === "GK") return "gk";
  if (["ЦЗ", "ЛЗ", "ПЗ", "ЛФЗ", "ПФЗ", "ЗАЩ", "DEF", "CB", "LB", "RB"].includes(p)) return "def";
  if (["ЛВ", "ПВ", "ЦФ", "СТ", "НАП", "FWD", "ST", "LW", "RW"].includes(p)) return "fwd";
  return "mid";
}

function awardNormPos(pos) {
  const p = String(pos || "").trim().toUpperCase();
  if (p === "GK") return "ВР";
  if (p === "CB" || p === "DEF" || p === "ЗАЩ") return "ЦЗ";
  if (p === "LB" || p === "ЛФЗ") return "ЛЗ";
  if (p === "RB" || p === "ПФЗ") return "ПЗ";
  if (p === "DM") return "ОП";
  if (p === "CM" || p === "MID") return "ЦП";
  if (p === "AM") return "АП";
  if (p === "LM") return "ЛП";
  if (p === "RM") return "ПП";
  if (p === "LW") return "ЛВ";
  if (p === "RW") return "ПВ";
  if (p === "ST" || p === "СТ" || p === "НАП" || p === "FWD") return "ЦФ";
  return p || "ЦП";
}

function awardLineSlotPenalty(c, slotPos) {
  const prim = awardNormPos(c?.pos || "ЦП");
  const alts = Array.isArray(c?.altPositions) ? c.altPositions.map(awardNormPos) : [];
  if (prim === slotPos) return 0;
  if (alts.includes(slotPos)) return 0.08;
  const bP = awardPosBucket(prim);
  const bS = awardPosBucket(slotPos);
  if (bP !== bS) return 2.5;
  if (bS === "def") {
    if ((prim === "ЦЗ" && (slotPos === "ЛЗ" || slotPos === "ПЗ")) || ((prim === "ЛЗ" || prim === "ПЗ") && slotPos === "ЦЗ")) {
      return 0.48;
    }
    if ((prim === "ЛЗ" && slotPos === "ПЗ") || (prim === "ПЗ" && slotPos === "ЛЗ")) {
      return 0.58;
    }
    return 0.35;
  }
  if (bS === "fwd") {
    if ((prim === "ЛВ" && slotPos === "ПВ") || (prim === "ПВ" && slotPos === "ЛВ")) return 0.28;
    return 0.32;
  }
  if ((prim === "ЛП" && slotPos === "ПП") || (prim === "ПП" && slotPos === "ЛП")) return 0.25;
  if (["ОП", "ЦП", "АП"].includes(prim) && ["ОП", "ЦП", "АП"].includes(slotPos)) return 0.12;
  return 0.22;
}

function awardLineSlots(d, m, f) {
  const defSlots = d === 1 ? ["ЦЗ"]
    : d === 2 ? ["ЦЗ", "ЦЗ"]
    : d === 3 ? ["ЦЗ", "ЦЗ", "ЦЗ"]
    : d === 4 ? ["ЛЗ", "ЦЗ", "ЦЗ", "ПЗ"]
    : d === 5 ? ["ЛЗ", "ЦЗ", "ЦЗ", "ЦЗ", "ПЗ"]
    : ["ЛЗ", ...Array(Math.max(0, d - 2)).fill("ЦЗ"), "ПЗ"];
  const midSlots = m === 1 ? ["ЦП"]
    : m === 2 ? ["ЦП", "ЦП"]
    : m === 3 ? ["ОП", "ЦП", "АП"]
    : m === 4 ? ["ЛП", "ЦП", "ЦП", "ПП"]
    : m === 5 ? ["ЛП", "ОП", "ЦП", "АП", "ПП"]
    : ["ЛП", "ОП", "ЦП", "ЦП", "АП", "ПП", ...Array(Math.max(0, m - 6)).fill("ЦП")];
  const fwdSlots = f === 1 ? ["ЦФ"]
    : f === 2 ? ["ЦФ", "ЦФ"]
    : f === 3 ? ["ЛВ", "ЦФ", "ПВ"]
    : f === 4 ? ["ЛВ", "ЦФ", "ЦФ", "ПВ"]
    : ["ЛВ", ...Array(Math.max(0, f - 2)).fill("ЦФ"), "ПВ"];
  return { defSlots, midSlots, fwdSlots };
}

function awardMatchLine(pool, slots, candScore) {
  if (!slots.length || pool.length < slots.length) return null;
  const sub = pool.slice(0, Math.min(pool.length, Math.max(slots.length + 12, 20)));
  const m = slots.length;
  const assign = new Array(m).fill(-1);
  const usedIdx = new Set<number>();
  const adj = (ci, si) => candScore(sub[ci]) - awardLineSlotPenalty(sub[ci], slots[si]);
  const slotOrder = Array.from({ length: m }, (_, si) => si).sort((a, b) => {
    const isCenter = (s) => (s === "ЦЗ" || s === "ЦП" || s === "ЦФ") ? 1 : 0;
    return isCenter(slots[a]) - isCenter(slots[b]) || a - b;
  });
  for (const si of slotOrder) {
    let bestCi = -1;
    let bestVal = -Infinity;
    for (let ci = 0; ci < sub.length; ci++) {
      if (usedIdx.has(ci)) continue;
      const v = adj(ci, si);
      if (v > bestVal) {
        bestVal = v;
        bestCi = ci;
      }
    }
    if (bestCi < 0) return null;
    assign[si] = bestCi;
    usedIdx.add(bestCi);
  }
  let improved = true;
  for (let iter = 0; iter < 40 && improved; iter++) {
    improved = false;
    for (let si = 0; si < m; si++) {
      for (let sj = si + 1; sj < m; sj++) {
        const cur = adj(assign[si], si) + adj(assign[sj], sj);
        const sw = adj(assign[sj], si) + adj(assign[si], sj);
        if (sw > cur + 1e-6) {
          const tmp = assign[si];
          assign[si] = assign[sj];
          assign[sj] = tmp;
          improved = true;
        }
      }
    }
    for (let si = 0; si < m; si++) {
      const curScore = adj(assign[si], si);
      for (let ci = 0; ci < sub.length; ci++) {
        if (usedIdx.has(ci)) continue;
        const candScoreVal = adj(ci, si);
        if (candScoreVal > curScore + 1e-6) {
          usedIdx.delete(assign[si]);
          usedIdx.add(ci);
          assign[si] = ci;
          improved = true;
        }
      }
    }
  }
  return assign.map((ci, si) => ({ ...sub[ci], slotPos: slots[si] }));
}

function getRoundAwardsCacheKey(season: string, comp: string, round: string | number): string {
  return `${String(season || __srvCtx.S())}::${String(comp || "rpl")}::${String(round || "")}`;
}

function computeRoundFxSignature(roundFx: any[]): string {
  return (roundFx || [])
    .map((f: any) => `${f.id}:${f.hg ?? ""}:${f.ag ?? ""}:${f.status || ""}:${f.pen ? `${f.pen.hg ?? ""}-${f.pen.ag ?? ""}` : ""}`)
    .sort()
    .join("|");
}

function collectRoundAwardsData(round: any, comp: any, fixtures: any[], matchesMap: any, teamsMap: any) {
  const roundFx = (fixtures || []).filter((f: any) =>
    f.comp === comp && f.status === "done" && !f.tech && (__srvCtx.roundLabel(f) === round || String(f.round) === String(round))
  );
  if (!roundFx.length) {
    return { roundFx, season: __srvCtx.S(), roundSignature: "", byPid: new Map(), coachScores: new Map(), matchBriefs: [] as any[], all: [] as any[] };
  }
  const season = String(roundFx[0]?.season || __srvCtx.S());
  const roundSignature = computeRoundFxSignature(roundFx);
  const dates = roundFx.map((f: any) => String(f.date || "")).filter(Boolean).sort();
  const minDate = dates[0] || "";
  let preTable: any[] = [];
  let curTable: any[] = [];
  try {
    preTable = minDate ? __srvCtx.table(comp, minDate) : [];
    curTable = __srvCtx.table(comp);
  } catch {
    preTable = [];
    curTable = [];
  }
  const preByTid = new Map<string, any>(preTable.map((r: any) => [String(r.id), r]));
  const curByTid = new Map<string, any>(curTable.map((r: any) => [String(r.id), r]));
  const totalTeamsInTable = Math.max(curTable.length, preTable.length, 1);

  const teamStrengthValue = (tid: string): number => {
    const r = __srvCtx.rosterOf(tid) || [];
    return r.reduce((sum: number, pl: any) => sum + Number(pl?.marketValue || 0), 0);
  };
  const findDerby = (tidA: string, tidB: string) => {
    const derbies = Array.isArray(__srvCtx.db?.derbies) ? __srvCtx.db.derbies : [];
    return derbies.find((d: any) =>
      d && ((d.a === tidA && d.b === tidB) || (d.a === tidB && d.b === tidA))
    ) || null;
  };

  const byPid = new Map<string, any>();
  const coachScores = new Map<string, any>();
  const matchBriefs: any[] = [];

  for (const f of roundFx) {
    const m = matchesMap?.[f.id];
    const hTeam = teamsMap?.[f.home] || __srvCtx.team(f.home) || {};
    const aTeam = teamsMap?.[f.away] || __srvCtx.team(f.away) || {};
    const hName = hTeam.name || __srvCtx.tn(f.home) || f.home;
    const aName = aTeam.name || __srvCtx.tn(f.away) || f.away;
    const hg = Number(f.hg ?? f.st?.teams?.home?.g ?? 0);
    const ag = Number(f.ag ?? f.st?.teams?.away?.g ?? 0);
    const derby = findDerby(f.home, f.away);
    const hPre = preByTid.get(String(f.home));
    const aPre = preByTid.get(String(f.away));
    const hCur = curByTid.get(String(f.home));
    const aCur = curByTid.get(String(f.away));
    const hPrePos = hPre?.p > 0 ? hPre.pos : (hCur?.pos || null);
    const aPrePos = aPre?.p > 0 ? aPre.pos : (aCur?.pos || null);

    const ratings = (Array.isArray(m?.ratings) && m.ratings.length)
      ? m.ratings
      : __srvCtx.computeMatchRatings(m || { stats: f.st }, f, hName, aName);
    const pStats = f.st?.players || m?.stats?.players || {};
    for (const r of ratings) {
      const pid = r.playerId || r.id;
      if (!pid) continue;
      const ps = pStats[pid] || {};
      const dbP = __srvCtx.player(pid);
      const pos = dbP?.pos || r.pos || ps.pos || "ЦП";
      const isGk = pos === "ВР";
      const g = Number(r.goals ?? ps.g ?? 0);
      const a = Number(r.assists ?? ps.a ?? 0);
      const sv = isGk ? Number(r.saves ?? ps.sv ?? 0) : 0;
      const tk = Number(r.tackles ?? ps.tk ?? 0);
      const cs = isGk ? Number(r.cs ?? ps.cs ?? 0) : 0;
      const xg = +Number(r.xg ?? ps.xg ?? 0).toFixed(2);
      const sh = Number(r.shots ?? ps.sh ?? 0);
      const yc = Number(r.yc ?? ps.yc ?? 0);
      const rc = Number(r.rc ?? ps.rc ?? 0);
      const tid = r.teamId || ps.t || f.home;
      const isHome = String(tid) === String(f.home);
      const oppTid = isHome ? f.away : f.home;
      const oppTitle = isHome ? aName : hName;
      const tObj = teamsMap?.[tid] || __srvCtx.team(tid) || {};
      const statParts: string[] = [];
      if (g > 0) statParts.push(`${g}Г`);
      if (a > 0) statParts.push(`${a}П`);
      if (isGk && sv > 0) statParts.push(`${sv} сейв.`);
      if (isGk && cs > 0) statParts.push("сух.");
      if (!statParts.length && tk > 0) statParts.push(`${tk} отб.`);
      const item = {
        pid,
        playerId: pid,
        n: r.name || ps.n || dbP?.name || "Игрок",
        name: r.name || ps.n || dbP?.name || "Игрок",
        pos,
        altPositions: __srvCtx.normalizeAltPositions(dbP?.altPositions, pos),
        team: tObj.name || r.team || __srvCtx.tn(tid),
        teamId: tid,
        teamLogo: tObj.logo || __srvCtx.teamLogo(tid),
        rating: +Number(r.rating || 6.5).toFixed(1),
        g, a, sv, tk, cs, xg, sh, yc, rc,
        min: Number(r.min ?? ps.min ?? 90),
        stat: statParts.join(" · "),
        matchId: f.id,
        matchScore: `${hName} ${hg}:${ag} ${aName}`,
        side: isHome ? "home" : "away",
        teamGoals: isHome ? hg : ag,
        oppGoals: isHome ? ag : hg,
        oppId: oppTid,
        oppName: oppTitle,
        oppRank: isHome ? aPrePos : hPrePos,
        teamRank: isHome ? hPrePos : aPrePos,
        isDerby: Boolean(derby)
      };
      const prev = byPid.get(pid);
      if (!prev || item.rating > prev.rating) byPid.set(pid, item);
    }

    const stH = f.st?.teams?.home || m?.stats?.teams?.home || {};
    const stA = f.st?.teams?.away || m?.stats?.teams?.away || {};
    const possArr = f.st?.poss || m?.stats?.poss;
    const possH = Array.isArray(possArr) ? possArr[0] : (stH.poss ?? 50);
    const possA = Array.isArray(possArr) ? possArr[1] : (100 - possH);
    const events = Array.isArray(m?.events) ? m.events : (Array.isArray(f.events) ? f.events : []);
    const keyEvs: string[] = [];
    for (const ev of events) {
      if (["goal", "own_goal", "pen_goal", "pen_miss", "red", "var"].includes(ev?.type) || ev?.disallowedGoal) {
        const sTag = ev.team === "home" ? hName : ev.team === "away" ? aName : "";
        const txt = String(ev.text || "").replace(/\s+/g, " ").trim().slice(0, 110);
        keyEvs.push(`${ev.min}' ${ev.type}${sTag ? ` (${sTag})` : ""}: ${txt}`);
      }
    }
    const hValM = +(teamStrengthValue(f.home) / 1e6).toFixed(1);
    const aValM = +(teamStrengthValue(f.away) / 1e6).toFixed(1);
    const hCoach = __srvCtx.getCoachForTeam(f.home);
    const aCoach = __srvCtx.getCoachForTeam(f.away);
    matchBriefs.push({
      fixtureId: f.id,
      homeId: f.home,
      awayId: f.away,
      homeName: hName,
      awayName: aName,
      hg, ag,
      pen: f.pen ? `${f.pen.hg}:${f.pen.ag}` : "",
      derbyName: derby?.name || "",
      homeComp: __srvCtx.compOf(__srvCtx.team(f.home)?.comp || comp)?.name || "",
      awayComp: __srvCtx.compOf(__srvCtx.team(f.away)?.comp || comp)?.name || "",
      homeRankBefore: hPrePos,
      awayRankBefore: aPrePos,
      homeRankNow: hCur?.pos || null,
      awayRankNow: aCur?.pos || null,
      homePtsBefore: hPre?.pts ?? 0,
      awayPtsBefore: aPre?.pts ?? 0,
      homeForm: hPre?.form || hCur?.form || "",
      awayForm: aPre?.form || aCur?.form || "",
      homeValM: hValM,
      awayValM: aValM,
      homeCoach: hCoach?.name || "Главный тренер",
      awayCoach: aCoach?.name || "Главный тренер",
      statsText: `влад ${possH}%-${possA}%, уд ${stH.sh ?? 0}(${stH.sot ?? 0})-${stA.sh ?? 0}(${stA.sot ?? 0}), xG ${Number(stH.xg || 0).toFixed(2)}-${Number(stA.xg || 0).toFixed(2)}, КК ${stH.rc ?? 0}-${stA.rc ?? 0}`,
      keyEvents: keyEvs.slice(0, 14)
    });

    for (const side of ["home", "away"]) {
      const tid = f[side];
      const oppId = side === "home" ? f.away : f.home;
      const gf = side === "home" ? hg : ag;
      const ga = side === "home" ? ag : hg;
      const tObj = teamsMap?.[tid] || __srvCtx.team(tid) || {};
      const oppName = teamsMap?.[oppId]?.name || __srvCtx.tn(oppId);
      const myRank = side === "home" ? hPrePos : aPrePos;
      const oppRank = side === "home" ? aPrePos : hPrePos;
      const myVal = side === "home" ? hValM : aValM;
      const oppVal = side === "home" ? aValM : hValM;

      // Контекстная оценка даже для запасного расчёта: учитывает сенсационность и силу соперника,
      // а не разгром аутсайдера 4:0.
      const gd = gf - ga;
      const cappedGd = gd > 0 ? (Math.min(2, gd) * 0.35 + Math.max(0, gd - 2) * 0.08) : gd * 0.35;
      let upsetBonus = 0;
      if (gf > ga && myRank && oppRank) {
        const rankDiff = myRank - oppRank; // > 0 если более низкая команда обыграла более высокую
        if (rankDiff >= 3) upsetBonus += Math.min(2.6, (rankDiff / totalTeamsInTable) * 2.8);
        else if (oppRank <= 3 && myRank <= 4) upsetBonus += 1.1; // топ-матч лидеров
        else if (rankDiff <= -6) upsetBonus -= 0.7; // предсказуемая победа фаворита над аутсайдером
      } else if (gf > ga && oppVal > myVal * 1.45) {
        upsetBonus += 1.2;
      }
      const derbyBonus = derby && gf > ga ? 0.65 : (derby && gf === ga ? 0.2 : 0);
      let pts = gf > ga ? 3 : gf === ga ? 1 : 0;
      pts += cappedGd + upsetBonus + derbyBonus + (side === "away" && gf > ga ? 0.55 : 0) + (ga === 0 && gf >= ga ? 0.35 : 0);

      let reason = gf > ga
        ? `Победа над «${oppName}» (${gf}:${ga})`
        : gf === ga
          ? `Ничья с «${oppName}» (${gf}:${ga})`
          : `Матч против «${oppName}» (${gf}:${ga})`;
      if (gf > ga && myRank && oppRank && myRank - oppRank >= 4) {
        reason = `Сенсационная победа ${myRank}-й команды над ${oppRank}-й «${oppName}» (${gf}:${ga})`;
      } else if (gf > ga && derby) {
        reason = `Победа в дерби («${derby.name || oppName}») со счётом ${gf}:${ga}`;
      } else if (gf > ga && myRank && oppRank && myRank <= 3 && oppRank <= 3) {
        reason = `Ключевая победа в битве лидеров над «${oppName}» (${gf}:${ga})`;
      }

      const cur = coachScores.get(tid);
      if (!cur || pts > cur.pts) {
        coachScores.set(tid, {
          tid,
          teamName: tObj.name || __srvCtx.tn(tid),
          teamLogo: tObj.logo || __srvCtx.teamLogo(tid),
          coach: __srvCtx.getCoachForTeam(tid),
          pts,
          reason
        });
      }
    }
  }

  return {
    roundFx,
    season,
    roundSignature,
    byPid,
    coachScores,
    matchBriefs,
    all: [...byPid.values()]
  };
}

function applyCachedRoundAwards(round: any, comp: any, data: ReturnType<typeof collectRoundAwardsData>, cached: any) {
  if (!cached || cached.selectionSource !== "ai") return null;
  const starters: any[] = [];
  const usedPids = new Set<string>();
  const aiStarters = Array.isArray(cached.starters) ? cached.starters : [];
  for (const s of aiStarters) {
    const pid = String(s?.playerId || s?.pid || "");
    const base = data.byPid.get(pid);
    if (!base || usedPids.has(pid)) continue;
    usedPids.add(pid);
    starters.push({
      ...base,
      slotPos: awardNormPos(s.slotPos || base.pos),
      aiReason: String(s.reason || "").trim(),
      reason: String(s.reason || "").trim()
    });
  }

  if (starters.length < 11 && data.all.length >= 11) {
    const fallbackPicked = __srvCtx.pickBestTeam11(data.all);
    const hasGk = starters.some((p) => awardPosBucket(p.slotPos || p.pos) === "gk");
    for (const fp of fallbackPicked.starters) {
      if (starters.length >= 11) break;
      const fpid = String(fp.pid || fp.playerId || "");
      if (!fpid || usedPids.has(fpid)) continue;
      if (hasGk && awardPosBucket(fp.slotPos || fp.pos) === "gk") continue;
      usedPids.add(fpid);
      starters.push(fp);
    }
  }
  if (!starters.length) return null;

  const bpId = String(cached.bestPlayer?.playerId || cached.bestPlayer?.pid || "");
  const bpBase = data.byPid.get(bpId) || starters[0] || data.all[0] || null;
  const coachTid = String(cached.coachOfRound?.teamId || cached.coachOfRound?.tid || "");
  const coachBase = data.coachScores.get(coachTid) || [...data.coachScores.values()][0] || null;

  return {
    round,
    comp,
    formation: String(cached.formation || "4-3-3"),
    teamReason: String(cached.teamReason || "").trim(),
    selectionSource: "ai",
    aiModel: String(cached.aiModel || ""),
    starters,
    players: starters,
    bestPlayer: bpBase ? {
      ...bpBase,
      reason: String(cached.bestPlayer?.reason || bpBase.aiReason || (bpBase.stat ? `Лучший в туре: ${bpBase.stat} (оценка ${bpBase.rating})` : `Оценка ${bpBase.rating}`))
    } : null,
    coachOfRound: coachBase ? {
      title: "Тренер тура",
      teamId: coachBase.tid,
      teamName: coachBase.teamName,
      teamLogo: coachBase.teamLogo,
      coach: coachBase.coach,
      reason: String(cached.coachOfRound?.reason || coachBase.reason || "")
    } : null
  };
}

function buildTeamOfRound(round, comp, fixtures, matchesMap, teamsMap) {
  const data = collectRoundAwardsData(round, comp, fixtures, matchesMap, teamsMap);
  if (!data.roundFx.length) {
    return { round, comp, formation: "4-3-3", starters: [], players: [], bestPlayer: null, coachOfRound: null, selectionSource: "empty" };
  }
  const cacheKey = getRoundAwardsCacheKey(data.season, comp, round);
  const cached = __srvCtx.db?.settings?.roundAwardsAiCache?.[cacheKey];
  if (cached && cached.signature === data.roundSignature && cached.selectionSource === "ai") {
    const applied = applyCachedRoundAwards(round, comp, data, cached);
    if (applied) return applied;
  }

  const picked = __srvCtx.pickBestTeam11(data.all);
  const starters = picked.starters;
  const best = [...data.all].sort((a, b) => b.rating - a.rating || b.g - a.g || b.a - a.a || b.sv - a.sv)[0] || null;
  const bestCoach = [...data.coachScores.values()].sort((a, b) => b.pts - a.pts)[0] || null;
  return {
    round,
    comp,
    formation: picked.formation,
    teamReason: "",
    selectionSource: __srvCtx.provList().length > 0 ? "fallback" : "no_key",
    starters,
    players: starters,
    bestPlayer: best ? {
      ...best,
      reason: best.stat ? `Яркое выступление в туре: ${best.stat} (оценка ${best.rating})` : `Лучшая индивидуальная оценка тура — ${best.rating}`
    } : null,
    coachOfRound: bestCoach ? {
      title: "Тренер тура",
      teamId: bestCoach.tid,
      teamName: bestCoach.teamName,
      teamLogo: bestCoach.teamLogo,
      coach: bestCoach.coach,
      reason: bestCoach.reason
    } : null
  };
}

var _roundAwardsInFlight = new Map<string, Promise<any>>();

function selectRoundCandidatesForAi(all: any[], maxCount = 115): any[] {
  if (all.length <= maxCount) return all;
  const picked = new Map<string, any>();
  const add = (p: any) => {
    const id = String(p?.pid || p?.playerId || "");
    if (id && !picked.has(id)) picked.set(id, p);
  };
  // 1. Все авторы голов и ассистов, а также вратари с >= 45 мин
  for (const p of all) {
    if ((p.g || 0) > 0 || (p.a || 0) > 0 || (awardPosBucket(p.pos) === "gk" && (p.min || 0) >= 45)) {
      add(p);
    }
  }
  // 2. По лучшим игрокам каждой команды и каждой линии
  const byTeam = new Map<string, any[]>();
  for (const p of all) {
    const k = String(p.teamId || p.team || "");
    if (!byTeam.has(k)) byTeam.set(k, []);
    byTeam.get(k)!.push(p);
  }
  for (const list of byTeam.values()) {
    list.sort((a, b) => (b.rating || 0) - (a.rating || 0) || (b.min || 0) - (a.min || 0));
    for (const p of list.slice(0, 4)) add(p);
  }
  const rest = [...all].sort((a, b) =>
    ((b.g || 0) * 2 + (b.a || 0) * 1.5 + (b.sv || 0) * 0.25 + (b.tk || 0) * 0.2 + (b.rating || 0)) -
    ((a.g || 0) * 2 + (a.a || 0) * 1.5 + (a.sv || 0) * 0.25 + (a.tk || 0) * 0.2 + (a.rating || 0))
  );
  for (const p of rest) {
    if (picked.size >= maxCount) break;
    add(p);
  }
  return [...picked.values()];
}

async function ensureRoundAwardsWithAI(
  round: any,
  comp: any,
  fixtures: any[],
  matchesMap: any,
  teamsMap: any,
  opts: { force?: boolean } = {}
) {
  const data = collectRoundAwardsData(round, comp, fixtures, matchesMap, teamsMap);
  if (!data.roundFx.length) {
    return buildTeamOfRound(round, comp, fixtures, matchesMap, teamsMap);
  }
  const cacheKey = getRoundAwardsCacheKey(data.season, comp, round);
  __srvCtx.db.settings ||= {};
  __srvCtx.db.settings.roundAwardsAiCache ||= {};
  const existing = __srvCtx.db.settings.roundAwardsAiCache[cacheKey];
  if (!opts.force && existing && existing.signature === data.roundSignature && existing.selectionSource === "ai") {
    const applied = applyCachedRoundAwards(round, comp, data, existing);
    if (applied) return applied;
  }

  if (__srvCtx.provList().length === 0) {
    const base = buildTeamOfRound(round, comp, fixtures, matchesMap, teamsMap);
    return {
      ...base,
      selectionSource: "no_key",
      aiNotice: "Для выбора тренера, игрока и сборной тура нейросетью задайте GEMINI_API_KEY в Settings > Secrets."
    };
  }

  const inflightKey = `${cacheKey}::${data.roundSignature}`;
  if (!opts.force && _roundAwardsInFlight.has(inflightKey)) {
    return await _roundAwardsInFlight.get(inflightKey)!;
  }

  const runPromise = (async () => {
    const candidates = selectRoundCandidatesForAi(data.all, 115);
    const matchLines = data.matchBriefs.map((mb: any) => {
      const hRankTxt = mb.homeRankBefore ? `#${mb.homeRankBefore} (${mb.homePtsBefore}о)` : (mb.homeComp || "—");
      const aRankTxt = mb.awayRankBefore ? `#${mb.awayRankBefore} (${mb.awayPtsBefore}о)` : (mb.awayComp || "—");
      const penTxt = mb.pen ? ` [пен. ${mb.pen}]` : "";
      const derbyTxt = mb.derbyName ? ` · ДЕРБИ: ${mb.derbyName}` : "";
      const evTxt = mb.keyEvents.length ? `\n    События: ${mb.keyEvents.join("; ")}` : "";
      return `• [${mb.fixtureId}] ${mb.homeName} [${mb.homeId}] (${hRankTxt}, сост. ${mb.homeValM}M€, тренер: ${mb.homeCoach}) ${mb.hg}:${mb.ag}${penTxt} ${mb.awayName} [${mb.awayId}] (${aRankTxt}, сост. ${mb.awayValM}M€, тренер: ${mb.awayCoach})${derbyTxt}\n    Стат: ${mb.statsText}${evTxt}`;
    });

    const playerLines = candidates.map((p: any) => {
      const rankCtx = p.teamRank && p.oppRank ? ` (#${p.teamRank} vs #${p.oppRank})` : "";
      const altTxt = Array.isArray(p.altPositions) && p.altPositions.length ? ` (альт:${p.altPositions.join(",")})` : "";
      return `${p.pid} | ${p.name} | ${p.team} [${p.teamId}] | ${p.matchScore}${rankCtx} | поз:${p.pos}${altTxt} | мин:${p.min} | Г:${p.g} П:${p.a} xG:${p.xg} уд:${p.sh} отб:${p.tk} сейв:${p.sv} сух:${p.cs} ЖК:${p.yc} КК:${p.rc} | индекс:${p.rating}`;
    });

    const compTitle = __srvCtx.compOf(comp)?.name || comp;
    const sysPrompt = `Ты — главный футбольный эксперт и председатель жюри премии по итогам тура (${compTitle}).
Твоя задача — выбрать ТРЕНЕРА ТУРА, ИГРОКА ТУРА и СБОРНУЮ ТУРА (ровно 11 игроков + схема), оценивая РЕАЛЬНУЮ футбольную ценность и турнирный контекст, а НЕ слепо по разнице мячей или цифре индекса!

ПРИНЦИПЫ ВЫБОРА:
1. ТРЕНЕР ТУРА:
   - Не награждай автоматически тренера фаворита за разгром аутсайдера 3:0 или 4:0 (например, 1-е место обыграло 16-е 4:0 — это ожиданная победа).
   - Гораздо выше ценится: победа команды из нижней/средней части таблицы над лидером или фаворитом (например, аутсайдер обыграл 1-ю команду 2:0, или андердог выстоял в гостях), победа в дерби или битве топ-конкурентов (#1 против #2 со счётом 1:0), выездная победа при грамотном тактическом плане, характер в меньшинстве, переигрывание сильного соперника по xG и моментам.
   - Дай конкретное живое объяснение (1–2 предложения по-русски), почему именно этот тренер победил в номинации (упомяни соперника, счёт и контекст).

2. ИГРОК ТУРА:
   - Смотри на цену действий в конкретном матче: победный гол/ассист в дерби 1:0 или в сенсационной победе над лидером, вратарь с серией сейвов, остановивший фаворита, важнее, чем лишние голы в одностороннем разгроме 5:0.
   - Дай чёткое объяснение (1–2 предложения по-русски), за что именно он признан лучшим игроком тура.

3. СБОРНАЯ ТУРА (РОВНО 11 РАЗНЫХ ИГРОКОВ):
   - Выбери схему строго из списка: "4-3-3", "4-2-3-1", "4-4-2", "3-5-2", "3-4-3", "5-3-2".
   - В составе ОБЯЗАТЕЛЬНО: 1 вратарь ("ВР") и 10 полевых игроков на реальных позициях схемы.
   - Допустимые коды slotPos: "ВР", "ЛЗ", "ЦЗ", "ПЗ", "ОП", "ЦП", "АП", "ЛП", "ПП", "ЛВ", "ЦФ", "ПВ".
     • Для "4-3-3": ВР; ЛЗ, ЦЗ, ЦЗ, ПЗ; ОП, ЦП, АП; ЛВ, ЦФ, ПВ.
     • Для "4-2-3-1": ВР; ЛЗ, ЦЗ, ЦЗ, ПЗ; ОП, ОП, ЛП, АП, ПП; ЦФ.
     • Для "4-4-2": ВР; ЛЗ, ЦЗ, ЦЗ, ПЗ; ЛП, ЦП, ЦП, ПП; ЦФ, ЦФ.
     • Для "3-5-2": ВР; ЦЗ, ЦЗ, ЦЗ; ЛП, ОП, ЦП, АП, ПП; ЦФ, ЦФ.
     • Для "3-4-3": ВР; ЦЗ, ЦЗ, ЦЗ; ЛП, ЦП, ЦП, ПП; ЛВ, ЦФ, ПВ.
     • Для "5-3-2": ВР; ЛЗ, ЦЗ, ЦЗ, ЦЗ, ПЗ; ОП, ЦП, АП; ЦФ, ЦФ.
   - Для каждого из 11 игроков укажи точный playerId из списка и короткое пояснение reason (6–14 слов по-русски).
   - Напиши teamReason (1–2 предложения): общий комментарий жюри, почему именно такой состав и схема собраны в этом туре.

Верни строго один JSON-объект:
{
  "coachOfRound": {
    "teamId": "точный teamId из квадратных скобок матча",
    "reason": "пояснение 1-2 предложения"
  },
  "bestPlayer": {
    "playerId": "точный playerId из начала строки игрока",
    "reason": "пояснение 1-2 предложения"
  },
  "formation": "4-3-3",
  "teamReason": "общий комментарий жюри по сборной тура (1-2 предложения)",
  "starters": [
    { "playerId": "точный_pid", "slotPos": "ВР", "reason": "коротко почему в сборной" }
  ]
}`;

    const userPrompt = `Турнир: ${compTitle} · ${round}
Сыгранные матчи тура (${data.matchBriefs.length}):
${matchLines.join("\n")}

Кандидаты в сборную тура и на звание игрока тура (${playerLines.length} игроков):
${playerLines.join("\n")}`;

    try {
      const raw: any = await __srvCtx.aiCtx.run({ ai: true, calls: 0, cap: 2 }, async () =>
        __srvCtx.llmJSON(sysPrompt, userPrompt, { task: "round-awards-ai", temp: 0.45, max: 5200 })
      );

      // 1. Валидация тренера тура
      const validTeamIds = new Set<string>([...data.coachScores.keys()].map(String));
      let chosenTid = String(raw?.coachOfRound?.teamId || raw?.coachOfRound?.tid || "").trim();
      if (!validTeamIds.has(chosenTid)) {
        const needle = String(raw?.coachOfRound?.teamName || chosenTid || "").toLowerCase();
        const found = [...data.coachScores.values()].find((c: any) =>
          needle && (String(c.teamName || "").toLowerCase() === needle || String(c.coach?.name || "").toLowerCase() === needle)
        );
        chosenTid = found ? String(found.tid) : String([...data.coachScores.values()].sort((a: any, b: any) => b.pts - a.pts)[0]?.tid || "");
      }
      const coachReason = stripOuterQuotes(String(raw?.coachOfRound?.reason || "")).slice(0, 340).trim();

      // 2. Валидация сборной тура (ровно 11 уникальных игроков, 1 ВР + 10 полевых)
      const VALID_SLOTS = new Set(["ВР", "ЛЗ", "ЦЗ", "ПЗ", "ОП", "ЦП", "АП", "ЛП", "ПП", "ЛВ", "ЦФ", "ПВ"]);
      const rawStarters = Array.isArray(raw?.starters) ? raw.starters : [];
      const validatedStarters: Array<{ playerId: string; slotPos: string; reason: string }> = [];
      const usedPids = new Set<string>();
      let hasGk = false;

      const resolvePlayerByIdOrName = (rawId: string, rawName?: string) => {
        if (rawId && data.byPid.has(rawId)) return data.byPid.get(rawId);
        const nm = String(rawName || "").trim().toLowerCase();
        if (!nm) return null;
        return data.all.find((p: any) => String(p.name || "").toLowerCase() === nm) || null;
      };

      for (const item of rawStarters) {
        const pObj = resolvePlayerByIdOrName(String(item?.playerId || item?.pid || "").trim(), item?.name);
        if (!pObj) continue;
        const pid = String(pObj.pid || pObj.playerId);
        if (usedPids.has(pid)) continue;
        let slot = awardNormPos(String(item?.slotPos || pObj.pos || "ЦП"));
        if (!VALID_SLOTS.has(slot)) slot = awardNormPos(pObj.pos || "ЦП");
        const isGkSlot = slot === "ВР" || awardPosBucket(pObj.pos) === "gk";
        if (isGkSlot) {
          if (hasGk) continue;
          slot = "ВР";
          hasGk = true;
        }
        usedPids.add(pid);
        validatedStarters.push({
          playerId: pid,
          slotPos: slot,
          reason: stripOuterQuotes(String(item?.reason || "")).slice(0, 180).trim()
        });
        if (validatedStarters.length >= 11) break;
      }

      // Добор до 11, если модель вернула меньше или пропустила вратаря
      if (!hasGk) {
        const gkCand = data.all
          .filter((p: any) => awardPosBucket(p.pos) === "gk" && !usedPids.has(String(p.pid)))
          .sort((a: any, b: any) => (b.rating || 0) - (a.rating || 0))[0];
        if (gkCand) {
          if (validatedStarters.length >= 11) {
            const removed = validatedStarters.pop();
            if (removed) usedPids.delete(removed.playerId);
          }
          usedPids.add(String(gkCand.pid));
          validatedStarters.unshift({ playerId: String(gkCand.pid), slotPos: "ВР", reason: "" });
          hasGk = true;
        }
      }
      if (validatedStarters.length < 11 && data.all.length >= 11) {
        const fallback11 = __srvCtx.pickBestTeam11(data.all).starters;
        for (const fp of fallback11) {
          if (validatedStarters.length >= 11) break;
          const pid = String(fp.pid || fp.playerId || "");
          if (!pid || usedPids.has(pid)) continue;
          if (hasGk && awardPosBucket(fp.slotPos || fp.pos) === "gk") continue;
          usedPids.add(pid);
          validatedStarters.push({
            playerId: pid,
            slotPos: awardNormPos(fp.slotPos || fp.pos),
            reason: ""
          });
        }
      }

      // Определяем схему по фактическим линиям на поле
      const defCount = validatedStarters.filter((s) => awardPosBucket(s.slotPos) === "def").length;
      const midCount = validatedStarters.filter((s) => awardPosBucket(s.slotPos) === "mid").length;
      const fwdCount = validatedStarters.filter((s) => awardPosBucket(s.slotPos) === "fwd").length;
      const ALLOWED_FORMATIONS = new Set(["4-3-3", "4-2-3-1", "4-4-2", "3-5-2", "3-4-3", "5-3-2"]);
      let formation = String(raw?.formation || "").trim();
      const computedFm = (defCount + midCount + fwdCount === 10) ? `${defCount}-${midCount}-${fwdCount}` : "4-3-3";
      if (!ALLOWED_FORMATIONS.has(formation)) {
        formation = ALLOWED_FORMATIONS.has(computedFm) ? computedFm : "4-3-3";
      } else if (formation === "4-2-3-1" && !(defCount === 4 && midCount === 5 && fwdCount === 1)) {
        formation = computedFm;
      } else if (formation !== "4-2-3-1" && formation !== computedFm && defCount + midCount + fwdCount === 10) {
        formation = computedFm;
      }

      // 3. Валидация игрока тура
      const bpObj = resolvePlayerByIdOrName(String(raw?.bestPlayer?.playerId || raw?.bestPlayer?.pid || "").trim(), raw?.bestPlayer?.name)
        || data.byPid.get(validatedStarters[0]?.playerId || "")
        || data.all[0]
        || null;
      const bpReason = stripOuterQuotes(String(raw?.bestPlayer?.reason || "")).slice(0, 340).trim();
      const teamReason = stripOuterQuotes(String(raw?.teamReason || "")).slice(0, 360).trim();

      const cachePayload = {
        signature: data.roundSignature,
        selectionSource: "ai",
        aiModel: __srvCtx.getGeminiModel(),
        updatedAt: new Date().toISOString(),
        formation,
        teamReason,
        coachOfRound: {
          teamId: chosenTid,
          reason: coachReason
        },
        bestPlayer: bpObj ? {
          playerId: String(bpObj.pid || bpObj.playerId),
          reason: bpReason
        } : null,
        starters: validatedStarters
      };

      __srvCtx.db.settings.roundAwardsAiCache[cacheKey] = cachePayload;
      __srvCtx.invalidateAgg();
      __srvCtx.save();
      return applyCachedRoundAwards(round, comp, data, cachePayload) || buildTeamOfRound(round, comp, fixtures, matchesMap, teamsMap);
    } catch (err: any) {
      const errMsg = String(err?.message || err || "Не удалось получить выбор нейросети");
      console.warn(`[Round Awards AI ${comp} ${round}]:`, errMsg);
      const base = buildTeamOfRound(round, comp, fixtures, matchesMap, teamsMap);
      return {
        ...base,
        selectionSource: "error",
        aiError: errMsg
      };
    } finally {
      _roundAwardsInFlight.delete(inflightKey);
    }
  })();

  if (!opts.force) {
    _roundAwardsInFlight.set(inflightKey, runPromise);
  }
  return await runPromise;
}

function buildTeamOfMonth(month, comp, fixtures, matchesMap, teamsMap, isSeason = false) {
  const monthFx = (fixtures || []).filter((f) =>
    f.comp === comp && f.status === "done" && !f.tech && (isSeason || String(f.date || "").startsWith(month))
  );
  const monthLabel = isSeason ? "Сезон" : formatAwardMonthLabelRu(month);
  if (!monthFx.length) {
    return { month, monthLabel, comp, formation: "4-3-3", starters: [], players: [], bestPlayer: null, coachOfMonth: null };
  }
  const aggMap = new Map();
  const coachMap = new Map();
  for (const f of monthFx) {
    const m = matchesMap?.[f.id];
    const hTeam = teamsMap?.[f.home] || {};
    const aTeam = teamsMap?.[f.away] || {};
    const hName = hTeam.name || __srvCtx.tn(f.home) || f.home;
    const aName = aTeam.name || __srvCtx.tn(f.away) || f.away;
    const ratings = (Array.isArray(m?.ratings) && m.ratings.length)
      ? m.ratings
      : __srvCtx.computeMatchRatings(m || { stats: f.st }, f, hName, aName);
    const pStats = f.st?.players || m?.stats?.players || {};
    for (const r of ratings) {
      const pid = r.playerId || r.id;
      if (!pid) continue;
      const ps = pStats[pid] || {};
      const dbP = __srvCtx.player(pid);
      const pos = dbP?.pos || r.pos || ps.pos || "ЦП";
      const isGk = pos === "ВР";
      const tid = r.teamId || ps.t || f.home;
      const tObj = teamsMap?.[tid] || {};
      const cur = aggMap.get(pid) || {
        pid,
        playerId: pid,
        n: r.name || ps.n || dbP?.name || "Игрок",
        name: r.name || ps.n || dbP?.name || "Игрок",
        pos,
        altPositions: __srvCtx.normalizeAltPositions(dbP?.altPositions, pos),
        team: tObj.name || r.team || __srvCtx.tn(tid),
        teamId: tid,
        teamLogo: tObj.logo || __srvCtx.teamLogo(tid),
        ratingSum: 0,
        count: 0,
        g: 0, a: 0, sv: 0, tk: 0, cs: 0, min: 0
      };
      cur.ratingSum += Number(r.rating || 6.5);
      cur.count += 1;
      cur.g += Number(r.goals ?? ps.g ?? 0);
      cur.a += Number(r.assists ?? ps.a ?? 0);
      if (isGk) {
        cur.sv += Number(r.saves ?? ps.sv ?? 0);
        cur.cs += Number(r.cs ?? ps.cs ?? 0);
      }
      cur.tk += Number(r.tackles ?? ps.tk ?? 0);
      cur.min += Number(r.min ?? ps.min ?? 90);
      cur.team = tObj.name || cur.team;
      cur.teamId = tid;
      cur.teamLogo = tObj.logo || cur.teamLogo;
      aggMap.set(pid, cur);
    }
    const hg = Number(f.hg ?? f.st?.teams?.home?.g ?? 0);
    const ag = Number(f.ag ?? f.st?.teams?.away?.g ?? 0);
    for (const side of ["home", "away"]) {
      const tid = f[side];
      const gf = side === "home" ? hg : ag;
      const ga = side === "home" ? ag : hg;
      const tObj = teamsMap?.[tid] || {};
      const c = coachMap.get(tid) || {
        tid,
        teamName: tObj.name || __srvCtx.tn(tid),
        teamLogo: tObj.logo || __srvCtx.teamLogo(tid),
        coach: __srvCtx.getCoachForTeam(tid),
        w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0
      };
      c.gf += gf;
      c.ga += ga;
      if (gf > ga) { c.w++; c.pts += 3; }
      else if (gf === ga) { c.d++; c.pts += 1; }
      else { c.l++; }
      coachMap.set(tid, c);
    }
  }
  const list = [...aggMap.values()].map((p) => {
    const avgRating = +(p.ratingSum / Math.max(1, p.count)).toFixed(2);
    const statParts = [];
    if (p.g > 0) statParts.push(`${p.g}Г`);
    if (p.a > 0) statParts.push(`${p.a}П`);
    if (p.pos === "ВР" && p.sv > 0) statParts.push(`${p.sv} сейв.`);
    if (p.pos === "ВР" && p.cs > 0) statParts.push(`${p.cs} сух.`);
    if (!statParts.length && p.tk > 0) statParts.push(`${p.tk} отб.`);
    return {
      ...p,
      avgRating,
      rating: avgRating,
      score: avgRating + Math.min(0.25, (p.count - 1) * 0.05) + p.g * 0.04 + p.a * 0.02,
      stat: statParts.join(" · ")
    };
  });
  const picked = __srvCtx.pickBestTeam11(list);
  const starters = picked.starters;
  const best = [...list].sort((a, b) => b.score - a.score || b.avgRating - a.avgRating || b.g - a.g)[0] || null;
  const bestCoach = [...coachMap.values()].sort((a, b) => b.pts - a.pts || (b.gf - b.ga) - (a.gf - a.ga) || b.gf - a.gf)[0] || null;
  return {
    month,
    monthLabel,
    comp,
    formation: picked.formation,
    starters,
    players: starters,
    bestPlayer: best ? {
      ...best,
      reason: `${best.count} игр · ср. оценка ${best.avgRating}${best.stat ? ` (${best.stat})` : ""}`
    } : null,
    coachOfMonth: bestCoach ? {
      title: isSeason ? "Тренер года" : "Тренер месяца",
      teamName: bestCoach.teamName,
      teamLogo: bestCoach.teamLogo,
      coach: bestCoach.coach,
      reason: `${bestCoach.w}В ${bestCoach.d}Н ${bestCoach.l}П · мячи ${bestCoach.gf}:${bestCoach.ga} (${bestCoach.pts} очк.)`
    } : null
  };
}
}
