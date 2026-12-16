// @ts-nocheck
// Event normalization/splitting, deriveState, rescore, period/light simulation, shot map, stats, queue & live match loop
// Extracted from server.ts (73 top-level statements).

import { settlePredictionsForFixture } from "./server_ads_predictions.ts";
import { getAwayLogisticsMatchImpact, isAwayOrTravelFixture, saveFixtureLogisticsAiEvalFromMatch } from "./server_away_logistics.ts";
import { advanceSeasonalTournament } from "./server_camps_tournaments.ts";
import { processMatchFinesAndFairPlay } from "./server_fines_fairplay.ts";
import { settleMatchBonuses } from "./server_match_bonuses.ts";
import { updateMoraleAfterMatch } from "./server_player_morale.ts";
import { saveFixtureStadiumAiEvalFromMatch, settleMatchdayStadium } from "./server_stadium_activities.ts";
import { auditAiMatchRepetition, buildDisciplinaryProfile, buildRefereeControversyPlan, buildVarPauseCommentaryBeat as buildRichVarBeat, diversifyMatchEvents, inflectRuClub, inflectRuPerson, pickCommentatorPassLine, pickFallbackAttackEventText, pickRealisticFoulLine, resolveMatchCommentatorBooth } from "./src/broadcast_engine.ts";
import crypto2 from "crypto";

export function registerMatchEngineModule(__srvCtx: any) {
  Object.defineProperties(__srvCtx, {
    AI_MAX_LATE_MS: { enumerable: true, configurable: true, get: () => AI_MAX_LATE_MS },
    KNOCKOUT_COMPS: { enumerable: true, configurable: true, get: () => KNOCKOUT_COMPS },
    REQUIRED_STAFF_ROLES: { enumerable: true, configurable: true, get: () => REQUIRED_STAFF_ROLES },
    STAFF_ROLE_LIST: { enumerable: true, configurable: true, get: () => STAFF_ROLE_LIST },
    applyLightStats: { enumerable: true, configurable: true, get: () => applyLightStats },
    beginLive: { enumerable: true, configurable: true, get: () => beginLive },
    buildLiveStatsPayload: { enumerable: true, configurable: true, get: () => buildLiveStatsPayload },
    buildMatchShotMap: { enumerable: true, configurable: true, get: () => buildMatchShotMap },
    computeLightMatchProfile: { enumerable: true, configurable: true, get: () => computeLightMatchProfile },
    computeStats: { enumerable: true, configurable: true, get: () => computeStats },
    enqueue: { enumerable: true, configurable: true, get: () => enqueue },
    fakePeriod: { enumerable: true, configurable: true, get: () => fakePeriod },
    finish: { enumerable: true, configurable: true, get: () => finish },
    fullSim: { enumerable: true, configurable: true, get: () => fullSim },
    genLight: { enumerable: true, configurable: true, get: () => genLight },
    indexNames: { enumerable: true, configurable: true, get: () => indexNames },
    isAutoFx: { enumerable: true, configurable: true, get: () => isAutoFx },
    isLightFx: { enumerable: true, configurable: true, get: () => isLightFx },
    isOwnedByOtherInstance: { enumerable: true, configurable: true, get: () => isOwnedByOtherInstance },
    live: { enumerable: true, configurable: true, get: () => live },
    normalizeEvents: { enumerable: true, configurable: true, get: () => normalizeEvents },
    pushLive: { enumerable: true, configurable: true, get: () => pushLive },
    queue: { enumerable: true, configurable: true, get: () => queue, set: (v: any) => { queue = v; } },
    reconcileLightGoals: { enumerable: true, configurable: true, get: () => reconcileLightGoals },
    rescore: { enumerable: true, configurable: true, get: () => rescore },
    resolve: { enumerable: true, configurable: true, get: () => resolve },
    resumeLive: { enumerable: true, configurable: true, get: () => resumeLive },
    runMatch: { enumerable: true, configurable: true, get: () => runMatch },
    running: { enumerable: true, configurable: true, get: () => running, set: (v: any) => { running = v; } },
    shootout: { enumerable: true, configurable: true, get: () => shootout },
    startLive: { enumerable: true, configurable: true, get: () => startLive },
    techProblems: { enumerable: true, configurable: true, get: () => techProblems },
    timers: { enumerable: true, configurable: true, get: () => timers },
  });

var PRE_TYPES = new Set("commentator_intro tactical_note stat_display fact crowd incident lineup walkout anthem coin_toss photo warmup kickoff_buildup".split(" "));

var TYPES = new Set(("kickoff possession pass dribble tackle duel foul yellow red shot save miss post goal own_goal penalty offside corner freekick injury sub var ref_error incident cooling_break kit_issue verbal_warning highlight fact halftime fulltime " + [...PRE_TYPES].join(" ")).split(" "));

var NONACT_TYPES = /* @__PURE__ */ new Set([...PRE_TYPES, "var", "incident", "cooling_break", "highlight", "kit_issue", "verbal_warning", "fact"]);

var EVENT_TYPE_ALIASES: Record<string, string> = {
  prematch_lineups: "lineup",
  prematch_lineup: "lineup",
  lineups: "lineup",
  starting_lineups: "lineup",
  prematch_atmosphere: "crowd",
  atmosphere: "crowd",
  fans: "crowd",
  choreo: "crowd",
  pyro: "crowd",
  postmatch_crowd: "crowd",
  prematch_referee_check: "commentator_intro",
  prematch_referee: "commentator_intro",
  referee_check: "commentator_intro",
  referee_intro: "commentator_intro",
  prematch_intro: "commentator_intro",
  broadcast_intro: "commentator_intro",
  commentary_intro: "commentator_intro",
  intro: "commentator_intro",
  studio: "commentator_intro",
  prematch_weather: "commentator_intro",
  prematch_analysis: "tactical_note",
  prematch_tactics: "tactical_note",
  tactics: "tactical_note",
  tactical: "tactical_note",
  analysis: "tactical_note",
  postmatch_note: "tactical_note",
  prematch_stats: "stat_display",
  stats: "stat_display",
  h2h: "stat_display",
  standings: "stat_display",
  prematch_warmup: "warmup",
  warm_up: "warmup",
  prematch_walkout: "walkout",
  tunnel: "walkout",
  players_out: "walkout",
  prematch_anthem: "anthem",
  national_anthem: "anthem",
  prematch_coin_toss: "coin_toss",
  toss: "coin_toss",
  prematch_photo: "photo",
  team_photo: "photo",
  prematch_buildup: "kickoff_buildup",
  throw_in: "pass",
  throwin: "pass",
  throw: "pass",
  goal_kick: "pass",
  goalkick: "pass",
  restart: "pass",
  cross: "pass",
  key_pass: "pass",
  through_ball: "pass",
  long_ball: "pass",
  backpass: "pass",
  build_up: "possession",
  buildup: "possession",
  attack: "possession",
  counter: "possession",
  counterattack: "possession",
  transition: "possession",
  aerial: "duel",
  aerial_duel: "duel",
  header_duel: "duel",
  challenge: "duel",
  battle: "duel",
  "50_50": "duel",
  sprint: "duel",
  pressing: "duel",
  interception: "tackle",
  clearance: "tackle",
  block: "tackle",
  blocked_shot: "tackle",
  recovery: "tackle",
  recover: "tackle",
  dispossess: "tackle",
  skill: "dribble",
  nutmeg: "dribble",
  take_on: "dribble",
  free_kick: "freekick",
  fk: "freekick",
  direct_freekick: "freekick",
  indirect_freekick: "freekick",
  kick_off: "kickoff",
  start: "kickoff",
  second_half_start: "kickoff",
  half_time: "halftime",
  ht: "halftime",
  break: "halftime",
  halftime_whistle: "halftime",
  full_time: "fulltime",
  ft: "fulltime",
  final_whistle: "fulltime",
  fulltime_whistle: "fulltime",
  match_end: "fulltime",
  end: "fulltime",
  yellow_card: "yellow",
  yc: "yellow",
  booking: "yellow",
  caution: "yellow",
  red_card: "red",
  rc: "red",
  second_yellow: "red",
  sent_off: "red",
  ejection: "red",
  substitution: "sub",
  change: "sub",
  woodwork: "post",
  crossbar: "post",
  bar: "post",
  chance: "highlight",
  big_chance: "highlight",
  danger: "highlight",
  moment: "highlight",
  header: "shot",
  volley: "shot",
  attempt: "shot",
  penalty_kick: "penalty",
  pen: "penalty",
  penalty_miss: "miss",
  missed_penalty: "miss",
  wide: "miss",
  over: "miss",
  penalty_saved: "save",
  saved: "save",
  gk_save: "save",
  var_check: "var",
  var_review: "var",
  video_review: "var",
  disallowed_goal: "var",
  goal_disallowed: "var",
  cancelled_goal: "var",
  goal_cancelled: "var",
  canceled_goal: "var",
  goal_canceled: "var",
  no_goal: "var",
  var_disallowed: "var",
  var_no_goal: "var",
  var_offside: "offside",
  offside_goal: "offside",
  goal_offside: "offside",
  penalty_goal: "goal",
  header_goal: "goal",
  freekick_goal: "goal",
  direct_goal: "goal",
  scored: "goal",
  og: "own_goal",
  owngoal: "own_goal",
  own_goal_scored: "own_goal",
  referee_error: "ref_error",
  ref_mistake: "ref_error",
  water_break: "cooling_break",
  hydration_break: "cooling_break",
  warning: "verbal_warning",
  trivia: "fact",
  fun_fact: "fact",
  stat_fact: "fact",
  fact_note: "fact",
  interesting_fact: "fact",
  story_fact: "fact"
};

function normalizeEventType(rawType: any) {
  let t = String(rawType || "").toLowerCase().trim().replace(/[\s-]+/g, "_");
  if (EVENT_TYPE_ALIASES[t]) return EVENT_TYPE_ALIASES[t];
  if (TYPES.has(t)) return t;
  if (t.startsWith("prematch") || t.startsWith("pre_")) return "commentator_intro";
  if (t.startsWith("postmatch") || t.startsWith("post_")) return "tactical_note";
  return t;
}

function parseEventMinSec(e: any) {
  const rawSec = e.sec !== void 0 && e.sec !== null && e.sec !== "" ? e.sec : e.second !== void 0 && e.second !== null && e.second !== "" ? e.second : e.seconds;
  let sec = __srvCtx.clamp(Math.round(+rawSec) || 0, 0, 59);
  const rawVal = e.min !== void 0 && e.min !== null && e.min !== "" ? e.min : e.minute !== void 0 && e.minute !== null && e.minute !== "" ? e.minute : e.time;
  if (typeof rawVal === "number" && Number.isFinite(rawVal)) {
    return { min: Math.round(rawVal), sec };
  }
  const s = String(rawVal ?? "").trim();
  if (!s) return { min: Number.NaN, sec };
  const clock = s.match(/^(-?\d{1,3}):(\d{2})$/);
  if (clock) {
    return { min: Number(clock[1]), sec: __srvCtx.clamp(Number(clock[2]), 0, 59) };
  }
  const added = s.match(/^(\d{1,3})\s*\+\s*(\d{1,2})'?$/);
  if (added) {
    return { min: Number(added[1]) + Number(added[2]), sec };
  }
  const simple = s.replace(/['’′\s]/g, "").match(/^(-?\d{1,3})$/);
  if (simple) {
    return { min: Number(simple[1]), sec };
  }
  return { min: Number.NaN, sec };
}

var SUB_MAX_PLAYERS = 5;

var SUB_MAX_WINDOWS = 3;

function subWindows(times) {
  let w = 0, last = -1e9;
  for (const t of [...times].sort((a, b) => a - b)) {
    if (t - last > 90) w++;
    last = t;
  }
  return w;
}

function indexNames(ctx) {
  return Object.entries(ctx.names).map(([pid, n]) => ({ pid, side: ctx.pidSide[pid], full: __srvCtx.norm(n), last: __srvCtx.norm(n).split(" ").pop() }));
}

function resolve(idx, name, side) {
  const n = __srvCtx.norm(name);
  if (!n) return null;
  const pick = (c) => {
    if (c.length > 1 && side) c = c.filter((x) => x.side === side);
    return c.length === 1 ? c[0].pid : null;
  };
  let r = pick(idx.filter((x) => x.full === n));
  if (r) return r;
  r = pick(idx.filter((x) => x.full.includes(n) || n.includes(x.full)));
  if (r) return r;
  const last = n.split(" ").pop();
  return pick(idx.filter((x) => x.last === last));
}

function deriveState(events, ctx, note?: any) {
  const st = { score: [0, 0], scorers: [] as string[], yellows: { home: [], away: [] }, reds: [], off: [], subs: { home: 0, away: 0 }, subT: { home: [], away: [] }, slots: { home: 0, away: 0 }, ins: [], legOnPitch: { home: 0, away: 0 }, fhStats: "", refSummary: "", note: note || "", last: events.slice(-8).map((e) => `${e.min}' ${e.text}`) };
  const onPitchIds: Record<"home" | "away", Set<string>> = {
    home: new Set<string>(ctx?.lineup?.home?.starters || []),
    away: new Set<string>(ctx?.lineup?.away?.starters || [])
  };
  let shH = 0, shA = 0, svH = 0, svA = 0, corH = 0, corA = 0, flH = 0, flA = 0, postH = 0, postA = 0;
  let penCnt = 0, varCnt = 0, refErrCnt = 0;
  const refHighlights: string[] = [];
  for (const e of events) {
    if (e.type === "shot" || e.type === "penalty") {
      if (e.team === "home") shH++;
      else if (e.team === "away") shA++;
    } else if (e.type === "save") {
      if (e.team === "home") svH++;
      else if (e.team === "away") svA++;
    } else if (e.type === "corner") {
      if (e.team === "home") corH++;
      else if (e.team === "away") corA++;
    } else if (e.type === "foul") {
      if (e.team === "home") flH++;
      else if (e.team === "away") flA++;
    } else if (e.type === "post") {
      if (e.team === "home") postH++;
      else if (e.team === "away") postA++;
    }
    if (e.type === "penalty" || e.type === "pen_goal" || e.type === "pen_miss") {
      penCnt++;
      if (refHighlights.length < 4) refHighlights.push(`${e.min}' пенальти`);
    } else if (e.type === "var") {
      varCnt++;
      if (refHighlights.length < 4) refHighlights.push(`${e.min}' VAR: ${String(e.text || "").trim().slice(0, 70)}`);
    } else if (e.type === "ref_error") {
      refErrCnt++;
      if (refHighlights.length < 4) refHighlights.push(`${e.min}' ошибка судьи: ${String(e.text || "").trim().slice(0, 70)}`);
    }
    if (e.type === "goal" || e.type === "own_goal") {
      st.score[e.team === "home" ? 0 : 1]++;
      const tName = ctx.sides?.[e.team]?.name || (e.team === "home" ? "Хозяева" : "Гости");
      const pName = (e.pids?.[0] && ctx.names?.[e.pids[0]]) || e.players?.[0] || "";
      st.scorers.push(`${e.min}' ${pName ? pName + " " : ""}(${e.type === "own_goal" ? "автогол -> " : ""}${tName})`);
    }
    const nm = (i) => ctx.names[e.pids?.[i]];
    if (e.type === "yellow") {
      if (nm(0)) st.yellows[e.team]?.push(nm(0));
      else if (e.person) st.yellows[e.team]?.push(e.person);
    }
    if (e.type === "red") {
      if (nm(0)) {
        st.reds.push(nm(0));
        st.off.push(nm(0));
        const sd = ctx?.pidSide?.[e.pids?.[0]] || e.team;
        if ((sd === "home" || sd === "away") && e.pids?.[0]) onPitchIds[sd].delete(e.pids[0]);
      } else if (e.person) {
        st.reds.push(e.person);
        st.off.push(e.person);
      }
    }
    if (e.type === "sub") {
      st.subs[e.team]++;
      st.subT[e.team]?.push(e.min * 60 + (e.sec || 0));
      if (nm(1)) st.off.push(nm(1));
      if (nm(0)) st.ins.push(nm(0));
      const sd = (e.team === "home" || e.team === "away") ? e.team : (ctx?.pidSide?.[e.pids?.[0]] || ctx?.pidSide?.[e.pids?.[1]]);
      if (sd === "home" || sd === "away") {
        let inP = e.pids?.[0], outP = e.pids?.[1];
        if (inP && outP && onPitchIds[sd].has(inP) && !onPitchIds[sd].has(outP)) {
          [inP, outP] = [outP, inP];
        }
        if (outP) onPitchIds[sd].delete(outP);
        if (inP) onPitchIds[sd].add(inP);
      }
    }
    if (e.type === "injury" && nm(0) && (e.out_days === void 0 || e.out_days > 0)) {
      st.off.push(nm(0));
      const sd = ctx?.pidSide?.[e.pids?.[0]] || e.team;
      if ((sd === "home" || sd === "away") && e.pids?.[0]) onPitchIds[sd].delete(e.pids[0]);
    }
  }
  st.slots = { home: subWindows(st.subT.home), away: subWindows(st.subT.away) };
  st.legOnPitch = {
    home: [...onPitchIds.home].filter((pid) => __srvCtx.isCtxPidLegionnaire(ctx, pid)).length,
    away: [...onPitchIds.away].filter((pid) => __srvCtx.isCtxPidLegionnaire(ctx, pid)).length
  };
  if (shH || shA || svH || svA || corH || corA || flH || flA) {
    st.fhStats = `удары ${shH}:${shA}, сейвы вратарей ${svH}:${svA}, угловые ${corH}:${corA}, фолы ${flH}:${flA}${postH || postA ? `, каркас ворот ${postH}:${postA}` : ""}`;
  }
  const ycTotal = (st.yellows.home?.length || 0) + (st.yellows.away?.length || 0);
  const rcTotal = st.reds?.length || 0;
  st.refSummary = `фолы ${flH + flA}, ЖК ${ycTotal}, КК ${rcTotal}, пенальти ${penCnt}, проверок VAR ${varCnt}, судейских ошибок ${refErrCnt}${refHighlights.length ? ` (${refHighlights.join("; ")})` : ""}`;
  const actorFreq = new Map<string, number>();
  for (const e of events) {
    if (!e || e.min < 0 || !["shot", "pass", "dribble"].includes(e.type)) continue;
    const nm0 = (e.pids?.[0] && ctx?.names?.[e.pids[0]]) || e.players?.[0] || "";
    if (nm0) actorFreq.set(nm0, (actorFreq.get(nm0) || 0) + 1);
  }
  const topActors = [...actorFreq.entries()].filter(([, c]) => c >= 2).sort((x, y) => y[1] - x[1]).slice(0, 4).map(([n, c]) => `${n} (${c})`);
  if (topActors.length > 0) {
    (st as any).aiVarietyHint = `уже часто задействовались: ${topActors.join(", ")} — во 2-й части переключи акценты на других игроков, фланги, свежие замены и новые способы атак без повторения одних и тех же связок`;
  }
  return st;
}

function isDisallowedGoalText(txt: string) {
  const s = String(txt || "");
  const cancelRe = /(?:гол[а-яё]*\s+(?:не\s+засчитан|отмен[её]н|отменя[ею]т[а-яё]*)|(?:не\s+засчитыва[а-яё]+|отменя[а-яё]+)\s+(?:гол|взятие\s+ворот)|взятие\s+ворот\s+(?:отменено|не\s+засчитано)|(?:гол|мяч)\s+(?:отмен[её]н|не\s+засчитан)|нет\s+гола|сч[её]т\s+оста[её]тся\s+прежним|сч[её]т\s+не\s+изменился|(?:отмен[её]н|не\s+засчитан)\s+из-за\s+(?:офсайда|фола|руки|игры\s+рукой))/i;
  const confirmRe = /(?:(?:гол|взятие\s+ворот)\s+(?:подтвержд|засчитан|в\s+силе)|подтвержда[а-яё]+\s+гол|оста[её]т[а-яё]*\s+гол\s+в\s+силе)/i;
  return cancelRe.test(s) && !confirmRe.test(s);
}

function isVarConcludedText(txt: string) {
  const s = String(txt || "");
  if (!s) return false;
  return /(?:решени[ея]\s+принят|вердикт|окончательн[а-яё]*\s+решени|отмен[её]н|отменя[ею]т|не\s+засчитан|не\s+засчитыва|подтвержд|засчитан|в\s+силе|назначен\s+пенальти|пенальти\s+назначен|пенальти\s+не\s+будет|нет\s+пенальти|указ[аы]вает\s+на\s+точку|став[ия]т\s+на\s+точку|игра\s+продолж|спорный\s+мяч|красная\s+отмен|красную\s+карточку\s+отмен|оста[её]т[а-яё]*\s+первоначальн|гол\s+засчитан|нет\s+гола)/i.test(s);
}

function isComplexVarText(txt: string) {
  const s = String(txt || "");
  return /(?:монит|экран|бровк|лини[ияюей]|миллиметр|погранич|сложн|спорн|красн|удален|пенальти|рукой|игр[аеу]\s+рукой|долг|затягива|офсайд|напряжен)/i.test(s);
}

var SHOT_OUTCOME_TYPES = new Set(["goal", "own_goal", "save", "miss", "post", "tackle", "var", "offside", "highlight"]);

function computeLiveEventDelayMs(e: any, nx: any, settings: any) {
  if (!nx) return 1500;
  const secPerMin = Math.max(0.5, Number(settings?.secPerMin) || 7);
  const dm = Math.max(0, (nx.min * 60 + (nx.sec || 0) - (e.min * 60 + (e.sec || 0))) / 60);
  let d = __srvCtx.clamp(dm * secPerMin * 1e3, Math.min(900, secPerMin * 1e3), 2e4);
  const eIsOngoingVar = !!(e.varPause || (e.type === "var" && !isVarConcludedText(e.text || "")));
  if (eIsOngoingVar) {
    const scale = __srvCtx.clamp(secPerMin / 7, 0.25, 2.2);
    const complex = isComplexVarText(`${e.text || ""} ${nx.text || ""}`) || dm >= 2.1;
    const nxIsMidVar = !!(nx.varPause || (nx.type === "var" && !isVarConcludedText(nx.text || "")) || (["commentator_intro", "crowd", "tactical_note", "verbal_warning", "fact"].includes(nx.type) && dm < 1.3));
    if (nxIsMidVar && dm < 1.35) {
      const midFloor = Math.round(4800 * scale);
      const midMax = Math.round(9200 * scale);
      d = __srvCtx.clamp(Math.max(midFloor, dm * secPerMin * 1e3 * 1.1), midFloor, midMax);
    } else if (dm < 1.35) {
      const finFloor = Math.round((complex ? 8200 : 6200) * scale);
      const finMax = Math.round((complex ? 14000 : 10500) * scale);
      d = __srvCtx.clamp(Math.max(finFloor, dm * secPerMin * 1e3 * 1.35), finFloor, finMax);
    } else {
      const varFloor = Math.round((complex ? 15500 : 9500) * scale);
      const varMax = Math.round((complex ? 36000 : 24000) * scale);
      const varScaled = dm * secPerMin * 1e3 * (complex ? 1.25 : 1.1);
      d = __srvCtx.clamp(Math.max(varFloor, varScaled), varFloor, varMax);
    }
  } else {
    // Keep genuine broadcast suspense between key anticipatory actions and their resolution even at high speed (e.g. secPerMin=0.5)
    const suspenseScale = __srvCtx.clamp(secPerMin / 7, 0.35, 1.8);
    if (e.type === "shot" && SHOT_OUTCOME_TYPES.has(nx.type)) {
      const isBigShot = Number(e.xg || 0) >= 0.25 || /пенальти|точк|один\s+на\s+один|выход|девятк|под\s+перекладин/i.test(e.text || "");
      const target = Math.round((isBigShot ? 3600 : 2700) * suspenseScale);
      d = Math.max(d, __srvCtx.clamp(target, isBigShot ? 2100 : 1650, isBigShot ? 5200 : 4000));
    } else if (e.type === "penalty" && ["shot", "goal", "own_goal", "save", "miss", "post"].includes(nx.type)) {
      const target = Math.round(3200 * suspenseScale);
      d = Math.max(d, __srvCtx.clamp(target, 1900, 4600));
    } else if ((e.type === "highlight" || e.type === "freekick" || e.type === "corner") && ["shot", "highlight", "goal", "own_goal", "save", "miss", "post", "var", "offside", "penalty"].includes(nx.type) && dm <= 1.2) {
      const target = Math.round(2300 * suspenseScale);
      d = Math.max(d, __srvCtx.clamp(target, 1350, 3500));
    } else if (e.type === "foul" && (nx.type === "red" || nx.type === "penalty")) {
      const target = Math.round(2200 * suspenseScale);
      d = Math.max(d, __srvCtx.clamp(target, 1300, 3200));
    } else if (e.type === "foul" && nx.type === "yellow") {
      const target = Math.round(1450 * suspenseScale);
      d = Math.max(d, __srvCtx.clamp(target, 950, 2200));
    }
  }
  if (e.type === "halftime") d = Math.max(d, (Number(settings?.breakSec) || 60) * 1e3);
  return Math.round(d);
}

function buildVarPauseCommentaryBeat(cur: any, nxt: any, ctx: any, beatIdx: number, totalBeats: number, usedTexts?: Set<string>) {
  return buildRichVarBeat(cur, nxt, ctx, beatIdx, totalBeats, usedTexts);
}

function isStaffPersonSuspended(ctx: any, side: "home" | "away" | null, personName: string): boolean {
  if (!side || !personName || ctx?.intraSquad) return false;
  const compId = String(ctx?.compId || "");
  if (compId === __srvCtx.FRIENDLY_COMP || compId === "national" || compId === "national_u21") return false;
  const tid = ctx?.sides?.[side]?.id;
  if (!tid) return false;
  const dd = (__srvCtx.db.staffDiscipline || {})[__srvCtx.discKey(tid, personName)];
  if (!dd) return false;
  const dComp = __srvCtx.normDiscComp(ctx?.compId);
  if (__srvCtx.isTournamentCompId(dComp)) {
    return !!(dComp && (dd.byComp?.[dComp]?.banLeft || 0) > 0);
  }
  return (dd.banLeft || 0) > 0 || !!(dComp && (dd.byComp?.[dComp]?.banLeft || 0) > 0);
}

function resolveCoachOrStaff(ctx: any, rawName: string, teamHint: "home" | "away" | null): { side: "home" | "away"; name: string; role: "head" | "staff" } | null {
  const want = __srvCtx.norm(rawName);
  if (!want || want === __srvCtx.norm("Не назначен")) return null;
  const sidesToCheck: ("home" | "away")[] = teamHint ? [teamHint] : ["home", "away"];
  for (const tm of sidesToCheck) {
    const cx = ctx?.coaches?.[tm];
    if (!cx) continue;
    const headName = String(cx.coach?.name || "").trim();
    const staffNames = (cx.staff || []).map((x: any) => String(x?.name || "").trim()).filter(Boolean);
    const allEntries: Array<{ name: string; role: "head" | "staff" }> = [];
    if (headName && __srvCtx.norm(headName) !== __srvCtx.norm("Не назначен")) allEntries.push({ name: headName, role: "head" });
    for (const sn of staffNames) {
      if (__srvCtx.norm(sn) !== __srvCtx.norm("Не назначен") && (!headName || __srvCtx.norm(sn) !== __srvCtx.norm(headName))) {
        allEntries.push({ name: sn, role: "staff" });
      }
    }
    const exact = allEntries.find((x) => __srvCtx.norm(x.name) === want);
    if (exact) return { side: tm, ...exact };
    if (want.length >= 4) {
      const partial = allEntries.find((x) => __srvCtx.norm(x.name).includes(want) || want.includes(__srvCtx.norm(x.name)));
      if (partial) return { side: tm, ...partial };
      const wantLast = want.split(" ").pop() || "";
      if (wantLast.length >= 4) {
        const byLast = allEntries.filter((x) => (__srvCtx.norm(x.name).split(" ").pop() || "") === wantLast);
        if (byLast.length === 1) return { side: tm, ...byLast[0] };
      }
    }
  }
  return null;
}

function splitAttackTextIntoPhases(rawText: string, gkNamesLower: string[]) {
  const txt = String(rawText || "").trim();
  if (!txt) return null;
  const rawSentences: string[] = [];
  const sentRe = /[^.!?\u2026]+(?:[.!?\u2026]+|$)/g;
  let sm: RegExpExecArray | null;
  while ((sm = sentRe.exec(txt)) !== null) {
    const piece = sm[0].trim();
    if (piece) rawSentences.push(piece);
  }
  if (!rawSentences.length) return null;

  const isDisallowedOrStop = (s: string) =>
    /(?:отмен|не\s+засчит|нет\s+гола|офсайд|вне\s+игры|проверя|вар(?![а-яё])|var(?![a-z])|флажок|свисток)/i.test(s);
  const isGoalOut = (s: string) =>
    !isDisallowedOrStop(s) &&
    /(?:^|[^\wа-яё])(?:г+о+о*л+(?:[!.\s]|$)|мяч\s+(?:в\s+сетк|вонзается|влетает|в\s+ворот|пересекает\s+линию)|взятие\s+ворот|сч[её]т\s+открыт|открывает\s+сч[её]т|сравнивает\s+сч[её]т|удваивает\s+преимущество|делает\s+сч[её]т\s+\d+:\d+|выводит\s+[^.!?\n]{1,35}\s+впер[её]д|\b\d{1,2}\s*:\s*\d{1,2}\b)/i.test(s);
  const isSaveMissPostOut = (s: string) =>
    /(?:сейв|спасени[ея]|спас(?:ает)?\s+(?:ворота|команд)|вытаскива|переводит\s+на\s+угловой|париру|отби[лв]|отража|фиксиру|накрыва|в\s+руки\s+вратар|прямо\s+в\s+руки|щитком|штанга|перекладин|каркас\s+ворот|крестовин|мимо(?:\s+(?:ворот|створ|цели|стойки)|[!.\s]|$)|выше\s+(?:ворот|перекладины|створ)|рядом\s+со\s+штангой|внешнюю\s+сторону\s+сетки|за\s+лицевую|не\s+попадает\s+в\s+створ)/i.test(s);
  const hasGkName = (s: string) => {
    if (!gkNamesLower.length) return false;
    const low = __srvCtx.norm(s);
    return gkNamesLower.some((g) => g.length >= 3 && low.includes(g));
  };
  const hasStrikeVerb = (s: string) =>
    /(?:бь[её]т|пробива|выстрелива|удар|заряжает|стреляет|прикладыва|лупит|крутит|подсекает|замыкает|расстрелива|наносит|вылетает\s+один\s+на\s+один|вколачива|провер[яе]т\s+вратар)/i.test(s);
  const hasBallFlightVerb = (s: string) =>
    /(?:мяч|снаряд)\s+(?:летит|нес[её]тся|устремля|закручива|опускается|ныряет|свистит|стелется|идёт|взмыва)/i.test(s);
  const isKeeperReact = (s: string) =>
    !isGoalOut(s) &&
    !isSaveMissPostOut(s) &&
    (/(?:вратар|голкипер|кипер|в\s+броске|в\s+прыжке|в\s+шпагате|бросается|тянется|не\s+доста[её]т|не\s+дотягива|не\s+успева[ею]т|складывается|взглядом\s+провож|замер\s+на\s+ленточк|на\s+линии\s+ворот|замер\s+на\s+линии|выбрасывает\s+рук|бессилен|отыгран)/i.test(s) ||
      (hasGkName(s) && /(?:брос|прыж|тян|доста|успе|замер|провож|стоит|летит|вытян|на\s+линии|на\s+ленточк|сокращ|выходит\s+из\s+ворот|готовится)/i.test(s)));
  const isFlight = (s: string) =>
    !isGoalOut(s) &&
    !isSaveMissPostOut(s) &&
    !isKeeperReact(s) &&
    (hasBallFlightVerb(s) ||
      (!hasStrikeVerb(s) && /(?:по\s+(?:высокой|крутой|уходящей)\s+дуге|в\s+(?:верхний|нижний|дальний|ближний)\s+угол|в\s+девятк|под\s+(?:перекладин|штангу|крестовин))/i.test(s)));
  const isStrike = (s: string) =>
    !isGoalOut(s) &&
    !isSaveMissPostOut(s) &&
    !isKeeperReact(s) &&
    !hasBallFlightVerb(s) &&
    hasStrikeVerb(s);

  const classify = (s: string): "strike" | "flight" | "keeper" | "outcome" | "other" => {
    if (isGoalOut(s) || isSaveMissPostOut(s)) return "outcome";
    if (isKeeperReact(s)) return "keeper";
    if (isFlight(s)) return "flight";
    if (isStrike(s)) return "strike";
    return "other";
  };

  const ensurePunct = (s: string, cap = false) => {
    let r = s.trim();
    if (!r) return r;
    if (cap) r = r.charAt(0).toUpperCase() + r.slice(1);
    if (!/[.!?\u2026]$/.test(r)) r += "!";
    return r;
  };

  const segments: string[] = [];
  for (const rawS of rawSentences) {
    // Optionally break comma-joined "...бьёт, мяч летит..., Волков в броске..." into sentence clauses
    const commaExpanded: string[] = [];
    const commaFlightRe = /^(.*?(?:бь[её]т|пробива|выстрелива|удар|заряжает|стреляет|прикладыва|лупит|замыкает|наносит)[^,]*?),\s+((?:мяч|снаряд)\s+(?:летит|нес[её]тся|устремля|закручива|опускается|ныряет|свистит|стелется|идёт|взмыва).*)$/i;
    const cm = commaFlightRe.exec(rawS);
    if (cm) {
      commaExpanded.push(ensurePunct(cm[1], false), ensurePunct(cm[2], true));
    } else {
      commaExpanded.push(rawS);
    }

    for (const s of commaExpanded) {
      const dashParts = s.split(/\s+(?:—|–|;)\s+/);
      if (dashParts.length >= 2) {
        let splitDone = false;
        const candidateParts: string[] = [];
        let prevKind = "";
        for (let k = 0; k < dashParts.length; k++) {
          const part = dashParts[k].trim();
          if (!part) continue;
          const kind = classify(part);
          if (k === 0) {
            candidateParts.push(part);
            prevKind = kind;
          } else if (kind !== "other" && prevKind !== "other" && kind !== prevKind) {
            splitDone = true;
            candidateParts[candidateParts.length - 1] = ensurePunct(candidateParts[candidateParts.length - 1], false);
            candidateParts.push(ensurePunct(part, true));
            prevKind = kind;
          } else {
            candidateParts[candidateParts.length - 1] += ` — ${part}`;
          }
        }
        if (splitDone && candidateParts.length > 1) {
          for (const cp of candidateParts) segments.push(cp);
          continue;
        }
      }
      segments.push(s);
    }
  }

  const strike: string[] = [];
  const flight: string[] = [];
  const keeper: string[] = [];
  const outcome: string[] = [];

  let phaseOrder = 0; // 0: start/strike, 1: flight, 2: keeper, 3: outcome
  for (const seg of segments) {
    const kind = classify(seg);
    if (kind === "outcome") {
      phaseOrder = 3;
      outcome.push(seg);
    } else if (kind === "keeper") {
      if (phaseOrder >= 3) {
        outcome.push(seg);
      } else {
        phaseOrder = 2;
        keeper.push(seg);
      }
    } else if (kind === "flight") {
      if (phaseOrder >= 3) {
        outcome.push(seg);
      } else if (phaseOrder >= 2) {
        keeper.push(seg);
      } else {
        phaseOrder = 1;
        flight.push(seg);
      }
    } else if (kind === "strike") {
      if (phaseOrder >= 3) {
        outcome.push(seg);
      } else if (phaseOrder === 0) {
        strike.push(seg);
      } else if (phaseOrder === 1) {
        flight.push(seg);
      } else {
        keeper.push(seg);
      }
    } else {
      if (phaseOrder === 3) outcome.push(seg);
      else if (phaseOrder === 2) keeper.push(seg);
      else if (phaseOrder === 1) flight.push(seg);
      else strike.push(seg);
    }
  }

  return { strike, flight, keeper, outcome };
}

function splitAndSanitizeAttackEvents(out: any[], ctx: any, a: number, b: number, totalMin: number, breakMins: number[]) {
  if (!Array.isArray(out) || !out.length) return out;
  const gkNamesSet = new Set<string>();
  if (ctx?.pos && ctx?.names) {
    for (const [pid, posVal] of Object.entries(ctx.pos)) {
      if (posVal === "ВР") {
        const full = String(ctx.names[pid] || "").trim();
        if (full) {
          gkNamesSet.add(__srvCtx.norm(full));
          for (const part of full.split(/\s+/)) {
            if (part.length >= 3) gkNamesSet.add(__srvCtx.norm(part));
          }
        }
      }
    }
  }
  const gkNamesLower = [...gkNamesSet];
  const minAllowedSec = a > 0 ? a * 60 : -20 * 60;
  const maxAllowedMin = (breakMins.includes(b) || b >= totalMin) ? b + 9 : b + 2;
  const maxAllowedSec = maxAllowedMin * 60 + 55;
  const tOf = (e: any) => (Number(e?.min) || 0) * 60 + (Number(e?.sec) || 0);
  const setT = (e: any, rawT: number) => {
    const t = __srvCtx.clamp(Math.round(rawT), minAllowedSec, maxAllowedSec);
    e.min = Math.floor(t / 60);
    e.sec = ((t % 60) + 60) % 60;
  };
  const RESOLUTION_SET = new Set(["goal", "own_goal", "save", "miss", "post", "tackle", "offside", "var"]);
  const GOAL_RESOLUTION_SET = new Set(["goal", "own_goal", "offside", "var"]);
  const OUTCOME_TYPES = new Set(["goal", "own_goal", "save", "miss", "post"]);
  const isStopWord = (s: string) => /(?:отмен|не\s+засчит|офсайд|вар(?![а-яё])|var(?![a-z])|флажок|проверя)/i.test(s || "");

  let arr = out;
  for (let i = 0; i < arr.length; i++) {
    const cur = arr[i];
    if (!cur || cur.min < 0) continue;

    if (cur.type === "shot") {
      const tCur = tOf(cur);
      let resIdx = -1;
      let hasGoalRes = false;
      let hasHlBetween = false;
      for (let j = i + 1; j < arr.length; j++) {
        const nx = arr[j];
        if (tOf(nx) - tCur > 45 || nx.type === "shot" || nx.type === "kickoff") break;
        if (nx.type === "highlight") hasHlBetween = true;
        if (RESOLUTION_SET.has(nx.type) || nx.disallowedGoal) {
          resIdx = j;
          hasGoalRes = GOAL_RESOLUTION_SET.has(nx.type) || !!nx.disallowedGoal;
          break;
        }
      }
      const phases = splitAttackTextIntoPhases(cur.text, gkNamesLower);
      if (!phases) continue;
      // Preserve phantom-goal detection in normalizeEvents when LLM claimed a goal inside shot without any goal/disallowedGoal event
      const hasOutcome = phases.outcome.length > 0;
      if (hasOutcome && !hasGoalRes && resIdx < 0 && /(?:г+о+о*л+[!]|мяч\s+(?:в\s+сетке|в\s+воротах))/i.test(phases.outcome.join(" "))) {
        continue;
      }
      if (phases.strike.length > 0 && (phases.flight.length > 0 || phases.keeper.length > 0 || (hasOutcome && resIdx >= 0))) {
        cur.text = phases.strike.join(" ");
        const beats: any[] = [];
        if (!hasHlBetween) {
          if (phases.flight.length > 0) {
            beats.push({ min: cur.min, sec: cur.sec, team: cur.team, type: "highlight", players: [], pids: [], text: phases.flight.join(" "), ...(cur.speaker ? { speaker: cur.speaker } : {}) });
          }
          if (phases.keeper.length > 0) {
            beats.push({ min: cur.min, sec: cur.sec, team: cur.team, type: "highlight", players: [], pids: [], text: phases.keeper.join(" "), ...(cur.speaker ? { speaker: cur.speaker } : {}) });
          }
        }
        if (beats.length > 0) {
          const nextEv = arr[i + 1];
          const neededSpan = beats.length + 1;
          if (nextEv && nextEv.min >= 0) {
            const curGap = tOf(nextEv) - tCur;
            if (curGap < neededSpan * 2) {
              const wantShift = neededSpan * 2 - curGap;
              const lastT = tOf(arr[arr.length - 1]);
              const shift = Math.max(0, Math.min(wantShift, maxAllowedSec - lastT));
              if (shift > 0) {
                for (let j = i + 1; j < arr.length; j++) setT(arr[j], tOf(arr[j]) + shift);
              }
            }
            const avail = Math.max(0, tOf(nextEv) - tCur);
            for (let k = 0; k < beats.length; k++) {
              const dt = avail >= beats.length + 1
                ? Math.round(((k + 1) * avail) / (beats.length + 1))
                : Math.min(avail, k + 1);
              setT(beats[k], tCur + dt);
            }
          } else {
            for (let k = 0; k < beats.length; k++) setT(beats[k], tCur + (k + 1) * 2);
          }
          arr.splice(i + 1, 0, ...beats);
          i += beats.length;
        }
      } else if (hasOutcome && resIdx >= 0 && (phases.flight.length > 0 || phases.keeper.length > 0)) {
        cur.text = [...phases.flight, ...phases.keeper].join(" ");
      }
      continue;
    }

    if (cur.type === "highlight" && !cur.disallowedGoal && !isStopWord(cur.text)) {
      const tCur = tOf(cur);
      const hasFollowRes = arr.slice(i + 1).some((nx) => tOf(nx) - tCur <= 35 && (RESOLUTION_SET.has(nx.type) || nx.disallowedGoal));
      if (!hasFollowRes) continue;
      const phases = splitAttackTextIntoPhases(cur.text, gkNamesLower);
      if (!phases) continue;
      const preOnly = [...phases.strike, ...phases.flight];
      if (phases.flight.length > 0 && phases.keeper.length > 0) {
        cur.text = phases.flight.join(" ");
        const keeperEv: any = { min: cur.min, sec: cur.sec, team: cur.team, type: "highlight", players: [], pids: [], text: phases.keeper.join(" "), ...(cur.speaker ? { speaker: cur.speaker } : {}) };
        const nextEv = arr[i + 1];
        if (nextEv && nextEv.min >= 0) {
          const gap = tOf(nextEv) - tCur;
          if (gap < 4) {
            const lastT = tOf(arr[arr.length - 1]);
            const shift = Math.max(0, Math.min(4 - gap, maxAllowedSec - lastT));
            if (shift > 0) {
              for (let j = i + 1; j < arr.length; j++) setT(arr[j], tOf(arr[j]) + shift);
            }
          }
          const avail = Math.max(0, tOf(nextEv) - tCur);
          setT(keeperEv, tCur + (avail >= 2 ? Math.floor(avail / 2) : avail));
        } else {
          setT(keeperEv, tCur + 2);
        }
        arr.splice(i + 1, 0, keeperEv);
        i += 1;
      } else if (phases.outcome.length > 0 && (preOnly.length > 0 || phases.keeper.length > 0)) {
        cur.text = [...preOnly, ...phases.keeper].join(" ");
      }
      continue;
    }

    if (OUTCOME_TYPES.has(cur.type) && !cur.disallowedGoal && !isStopWord(cur.text)) {
      const tCur = tOf(cur);
      let hadVarRecently = false;
      let recentShotIdx = -1;
      for (let j = i - 1; j >= 0; j--) {
        const pv = arr[j];
        if (pv.min < 0 || tCur - tOf(pv) > 45 || pv.type === "kickoff" || pv.type === "halftime") break;
        if (pv.type === "var" || pv.varPause) { hadVarRecently = true; break; }
        if (recentShotIdx < 0 && OUTCOME_TYPES.has(pv.type)) break;
        if ((pv.type === "shot" || pv.type === "penalty") && tCur - tOf(pv) <= 30) {
          recentShotIdx = j;
          break;
        }
      }
      if (hadVarRecently) continue;
      const phases = splitAttackTextIntoPhases(cur.text, gkNamesLower);
      if (!phases || phases.outcome.length === 0) continue;
      const hasPreBeats = phases.strike.length > 0 || phases.flight.length > 0 || phases.keeper.length > 0;
      if (!hasPreBeats) continue;

      let existingHlCount = 0;
      const scanStart = recentShotIdx >= 0 ? recentShotIdx + 1 : Math.max(0, i - 3);
      for (let j = scanStart; j < i; j++) {
        if (arr[j]?.type === "highlight" && tCur - tOf(arr[j]) <= 25) existingHlCount++;
      }

      const preBeats: any[] = [];
      if (recentShotIdx < 0 && phases.strike.length > 0) {
        const attackTeam = cur.type === "save"
          ? (cur.team === "home" ? "away" : cur.team === "away" ? "home" : "none")
          : cur.team;
        let shotPids: any[] = [];
        let shotPlayers: any[] = [];
        if (cur.type === "save") {
          if (cur.pids?.[1]) {
            shotPids = [cur.pids[1]];
            shotPlayers = cur.players?.[1] ? [cur.players[1]] : [];
          }
        } else if (cur.type !== "own_goal") {
          if (cur.pids?.[0]) {
            shotPids = [cur.pids[0]];
            shotPlayers = cur.players?.[0] ? [cur.players[0]] : [];
          }
        }
        preBeats.push({
          min: cur.min,
          sec: cur.sec,
          team: attackTeam,
          type: "shot",
          players: shotPlayers,
          pids: shotPids,
          xg: 0.14,
          text: phases.strike.join(" "),
          ...(cur.speaker ? { speaker: cur.speaker } : {})
        });
      }
      const hlTeam = cur.type === "save"
        ? (cur.team === "home" ? "away" : cur.team === "away" ? "home" : "none")
        : cur.team;
      if (phases.flight.length > 0 && existingHlCount === 0) {
        preBeats.push({ min: cur.min, sec: cur.sec, team: hlTeam, type: "highlight", players: [], pids: [], text: phases.flight.join(" "), ...(cur.speaker ? { speaker: cur.speaker } : {}) });
      }
      if (phases.keeper.length > 0 && existingHlCount < 2) {
        preBeats.push({ min: cur.min, sec: cur.sec, team: hlTeam, type: "highlight", players: [], pids: [], text: phases.keeper.join(" "), ...(cur.speaker ? { speaker: cur.speaker } : {}) });
      }

      cur.text = phases.outcome.join(" ");

      if (preBeats.length > 0) {
        const prevEv = i > 0 ? arr[i - 1] : null;
        const tPrev = prevEv && prevEv.min >= 0 ? tOf(prevEv) : minAllowedSec - 1;
        const desiredGap = preBeats.length * 2;
        if (tCur - desiredGap > tPrev) {
          for (let k = 0; k < preBeats.length; k++) {
            setT(preBeats[k], tCur - (preBeats.length - k) * 2);
          }
        } else {
          const startT = Math.max(minAllowedSec, tPrev + 1);
          const reqCurT = startT + preBeats.length * 2;
          if (reqCurT > tCur) {
            const lastT = tOf(arr[arr.length - 1]);
            const shift = Math.max(0, Math.min(reqCurT - tCur, maxAllowedSec - lastT));
            if (shift > 0) {
              for (let j = i; j < arr.length; j++) setT(arr[j], tOf(arr[j]) + shift);
            }
          }
          const updatedCurT = tOf(cur);
          const span = Math.max(0, updatedCurT - startT);
          for (let k = 0; k < preBeats.length; k++) {
            const dt = span >= preBeats.length
              ? Math.floor((k * span) / preBeats.length)
              : Math.min(span, k);
            setT(preBeats[k], startT + dt);
          }
        }
        arr.splice(i, 0, ...preBeats);
        i += preBeats.length;
      }
    }
  }

  for (let i = 1; i < arr.length; i++) {
    if (arr[i].min < 0 || arr[i - 1].min < 0) continue;
    if (tOf(arr[i]) < tOf(arr[i - 1])) {
      setT(arr[i], tOf(arr[i - 1]));
    }
  }
  return arr;
}

var CRITICAL_EVENT_TYPES = /* @__PURE__ */ new Set(["goal", "own_goal", "red", "penalty", "var"]);

function normalizeEvents(raw, a, b, ctx, prev, minEv = 3, opts?: { strictLegionSub?: boolean; lenient?: boolean }) {
  if (!Array.isArray(raw) || raw.length < minEv) throw new Error("\u0441\u043B\u0438\u0448\u043A\u043E\u043C \u043C\u0430\u043B\u043E \u0441\u043E\u0431\u044B\u0442\u0438\u0439");
  const idx = indexNames(ctx), probs = [], fatalProbs: string[] = [], unknown = /* @__PURE__ */ new Set();
  const st = deriveState(prev, ctx);
  const off = new Set(st.off.map(__srvCtx.norm));
  const subs = { ...st.subs };
  const subT = { home: [...st.subT.home], away: [...st.subT.away] };
  const mf = ctx?.matchFormat || __srvCtx.resolveMatchFormat({});
  const totalMin = mf.totalMinutes || 90;
  const breakMins: number[] = Array.isArray(mf.breakMinutes) ? mf.breakMinutes : [45];
  let out = [], nextPreMin = -14;
  for (const e of raw) {
    if (!e || typeof e !== "object") continue;
    let type = normalizeEventType(e.type);
    let { min, sec } = parseEventMinSec(e);
    if (!Number.isFinite(min)) {
      if (PRE_TYPES.has(type) && a === 1) {
        min = nextPreMin;
        nextPreMin = Math.min(-1, nextPreMin + 1);
      } else if (type === "kickoff") {
        min = a;
      } else if (type === "halftime") {
        min = breakMins.find((bm) => bm >= a - 1 && bm <= b + 5) ?? b;
      } else if (type === "fulltime") {
        min = totalMin;
      } else {
        if (CRITICAL_EVENT_TYPES.has(type)) fatalProbs.push(`у события ${type} отсутствует минута`);
        probs.push("\u043D\u0435\u0442 \u043C\u0438\u043D\u0443\u0442\u044B");
        continue;
      }
    }
    const rawPlayersSource = Array.isArray(e.players) ? e.players : (Array.isArray(e.actors) ? e.actors : (e.player != null ? (Array.isArray(e.player) ? e.player : [e.player]) : []));
    const normalizedPlayerNames: string[] = [];
    for (const rp of rawPlayersSource) {
      if (typeof rp === "string") {
        for (const piece of rp.split(/\s*,\s*/).map((s) => s.trim()).filter(Boolean)) normalizedPlayerNames.push(piece);
      } else if (rp && typeof rp === "object") {
        const objName = String(rp.name || rp.fullName || rp.player || "").trim();
        if (objName) normalizedPlayerNames.push(objName);
      }
    }
    const rawTeamVal = String(e.team ?? "").trim();
    const rawTeamLow = __srvCtx.norm(rawTeamVal);
    const hNorm = __srvCtx.norm(ctx?.sides?.home?.name || "");
    const aNorm = __srvCtx.norm(ctx?.sides?.away?.name || "");
    let canonicalRawTeam: string = rawTeamVal;
    if (rawTeamLow === "home" || rawTeamLow === "h" || (hNorm && (rawTeamLow === hNorm || rawTeamLow.includes(hNorm) || hNorm.includes(rawTeamLow)))) canonicalRawTeam = "home";
    else if (rawTeamLow === "away" || rawTeamLow === "a" || (aNorm && (rawTeamLow === aNorm || rawTeamLow.includes(aNorm) || aNorm.includes(rawTeamLow)))) canonicalRawTeam = "away";
    else if (rawTeamLow === "none" || rawTeamLow === "neutral" || rawTeamLow === "") canonicalRawTeam = "none";
    if (!TYPES.has(type)) {
      type = min < 0 ? "commentator_intro" : normalizedPlayerNames.length ? "duel" : "highlight";
    }
    if (min <= 0 && a === 1 && PRE_TYPES.has(type)) {
      min = min === 0 ? -1 : __srvCtx.clamp(min, -20, -1);
    } else if (min < 0) {
      if (!PRE_TYPES.has(type)) {
        if (a === 1 && !["goal", "own_goal", "yellow", "red", "sub", "penalty", "var"].includes(type)) {
          type = "commentator_intro";
          min = __srvCtx.clamp(min, -20, -1);
        } else {
          if (CRITICAL_EVENT_TYPES.has(type)) fatalProbs.push(`у события ${type} некорректная минута`);
          probs.push("\u043D\u0435\u0442 \u043C\u0438\u043D\u0443\u0442\u044B");
          continue;
        }
      } else if (a !== 1) {
        continue;
      } else {
        min = __srvCtx.clamp(min, -20, -1);
      }
    } else if (min < a - 1 || min > b + 10) {
      if (CRITICAL_EVENT_TYPES.has(type)) fatalProbs.push(`событие ${type} на минуте ${min} вне периода ${a}–${b}`);
      continue;
    }
    const pids = [], names = [];
    const unmatchedPlayers = [];
    for (const n of normalizedPlayerNames) {
      const pid = resolve(idx, n, ["home", "away"].includes(canonicalRawTeam) && !["save", "sub", "foul", "tackle", "own_goal"].includes(type) ? canonicalRawTeam : null);
      if (pid) {
        pids.push(pid);
        names.push(ctx.names[pid]);
      } else if (n) {
        unknown.add(n);
        unmatchedPlayers.push(n);
      }
    }
    let team2 = ["home", "away", "none"].includes(canonicalRawTeam) ? canonicalRawTeam : null;
    if (!team2) team2 = pids[0] ? ctx.pidSide[pids[0]] : "none";
    if (type === "own_goal") {
      if (pids[0] && ctx.pidSide[pids[0]] && team2 === ctx.pidSide[pids[0]]) {
        team2 = ctx.pidSide[pids[0]] === "home" ? "away" : "home";
      }
      if (!["home", "away"].includes(team2)) {
        fatalProbs.push("\u0430\u0432\u0442\u043E\u0433\u043E\u043B \u0431\u0435\u0437 \u043A\u043E\u043C\u0430\u043D\u0434\u044B");
        continue;
      }
    }
    const evText = String(e.text ?? e.commentary ?? e.description ?? e.desc ?? e.message ?? e.msg ?? e.narrative ?? "").trim().slice(0, 500);
    const supportsVar = ctx?.supportsVar !== false;
    let disallowedGoal = false;
    if ((type === "goal" || type === "own_goal") && isDisallowedGoalText(evText)) {
      type = (supportsVar && /вар|var|монитор|видео/i.test(evText)) ? "var" : /офсайд|вне\s+игры/i.test(evText) ? "offside" : "highlight";
      disallowedGoal = true;
    } else if (["var", "offside", "ref_error", "highlight"].includes(type) && isDisallowedGoalText(evText)) {
      disallowedGoal = true;
    }
    if (!supportsVar && type === "var") {
      if (disallowedGoal || /офсайд|вне\s+игры/i.test(evText)) {
        type = "offside";
        disallowedGoal = true;
      } else {
        continue;
      }
    }
    // Resolve coach/staff cards or verbal warnings (either via e.person or fallback if AI put coach/staff in e.players; also resolve player if AI mistakenly put a bench player in e.person)
    let cardPerson = null, cardRole = null;
    if ((type === "yellow" || type === "red" || type === "verbal_warning") && !pids[0]) {
      const tmHint = ["home", "away"].includes(team2) ? (team2 as "home" | "away") : null;
      if (e.person) {
        const asPlayerPid = resolve(idx, e.person, tmHint);
        if (asPlayerPid) {
          pids.push(asPlayerPid);
          names.push(ctx.names[asPlayerPid]);
          if (team2 === "none" && ctx.pidSide[asPlayerPid]) team2 = ctx.pidSide[asPlayerPid];
        }
      }
      if (!pids[0] && (e.person || e.role || unmatchedPlayers.length > 0)) {
        const candidateStr = String(e.person || unmatchedPlayers[0] || "").trim();
        const staffHit = candidateStr ? resolveCoachOrStaff(ctx, candidateStr, tmHint) : null;
        if (staffHit) {
          cardPerson = staffHit.name;
          cardRole = staffHit.role;
          team2 = staffHit.side;
          if (!e.person && unmatchedPlayers[0]) unknown.delete(unmatchedPlayers[0]);
          if (isStaffPersonSuspended(ctx, staffHit.side, staffHit.name)) {
            probs.push(`${staffHit.name} \u0434\u0438\u0441\u043A\u0432\u0430\u043B\u0438\u0444\u0438\u0446\u0438\u0440\u043E\u0432\u0430\u043D \u0438 \u043D\u0435 \u043C\u043E\u0436\u0435\u0442 \u0431\u044B\u0442\u044C \u043D\u0430 \u0441\u043A\u0430\u043C\u0435\u0439\u043A\u0435`);
            continue;
          }
        } else if (e.person || e.role) {
          if (type === "yellow" || type === "red") {
            probs.push(`\u043A\u0430\u0440\u0442\u043E\u0447\u043A\u0430 \u043B\u0438\u0446\u0443 \u0432\u043D\u0435 \u0441\u043F\u0438\u0441\u043A\u0430 \u0442\u0440\u0435\u043D\u0435\u0440\u043E\u0432/\u0448\u0442\u0430\u0431\u0430: ${e.person || e.role}`);
            continue;
          }
        }
      }
    }
    const actor = type === "sub" || type === "save" ? null : pids[0];
    if (actor && off.has(__srvCtx.norm(ctx.names[actor])) && !["yellow", "red", "injury", "foul"].includes(type) && !NONACT_TYPES.has(type)) {
      if (!CRITICAL_EVENT_TYPES.has(type)) continue;
      probs.push(`${ctx.names[actor]} \u0434\u0435\u0439\u0441\u0442\u0432\u0443\u0435\u0442 \u043F\u043E\u0441\u043B\u0435 \u0443\u0445\u043E\u0434\u0430 \u0441 \u043F\u043E\u043B\u044F`);
    }
    const outDays = type === "injury" ? e.out_days !== void 0 ? isNaN(+e.out_days) ? 14 : __srvCtx.clamp(Math.round(+e.out_days), 0, 240) : 14 : void 0;
    if (type === "red" && pids[0]) off.add(__srvCtx.norm(ctx.names[pids[0]]));
    if (type === "red" && cardPerson) off.add(__srvCtx.norm(cardPerson));
    if (type === "injury" && pids[0] && (outDays === void 0 || outDays > 0)) off.add(__srvCtx.norm(ctx.names[pids[0]]));
    if (type === "sub") {
      if (["home", "away"].includes(team2)) {
        const subRules = ctx?.subRules;
        const maxSubs = subRules ? subRules.maxSubs : SUB_MAX_PLAYERS;
        const maxWin = subRules ? subRules.maxWindows : SUB_MAX_WINDOWS;
        const tt = [...subT[team2], min * 60 + sec];
        if ((maxSubs != null && subs[team2] + 1 > maxSubs) || (maxWin != null && subWindows(tt) > maxWin)) continue;
        subs[team2]++;
        subT[team2].push(min * 60 + sec);
      }
      if (pids[1]) off.add(__srvCtx.norm(ctx.names[pids[1]]));
    }
    const ev: any = { min, sec, team: team2, type, players: names, pids, text: evText };
    if (typeof e.speaker === "string" && e.speaker.trim()) {
      ev.speaker = e.speaker.trim().slice(0, 36);
    }
    if (disallowedGoal) ev.disallowedGoal = true;
    if (type === "shot" || type === "penalty") ev.xg = __srvCtx.clamp(+e.xg || (type === "penalty" ? 0.76 : 0.08), 0.01, 0.95);
    if (type === "shot" || type === "penalty" || type === "goal" || type === "save" || type === "miss" || type === "post" || type === "freekick") {
      const sz = String(e.shot_zone ?? e.shotZone ?? "").trim().toLowerCase();
      if (["six_yard", "box_center", "box_left", "box_right", "outside_center", "outside_left", "outside_right", "penalty", "freekick"].includes(sz)) {
        ev.shot_zone = sz;
      }
      const gt = String(e.goal_target ?? e.goalTarget ?? "").trim().toLowerCase();
      if (["top_left", "top_center", "top_right", "mid_left", "mid_center", "mid_right", "low_left", "low_center", "low_right", "post_left", "post_right", "crossbar", "wide_left", "wide_right", "over"].includes(gt)) {
        ev.goal_target = gt;
      }
    }
    if (type === "injury") ev.out_days = outDays;
    if (type === "red") {
      const bm = Math.round(+e.ban_matches);
      ev.ban_matches = Number.isFinite(bm) && bm >= 1 ? __srvCtx.clamp(bm, 1, 20) : 1;
      const bd = Math.round(+e.ban_days);
      if (Number.isFinite(bd) && bd > 0) ev.ban_days = __srvCtx.clamp(bd, 1, 730);
      if (e.ban_all === true || e.ban_all === "true") ev.ban_all = true;
    }
    if (cardPerson) {
      ev.person = cardPerson;
      ev.role = cardRole;
      ev.players = [];
    }
    out.push(ev);
  }
  out = out.map((e, i) => ({ e, i })).sort((x, y) => x.e.min * 60 + x.e.sec - (y.e.min * 60 + y.e.sec) || x.i - y.i).map((x) => x.e);
  // Enforce on-pitch state, forbid subbing in already red-carded/injured players, enforce legionnaire limits, and tag bench cards
  {
    const limBySide: Record<"home" | "away", number | null> = {
      home: ctx?.legionLimitBySide?.home ?? ((ctx?.compId === "rpl" || ctx?.compId === "fnl") && !ctx?.intraSquad ? __srvCtx.getRplLegionLimit(__srvCtx.S()).onPitch : null),
      away: ctx?.legionLimitBySide?.away ?? ((ctx?.compId === "rpl" || ctx?.compId === "fnl") && !ctx?.intraSquad ? __srvCtx.getRplLegionLimit(__srvCtx.S()).onPitch : null)
    };
    const pitchBySide: Record<"home" | "away", Set<string>> = {
      home: new Set<string>(ctx?.lineup?.home?.starters || []),
      away: new Set<string>(ctx?.lineup?.away?.starters || [])
    };
    const benchSetBySide: Record<"home" | "away", Set<string>> = {
      home: new Set<string>(ctx?.lineup?.home?.bench || []),
      away: new Set<string>(ctx?.lineup?.away?.bench || [])
    };
    const subbedInSoFar = new Set<string>();
    const offPitchSoFar = new Set<string>();
    for (const pe of (prev || [])) {
      if (!pe) continue;
      if (pe.type === "red" && pe.pids?.[0]) {
        const sd = ctx?.pidSide?.[pe.pids[0]] || pe.team;
        if (sd === "home" || sd === "away") pitchBySide[sd].delete(pe.pids[0]);
        offPitchSoFar.add(pe.pids[0]);
      } else if (pe.type === "injury" && pe.pids?.[0] && (pe.out_days === void 0 || pe.out_days > 0)) {
        const sd = ctx?.pidSide?.[pe.pids[0]] || pe.team;
        if (sd === "home" || sd === "away") pitchBySide[sd].delete(pe.pids[0]);
        offPitchSoFar.add(pe.pids[0]);
      } else if (pe.type === "sub") {
        const sd = (pe.team === "home" || pe.team === "away") ? pe.team : (ctx?.pidSide?.[pe.pids?.[0]] || ctx?.pidSide?.[pe.pids?.[1]]);
        if (sd === "home" || sd === "away") {
          let inP = pe.pids?.[0], outP = pe.pids?.[1];
          if (inP && outP && pitchBySide[sd].has(inP) && !pitchBySide[sd].has(outP)) {
            [inP, outP] = [outP, inP];
          }
          if (outP) { pitchBySide[sd].delete(outP); offPitchSoFar.add(outP); }
          if (inP) { pitchBySide[sd].add(inP); subbedInSoFar.add(inP); }
        }
      }
    }
    const cancelledSubIndices = new Set<number>();
    const droppedSubbedInPids = new Set<string>();
    const criticalAfterIdx = (fromIdx: number, pid: string) => {
      for (let k = fromIdx + 1; k < out.length; k++) {
        const evk = out[k];
        if (["goal", "own_goal", "red", "yellow", "penalty"].includes(evk.type) && Array.isArray(evk.pids) && evk.pids.includes(pid)) {
          return true;
        }
      }
      return false;
    };
    for (let idx2 = 0; idx2 < out.length; idx2++) {
      const cur = out[idx2];
      if (!cur || cancelledSubIndices.has(idx2) || cur._legionChecked) continue;
      if ((cur.type === "yellow" || cur.type === "red" || cur.type === "verbal_warning") && cur.pids?.[0] && !cur.person) {
        const sd = (cur.team === "home" || cur.team === "away") ? cur.team : ctx?.pidSide?.[cur.pids[0]];
        if ((sd === "home" || sd === "away") && !pitchBySide[sd].has(cur.pids[0]) && benchSetBySide[sd].has(cur.pids[0]) && !subbedInSoFar.has(cur.pids[0])) {
          cur.benchCard = true;
        }
      }
      if (cur.type === "red" && cur.pids?.[0]) {
        const sd = ctx?.pidSide?.[cur.pids[0]] || cur.team;
        if (sd === "home" || sd === "away") pitchBySide[sd].delete(cur.pids[0]);
        offPitchSoFar.add(cur.pids[0]);
        continue;
      }
      if (cur.type === "injury" && cur.pids?.[0] && (cur.out_days === void 0 || cur.out_days > 0)) {
        const sd = ctx?.pidSide?.[cur.pids[0]] || cur.team;
        if (sd === "home" || sd === "away") pitchBySide[sd].delete(cur.pids[0]);
        offPitchSoFar.add(cur.pids[0]);
        continue;
      }
      if (cur.type !== "sub") continue;
      const sd = (cur.team === "home" || cur.team === "away") ? cur.team : (ctx?.pidSide?.[cur.pids?.[0]] || ctx?.pidSide?.[cur.pids?.[1]]);
      if (sd !== "home" && sd !== "away") continue;
      const sideLim = limBySide[sd];
      if (sideLim == null) {
        let inP = cur.pids?.[0], outP = cur.pids?.[1];
        if (inP && outP && pitchBySide[sd].has(inP) && !pitchBySide[sd].has(outP)) {
          [inP, outP] = [outP, inP];
          cur.pids = [inP, outP];
          cur.players = [ctx.names?.[inP], ctx.names?.[outP]].filter(Boolean);
        }
        if (inP && (offPitchSoFar.has(inP) || subbedInSoFar.has(inP))) {
          cancelledSubIndices.add(idx2);
          continue;
        }
        if (outP) { pitchBySide[sd].delete(outP); offPitchSoFar.add(outP); }
        if (inP) { pitchBySide[sd].add(inP); subbedInSoFar.add(inP); }
        continue;
      }
      const groupIdxs: number[] = [idx2];
      for (let k = idx2 + 1; k < out.length; k++) {
        const ek = out[k];
        if (ek.min !== cur.min) break;
        if (ek.type === "red" || (ek.type === "injury" && (ek.out_days === void 0 || ek.out_days > 0))) {
          const sk = (ek.team === "home" || ek.team === "away") ? ek.team : (ctx?.pidSide?.[ek.pids?.[0]]);
          if (sk === sd) break;
        }
        if (ek.type === "sub") {
          const sk = (ek.team === "home" || ek.team === "away") ? ek.team : (ctx?.pidSide?.[ek.pids?.[0]] || ctx?.pidSide?.[ek.pids?.[1]]);
          if (sk === sd) groupIdxs.push(k);
        }
      }
      if (groupIdxs.length > 1 && idx2 !== groupIdxs[0]) continue;
      const groupItems = groupIdxs.map((gi) => {
        const evg = out[gi];
        let inP = evg.pids?.[0], outP = evg.pids?.[1];
        if (inP && outP && pitchBySide[sd].has(inP) && !pitchBySide[sd].has(outP)) {
          [inP, outP] = [outP, inP];
          evg.pids = [inP, outP];
          evg.players = [ctx.names?.[inP], ctx.names?.[outP]].filter(Boolean);
        }
        const delta = (inP && __srvCtx.isCtxPidLegionnaire(ctx, inP) ? 1 : 0) - (outP && __srvCtx.isCtxPidLegionnaire(ctx, outP) ? 1 : 0);
        return { gi, evg, inP, outP, delta };
      }).sort((x, y) => x.delta - y.delta || x.gi - y.gi);

      for (const item of groupItems) {
        if (item.inP && (offPitchSoFar.has(item.inP) || subbedInSoFar.has(item.inP))) {
          cancelledSubIndices.add(item.gi);
          continue;
        }
        const curLeg = [...pitchBySide[sd]].filter((pid) => __srvCtx.isCtxPidLegionnaire(ctx, pid)).length;
        const nextLeg = curLeg + item.delta;
        if (nextLeg > sideLim) {
          const tName = ctx?.sides?.[sd]?.name || (sd === "home" ? "Хозяева" : "Гости");
          const inNm = (item.inP && ctx?.names?.[item.inP]) || item.evg.players?.[0] || "легионер";
          const outNm = (item.outP && ctx?.names?.[item.outP]) || item.evg.players?.[1] || "игрок";
          if (opts?.strictLegionSub || (item.inP && criticalAfterIdx(item.gi, item.inP))) {
            fatalProbs.push(`превышен лимит легионеров на поле у «${tName}» после замены на ${item.evg.min}' (${inNm} вместо ${outNm}): ${nextLeg}/${sideLim}`);
          } else {
            cancelledSubIndices.add(item.gi);
            if (item.inP) droppedSubbedInPids.add(item.inP);
          }
        } else {
          if (item.outP) { pitchBySide[sd].delete(item.outP); offPitchSoFar.add(item.outP); }
          if (item.inP) { pitchBySide[sd].add(item.inP); subbedInSoFar.add(item.inP); }
        }
      }
      for (const gi of groupIdxs) {
        if (gi !== idx2) out[gi]._legionChecked = true;
      }
    }
    for (const e of out) delete e._legionChecked;
    if (cancelledSubIndices.size > 0) {
      out = out.filter((ev, gi) => {
        if (cancelledSubIndices.has(gi)) return false;
        if (droppedSubbedInPids.size > 0 && Array.isArray(ev.pids) && ev.pids.some((pid: string) => droppedSubbedInPids.has(pid))) {
          return false;
        }
        return true;
      });
    }
  }
  // Discipline realism guard: track both players and coach/staff/bench actors, enforce 2nd-yellow -> red, and prevent spurious straight reds
  if (minEv > 0) {
    const alreadyRedNames = new Set((st.reds || []).map((x) => __srvCtx.norm(x)));
    const ycNamesSoFar = new Set([...(st.yellows?.home || []), ...(st.yellows?.away || [])].map((x) => __srvCtx.norm(x)));
    let straightRedsInSlice = 0;
    const extraSecondYellowReds: Array<{ afterIdx: number; ev: any }> = [];
    for (let i = 0; i < out.length; i++) {
      const cur = out[i];
      const actorDisplay = cur.person || cur.players?.[0] || "";
      const actorKey = actorDisplay ? __srvCtx.norm(actorDisplay) : "";
      if (cur.type === "yellow") {
        if (!actorKey) continue;
        if (alreadyRedNames.has(actorKey)) {
          cur.type = "incident";
          continue;
        }
        if (ycNamesSoFar.has(actorKey)) {
          // 2nd yellow: ensure a matching red follows nearby; if AI forgot the red event, synthesize it cleanly
          const tCur = cur.min * 60 + (cur.sec || 0);
          const hasFollowingRed = out.slice(i + 1).some((nx) => {
            if (nx.type !== "red") return false;
            const nxKey = __srvCtx.norm(nx.person || nx.players?.[0] || "");
            return nxKey === actorKey && (nx.min * 60 + (nx.sec || 0) - tCur) <= 120;
          });
          if (!hasFollowingRed) {
            const redEv: any = {
              min: cur.min,
              sec: Math.min(59, (cur.sec || 0) + 3),
              team: cur.team,
              type: "red",
              players: cur.person ? [] : [...(cur.players || [])],
              pids: [...(cur.pids || [])],
              ban_matches: 1,
              text: `Вторая жёлтая карточка — удаление! ${actorDisplay} отправляется в раздевалку.`
            };
            if (cur.person) {
              redEv.person = cur.person;
              redEv.role = cur.role;
            }
            if (cur.benchCard) redEv.benchCard = true;
            extraSecondYellowReds.push({ afterIdx: i, ev: redEv });
            alreadyRedNames.add(actorKey);
          }
        } else {
          ycNamesSoFar.add(actorKey);
        }
        continue;
      }
      if (cur.type !== "red") continue;
      if (actorKey && alreadyRedNames.has(actorKey)) {
        cur.type = "incident";
        continue;
      }
      const isSecondYellow = !!(actorKey && ycNamesSoFar.has(actorKey)) || /втор(?:ая|ую|ой)\s+ж[её]лт/i.test(cur.text || "");
      const isExtremeBrawl = /драк|удар\s+в\s+лиц|плевок|нападен/i.test(cur.text || "");
      const isSeriousStaffMisconduct = !!(cur.person && /оскорбл|мат(?:ом|а)|нецензур|брос[а-яё]*\s+(?:бутылк|манишк|предмет)|выбеж|вышел\s+на\s+поле|выскоч[а-яё]*\s+на\s+поле|оттолкнул|агрессив[а-яё]*\s+.*судь/i.test(cur.text || ""));
      if (!isSecondYellow && !isExtremeBrawl) {
        const allowCoachStraightRed = !!(cur.person && (ctx?.isDerby || ctx?.isFinal || ctx?.isRivalry || isSeriousStaffMisconduct));
        if (straightRedsInSlice >= 1 || (cur.person && !allowCoachStraightRed)) {
          cur.type = "yellow";
          delete cur.ban_matches;
          delete cur.ban_days;
          delete cur.ban_all;
          cur.text = `${String(cur.text || "").replace(/красн[а-яё]*\s+карточк[а-яё]*/gi, "строгое предупреждение (жёлтая карточка)").replace(/удален[а-яё]*|удаля[ею]т\s+с\s+поля/gi, "получает жёлтую карточку")} (арбитр ограничился жёлтой карточкой).`;
          if (actorKey) ycNamesSoFar.add(actorKey);
          continue;
        }
        straightRedsInSlice++;
      }
      if (actorKey) alreadyRedNames.add(actorKey);
    }
    if (extraSecondYellowReds.length > 0) {
      for (let k = extraSecondYellowReds.length - 1; k >= 0; k--) {
        const item = extraSecondYellowReds[k];
        out.splice(item.afterIdx + 1, 0, item.ev);
      }
    }
  }
  // Prevent unrealistic ref_error flooding: allow at most 2 referee mistakes across the whole match (3 in extra time)
  {
    const prevErrCount = (prev || []).filter((pe) => pe?.type === "ref_error").length;
    const maxRefErrorsTotal = ctx?.isExtraTimePhase ? 3 : 2;
    let errLeft = Math.max(0, maxRefErrorsTotal - prevErrCount);
    for (const cur of out) {
      if (cur.type !== "ref_error") continue;
      if (errLeft > 0) {
        if (cur.team !== "home" && cur.team !== "away") {
          cur.team = cur.pids?.[0] && (ctx?.pidSide?.[cur.pids[0]] === "home" || ctx?.pidSide?.[cur.pids[0]] === "away")
            ? ctx.pidSide[cur.pids[0]]
            : "home";
        }
        errLeft--;
      } else {
        cur.type = "highlight";
      }
    }
  }
  // Neutralize any goal/own_goal event that is subsequently cancelled by VAR/offside/ref_error within 4 minutes
  for (let i = 0; i < out.length; i++) {
    const cur = out[i];
    if (cur.type !== "goal" && cur.type !== "own_goal") continue;
    const t0 = cur.min * 60 + (cur.sec || 0);
    for (let j = i + 1; j < out.length; j++) {
      const nxt = out[j];
      const t1 = nxt.min * 60 + (nxt.sec || 0);
      if (t1 - t0 > 240) break;
      if (nxt.type === "goal" || nxt.type === "own_goal" || nxt.type === "kickoff") break;
      if (["var", "offside", "ref_error", "foul", "highlight"].includes(nxt.type) && isDisallowedGoalText(nxt.text)) {
        cur.type = "highlight";
        cur.disallowedGoal = true;
        nxt.disallowedGoal = true;
        if (!/отмен|не\s+засчит|провер/i.test(cur.text)) {
          cur.text = `${cur.text} (${ctx?.supportsVar !== false ? "взятие ворот проверяется арбитрами" : "боковой арбитр поднимает флажок"})`;
        }
        break;
      }
    }
  }
  // Split bundled shot/flight/keeper/outcome commentary into sequential live beats (shot -> highlight(flight) -> highlight(keeper) -> outcome)
  if (minEv > 0 && out.length > 0) {
    out = splitAndSanitizeAttackEvents(out, ctx, a, b, totalMin, breakMins);
  }
  // Check for goal-scored commentary inside non-goal events without an accompanying goal/cancellation
  if (minEv > 0) {
    const goalClaimRe = /(?:^|[^\wа-яё])г+о+о*л+[!]|(?:мяч\s+(?:в\s+сетке|вонзается\s+в\s+сетку|влетает\s+в\s+сетку|в\s+воротах|пересекает\s+линию\s+ворот)|открывает\s+сч[её]т|сравнивает\s+сч[её]т|удваивает\s+преимущество|делает\s+сч[её]т\s+\d+:\d+|выводит\s+[^.!?\n]{1,40}\s+впер[её]д)/i;
    const notScoredRe = /(?:отмен|не\s+засчит|нет\s+гола|офсайд|вне\s+игры|внешн[а-яё]+\s+сторон|мимо|выше\s+ворот|рядом\s+со\s+штангой|штанга|перекладин|сейв|спас|вытаск|парир|отби|накры|блокир|заблокир|на\s+угловой|проверя|вар(?![а-яё])|var(?![a-z])|оста[её]тся\s+прежним|не\s+изменился|чуть\s+было|едва\s+не|мог\s+забить)/i;
    for (let i = 0; i < out.length; i++) {
      const ev = out[i];
      if (ev.min < 0 || ["goal", "own_goal", "halftime", "fulltime", "kickoff", "crowd", "tactical_note", "stat_display", "commentator_intro", "fact"].includes(ev.type)) continue;
      if (goalClaimRe.test(ev.text) && !notScoredRe.test(ev.text)) {
        const t0 = ev.min * 60 + (ev.sec || 0);
        const hasNearbyGoalOrCancel = out.some((other) => {
          const dt = Math.abs((other.min * 60 + (other.sec || 0)) - t0);
          return dt <= 120 && (other.type === "goal" || other.type === "own_goal" || other.disallowedGoal);
        });
        if (!hasNearbyGoalOrCancel) {
          fatalProbs.push(`событие ${ev.min}' (${ev.type}) описывает гол без события type='goal' (если гол не забит или отменён — не пиши о голе)`);
        }
      }
    }
    // Verify halftime/fulltime/goal score mentions match actual goal/own_goal count
    let runH = st.score[0], runA = st.score[1];
    for (const ev of out) {
      if (ev.type === "goal" || ev.type === "own_goal") {
        if (ev.team === "home") runH++;
        else if (ev.team === "away") runA++;
      }
      if (ev.min >= 0 && ["goal", "own_goal", "halftime", "fulltime"].includes(ev.type)) {
        if (ev.type === "fulltime" && /сери[яи]\s+пенальти|по\s+пенальти/i.test(ev.text)) continue;
        const scRe = /(?:сч[её]т[а-яё]*\s+|побед[а-яё]*[^.!?\n]{0,30}|ничь[а-яё]*[^.!?\n]{0,15}|вед[её]т[^.!?\n]{0,25}|уступа[а-яё]*[^.!?\n]{0,25}|при\s+сч[её]те\s+|—\s*|^\s*)(\d{1,2})\s*:\s*(\d{1,2})(?![:\d])/gi;
        const foundScores: Array<{ full: string; x: number; y: number }> = [];
        let sm;
        while ((sm = scRe.exec(ev.text)) !== null) {
          const x = Number(sm[1]), y = Number(sm[2]);
          if (x <= 15 && y <= 15) foundScores.push({ full: sm[0], x, y });
        }
        if (foundScores.length > 0) {
          const hasExactCurrentScore = foundScores.some((s) => (s.x === runH && s.y === runA) || (s.x === runA && s.y === runH));
          if (!hasExactCurrentScore) {
            if (ev.type === "halftime" || ev.type === "fulltime" || opts?.lenient) {
              const lastSc = foundScores[foundScores.length - 1];
              ev.text = ev.text.replace(lastSc.full, lastSc.full.replace(/\d{1,2}\s*:\s*\d{1,2}/, `${runH}:${runA}`));
            } else {
              const badSc = foundScores[0];
              fatalProbs.push(`в событии ${ev.min}' (${ev.type}) указан счёт ${badSc.x}:${badSc.y}, хотя по событиям goal/own_goal счёт ${runH}:${runA}`);
            }
          }
        }
      }
    }
  }
  if (minEv > 0 && !opts?.lenient && out.length > 0) {
    const aiRepProbs = auditAiMatchRepetition(out, prev, ctx);
    for (const rp of aiRepProbs) fatalProbs.push(rp);
  }
  {
    const g = out.filter((x) => x.type === "goal" || x.type === "own_goal");
    const tot = st.score[0] + st.score[1] + g.length;
    const maxGoalsAllowed = 15;
    if (tot > maxGoalsAllowed) fatalProbs.push(`сумма голов за матч (${tot}) превышает допустимый максимум 15 (строго не более 15 голов суммарно)`);
  }
  if (unknown.size > 4) probs.push("\u043D\u0435\u0438\u0437\u0432\u0435\u0441\u0442\u043D\u044B\u0435 \u0438\u0433\u0440\u043E\u043A\u0438 (\u0438\u0441\u043F\u043E\u043B\u044C\u0437\u0443\u0439 \u0442\u043E\u043B\u044C\u043A\u043E \u0438\u0433\u0440\u043E\u043A\u043E\u0432 \u0438\u0437 \u0441\u043E\u0441\u0442\u0430\u0432\u043E\u0432): " + [...unknown].slice(0, 6).join(", "));
  if (fatalProbs.length > 0) throw new Error([...new Set(fatalProbs)].slice(0, 4).join("; "));
  const maxMinorProbs = out.length >= 15 ? 8 : 4;
  if (probs.length > maxMinorProbs) throw new Error([...new Set(probs)].slice(0, 6).join("; "));
  if (!out.length && minEv > 0) throw new Error("\u043D\u0435\u0442 \u0432\u0430\u043B\u0438\u0434\u043D\u044B\u0445 \u0441\u043E\u0431\u044B\u0442\u0438\u0439");
  if (minEv > 0 && out.length > 0) {
    out = diversifyMatchEvents(out, prev, ctx);
  }
  // Enforce realistic match-clock waiting time for ongoing VAR checks (slow & tense, especially complex checks)
  if (ctx?.supportsVar !== false && minEv > 0 && out.length > 1) {
    const maxAllowedMin = (breakMins.includes(b) || b >= totalMin) ? b + 9 : b + 2;
    const maxAllowedSec = maxAllowedMin * 60 + 50;
    for (let i = 0; i < out.length - 1; i++) {
      const cur = out[i];
      const nxt = out[i + 1];
      if (cur.min < 0 || nxt.min < 0 || cur.type !== "var" || isVarConcludedText(cur.text)) continue;
      if (nxt.type === "kickoff") continue;
      const tCur = cur.min * 60 + (cur.sec || 0);
      const tNxt = nxt.min * 60 + (nxt.sec || 0);
      const curGap = tNxt - tCur;
      const complex = isComplexVarText(`${cur.text || ""} ${nxt.text || ""}`);
      const isStagedVar = nxt.type === "var" && !isVarConcludedText(nxt.text);
      const minGap = isStagedVar ? (complex ? 85 : 65) : (complex ? 140 : 95);
      if (curGap < minGap) {
        const lastT = out[out.length - 1].min * 60 + (out[out.length - 1].sec || 0);
        const shift = Math.max(0, Math.min(minGap - curGap, maxAllowedSec - lastT));
        if (shift > 0) {
          for (let j = i + 1; j < out.length; j++) {
            const nj = out[j].min * 60 + (out[j].sec || 0) + shift;
            out[j].min = Math.floor(nj / 60);
            out[j].sec = nj % 60;
          }
        }
      }
    }
    // Fill quiet VAR pauses (>= 65s gaps) with live commentator / replay / stadium beats so broadcasts stay lively
    const withCommentary: any[] = [];
    const usedVarTexts = new Set<string>();
    for (let i = 0; i < out.length; i++) {
      const cur = out[i];
      withCommentary.push(cur);
      const nxt = out[i + 1];
      if (!nxt || cur.min < 0 || nxt.min < 0 || cur.type !== "var" || isVarConcludedText(cur.text) || nxt.type === "kickoff") continue;
      const tCur = cur.min * 60 + (cur.sec || 0);
      const tNxt = nxt.min * 60 + (nxt.sec || 0);
      const gap = tNxt - tCur;
      if (gap >= 65) {
        const beatCount = __srvCtx.clamp(Math.floor(gap / 42), 1, 3);
        const stepSec = gap / (beatCount + 1);
        for (let bIdx = 0; bIdx < beatCount; bIdx++) {
          const tBeat = Math.round(tCur + stepSec * (bIdx + 1));
          if (tBeat <= tCur + 8 || tBeat >= tNxt - 8) continue;
          const beat = buildVarPauseCommentaryBeat(cur, nxt, ctx, bIdx, beatCount, usedVarTexts);
          withCommentary.push({
            ...beat,
            min: Math.floor(tBeat / 60),
            sec: tBeat % 60
          });
        }
      }
    }
    out = withCommentary;
  }
  if (ctx?.isExtraTimePhase && ctx?.extraTimeRule?.goldenGoal) {
    const ggIdx = out.findIndex((e) => e.type === "goal" || e.type === "own_goal");
    if (ggIdx >= 0) {
      const ggEv = out[ggIdx];
      out = out.slice(0, ggIdx + 1);
      out.push({ min: ggEv.min, sec: Math.min(59, (ggEv.sec || 0) + 6), team: "none", type: "fulltime", players: [], pids: [], text: "ЗОЛОТОЙ ГОЛ! Финальный свисток немедленно завершает матч!" });
      return out;
    }
  }
  const lastMin = out.length ? out[out.length - 1].min : totalMin;
  if (breakMins.includes(b) && !out.some((e) => e.type === "halftime") && !out.some((e) => e.type === "fulltime")) {
    const bNum = breakMins.indexOf(b) + 1;
    const htMsg = ctx?.isExtraTimePhase
      ? "Перерыв между таймами дополнительного времени."
      : (mf.periodsCount > 2 ? `Перерыв после ${bNum}-го тайма.` : "\u0421\u0432\u0438\u0441\u0442\u043E\u043A \u2014 \u043F\u0435\u0440\u0435\u0440\u044B\u0432.");
    out.push({ min: Math.max(b, lastMin), sec: 59, team: "none", type: "halftime", players: [], pids: [], text: htMsg });
  }
  if (b >= totalMin && !out.some((e) => e.type === "fulltime")) {
    out.push({ min: Math.max(totalMin, lastMin), sec: 59, team: "none", type: "fulltime", players: [], pids: [], text: ctx?.isExtraTimePhase ? "Свисток об окончании дополнительного времени!" : "\u0424\u0438\u043D\u0430\u043B\u044C\u043D\u044B\u0439 \u0441\u0432\u0438\u0441\u0442\u043E\u043A!" });
  }
  return out;
}

function rescore(events) {
  let h = 0, a = 0;
  for (const e of events) {
    if (e.type === "goal" || e.type === "own_goal") {
      if (e.team === "home") h++;
      else if (e.team === "away") a++;
    }
    e.score = [h, a];
  }
  return [h, a];
}

function fakePeriod(a, b, ctx, prev) {
  const ev = [], R = __srvCtx.rng(ctx.fid + a), pick = (arr) => arr[Math.floor(R() * arr.length)];
  const st = deriveState(prev, ctx);
  const off = new Set(st.off);
  const ycSet = new Set<string>([...(st.yellows?.home || []), ...(st.yellows?.away || [])]);
  const rcSet = new Set<string>(st.reds || []);
  const onPitch = { home: new Set<string>(ctx.lineup.home.starters || []), away: new Set<string>(ctx.lineup.away.starters || []) };
  const subbedIn = new Set<string>();
  for (const e of prev) {
    if (e.type === "red" && e.pids?.[0] && ctx.pidSide[e.pids[0]]) onPitch[ctx.pidSide[e.pids[0]]].delete(e.pids[0]);
    if (e.type === "injury" && e.pids?.[0] && (e.out_days === void 0 || e.out_days > 0) && ctx.pidSide[e.pids[0]]) onPitch[ctx.pidSide[e.pids[0]]].delete(e.pids[0]);
    if (e.type === "sub") {
      if (e.pids?.[1] && ctx.pidSide[e.pids[1]]) onPitch[ctx.pidSide[e.pids[1]]].delete(e.pids[1]);
      if (e.pids?.[0] && ctx.pidSide[e.pids[0]]) { onPitch[ctx.pidSide[e.pids[0]]].add(e.pids[0]); subbedIn.add(e.pids[0]); }
    }
  }
  const score = [...st.score];
  const subsCnt = { ...st.subs };
  const subTimes = { home: [...st.subT.home], away: [...st.subT.away] };
  const booth = ctx?.commentatorBooth || resolveMatchCommentatorBooth({});
  const leadId = booth?.lead?.id || "naguchev";
  const leadShort = booth?.lead?.shortName || "Комментатор";
  const coShort = booth?.duo && booth?.co ? booth.co.shortName : null;
  const discProf = ctx?.disciplinaryProfile || buildDisciplinaryProfile(ctx, !!ctx?.isDerby, !!ctx?.isRivalry, !!ctx?.isFinal);
  const controversyPlan = ctx?.refereeControversy || buildRefereeControversyPlan(ctx);
  const prevRefErrors = (prev || []).filter((pe) => pe?.type === "ref_error").length;
  const maxErrTotal = __srvCtx.clamp(Number(controversyPlan?.targetErrors || 0), 0, 2);
  const mf0 = ctx?.matchFormat || __srvCtx.resolveMatchFormat({});
  const totalMin0 = mf0.totalMinutes || 90;
  const isFinalRegSlice = b >= totalMin0 && !ctx?.isExtraTimePhase;
  const wantErrInSlice = ctx?.isExtraTimePhase
    ? 0
    : isFinalRegSlice
      ? Math.max(0, maxErrTotal - prevRefErrors)
      : (maxErrTotal >= 2 ? 1 : (maxErrTotal === 1 && R() < 0.5 ? 1 : 0));
  const plannedErrMins: number[] = [];
  if (wantErrInSlice > 0 && b - a >= 10) {
    const m1 = __srvCtx.clamp(Math.floor(a + (b - a) * (0.25 + R() * 0.45)), a + 3, b - 4);
    plannedErrMins.push(m1);
    if (wantErrInSlice >= 2 && b - a >= 20) {
      const m2 = __srvCtx.clamp(Math.floor(a + (b - a) * (0.68 + R() * 0.22)), Math.min(b - 3, m1 + 7), b - 2);
      if (m2 > m1 + 2) plannedErrMins.push(m2);
    }
  }
  let nextErrIdx = 0;
  const factPoolRaw: string[] = Array.isArray(ctx?.broadcastFacts) ? [...ctx.broadcastFacts] : [];
  const usedFactTexts = new Set((prev || []).filter((pe) => pe?.type === "fact").map((pe) => String(pe.text || "")));
  const factPool = factPoolRaw.filter((ft) => !usedFactTexts.has(ft));
  let factIdx = 0;
  let prevVarScenes = (prev || []).filter((pe) => pe?.type === "var" || pe?.type === "penalty" || pe?.disallowedGoal).length;
  let halfVarScenes = 0;
  const maxHalfVarScenes = controversyPlan?.controversialAppeals ? 2 : 1;
  const varChanceThreshold = controversyPlan?.controversialAppeals ? 0.511 : 0.504;
  const recentPassIdxRef: { last?: number } = {};
  const usedTemplates = new Map<string, Set<number>>();
  const getUsed = (key: string) => {
    let s = usedTemplates.get(key);
    if (!s) {
      s = new Set<number>();
      usedTemplates.set(key, s);
    }
    return s;
  };
  const recentActors: string[] = [];
  for (const pe of (prev || []).slice(-6)) {
    for (const pid of (pe?.pids || [])) {
      if (pid) recentActors.push(pid);
    }
  }
  while (recentActors.length > 8) recentActors.shift();
  const markActor = (pid: string | null | undefined) => {
    if (!pid) return;
    recentActors.push(pid);
    if (recentActors.length > 10) recentActors.shift();
  };
  const pickWeightedField = (
    pool: string[],
    role: "shot" | "dribble" | "pass" | "tackle" | "foul" | "generic",
    avoidPids: string[] = []
  ): string => {
    if (!pool.length) return "";
    if (pool.length === 1) return pool[0];
    const filtered = pool.filter((pid) => !avoidPids.includes(pid));
    const cands = filtered.length ? filtered : pool;
    const weights = cands.map((pid) => {
      const posCode = ctx.pos?.[pid] || "";
      const grp = __srvCtx.GROUP[posCode] || "mid";
      let w = 1.0;
      if (role === "shot") {
        if (posCode === "ЦФ" || posCode === "НАП") w = 3.5;
        else if (grp === "fwd") w = 3.0;
        else if (posCode === "АП" || posCode === "ЛП" || posCode === "ПП") w = 2.1;
        else if (grp === "mid") w = 1.3;
        else w = 0.35;
      } else if (role === "dribble") {
        if (posCode === "ЛВ" || posCode === "ПВ" || posCode === "ЛП" || posCode === "ПП" || posCode === "АП") w = 2.9;
        else if (grp === "fwd") w = 2.3;
        else if (posCode === "ЛЗ" || posCode === "ПЗ" || posCode === "ЦП") w = 1.25;
        else if (grp === "def") w = 0.28;
      } else if (role === "pass") {
        if (posCode === "ЦП" || posCode === "АП" || posCode === "ОП") w = 2.4;
        else if (grp === "mid") w = 1.9;
        else if (posCode === "ЛЗ" || posCode === "ПЗ" || posCode === "ЛВ" || posCode === "ПВ") w = 1.4;
        else w = 0.9;
      } else if (role === "tackle" || role === "foul") {
        if (grp === "def" || posCode === "ОП") w = 2.6;
        else if (grp === "mid") w = 1.4;
        else w = 0.5;
      }
      const recentHits = recentActors.filter((rp) => rp === pid).length;
      if (recentHits >= 2) w *= 0.14;
      else if (recentHits === 1) w *= 0.35;
      return Math.max(0.05, w);
    });
    const totW = weights.reduce((acc, v) => acc + v, 0);
    let cursor = R() * totW;
    for (let i = 0; i < cands.length; i++) {
      cursor -= weights[i];
      if (cursor <= 0) {
        markActor(cands[i]);
        return cands[i];
      }
    }
    const chosen = cands[cands.length - 1];
    markActor(chosen);
    return chosen;
  };
  const spanFrac = __srvCtx.clamp((b - a + 1) / 45, 0.2, 1.6);
  const touchlineCardRoll = R();
  const touchlineWarnRoll = R();
  const touchlineCardProb = __srvCtx.clamp((discProf.staffBenchCardProb || 0.03) * spanFrac, 0.008, 0.14);
  const touchlineWarnProb = __srvCtx.clamp(touchlineCardProb * 1.5, 0.02, 0.18);
  const touchlineCardMin = b - a >= 10 ? Math.min(b - 1, Math.max(a + 6, Math.floor(a + (b - a) * (0.35 + R() * 0.58)))) : Math.floor((a + b) / 2);
  const touchlineWarnMin = b - a >= 8 ? Math.min(b - 1, Math.max(a + 4, Math.floor(a + (b - a) * (0.2 + R() * 0.65)))) : a;
  let touchlineCardDone = false;
  let touchlineWarnDone = false;
  let touchlineCardTried = false;
  let touchlineWarnTried = false;

  const onP = (s) => [...onPitch[s]].filter((p) => !off.has(ctx.names[p]));
  const eligibleTechZone = (side: "home" | "away") => {
    const cx = ctx?.coaches?.[side];
    if (!cx) return [] as Array<{ name: string; role: "head" | "staff"; roleTitle: string; hot: boolean }>;
    const outList: Array<{ name: string; role: "head" | "staff"; roleTitle: string; hot: boolean }> = [];
    const headName = String(cx.coach?.name || "").trim();
    const hotHead = /вспыльч|взрывн|эмоцион|буйн/i.test(String(cx.coach?.temperament || ""));
    if (headName && __srvCtx.norm(headName) !== __srvCtx.norm("Не назначен") && !rcSet.has(headName) && !isStaffPersonSuspended(ctx, side, headName)) {
      outList.push({ name: headName, role: "head", roleTitle: "главный тренер", hot: hotHead });
    }
    for (const sm of (cx.staff || [])) {
      const sn = String(sm?.name || "").trim();
      if (!sn || __srvCtx.norm(sn) === __srvCtx.norm("Не назначен") || (headName && __srvCtx.norm(sn) === __srvCtx.norm(headName))) continue;
      if (rcSet.has(sn) || isStaffPersonSuspended(ctx, side, sn)) continue;
      outList.push({ name: sn, role: "staff", roleTitle: sm.roleTitle || "тренерский штаб", hot: false });
    }
    return outList;
  };
  const eligibleBench = (side: "home" | "away") => {
    return (ctx?.lineup?.[side]?.bench || []).filter((pid: string) => {
      const nm = ctx?.names?.[pid] || "";
      return pid && nm && !onPitch[side].has(pid) && !subbedIn.has(pid) && !off.has(nm) && !rcSet.has(nm);
    });
  };
  const push = (min, sec, team2, type, pl, text, x?: any) => {
    const o: any = { min, sec, team: team2, type, players: pl.map((p) => ctx.names[p]), pids: pl, text, ...x };
    if (booth?.duo && !o.speaker && ["fact", "tactical_note", "commentator_intro"].includes(type)) {
      o.speaker = coShort || leadShort;
    }
    if (type === "goal" || type === "own_goal") score[team2 === "home" ? 0 : 1]++;
    ev.push(o);
  };
  if (a === 1) {
    push(-3, 0, "none", "commentator_intro", [], `${booth.duo ? `В эфире дуэт комментаторов — ${booth.label}!` : `У микрофона ${booth.lead.name}.`} ${ctx.sides.home.name} принимает ${ctx.sides.away.name} — всё готово к стартовому свистку.`);
    if (factIdx < factPool.length) {
      push(-1, 20, "none", "fact", [], factPool[factIdx++], { speaker: coShort || leadShort });
    }
  }
  const mf = ctx?.matchFormat || __srvCtx.resolveMatchFormat({});
  const totalMin = mf.totalMinutes || 90;
  const pStarts: number[] = Array.isArray(mf.periodStarts) ? mf.periodStarts : [1, 46];
  const breakMins: number[] = Array.isArray(mf.breakMinutes) ? mf.breakMinutes : [45];
  const condLc = String(ctx?.friendlyConditions || "").toLowerCase().replace(/ё/g, "е");
  const isCustomFriendly = !!(condLc && (ctx?.compId === __srvCtx.FRIENDLY_COMP || ctx?.intraSquad));
  const noCardsCond = isCustomFriendly && /(?:без\s+(?:ж[её]лтых\s+и\s+красных\s+|красных\s+и\s+ж[её]лтых\s+)?карточек|карточки\s+(?:не\s+показ|отменен|запрещ)|без\s+(?:жк|кк|удалений))/i.test(condLc);
  const noOffsidesCond = isCustomFriendly && /(?:без\s+офсайд|офсайды\s+(?:отменен|не\s+фиксир))/i.test(condLc);
  const isGoldenGoalMode = !!(ctx?.isExtraTimePhase && ctx?.extraTimeRule?.goldenGoal);
  let goldenGoalScored = false;
  let goldenGoalMin = b;
  let goldenGoalSec = 30;
  const pStartIdx = pStarts.indexOf(a);
  if (pStartIdx >= 0) {
    const koText = ctx?.isExtraTimePhase
      ? (pStartIdx === 0 ? "Свисток на дополнительное время! Команды снова в игре." : "Второй тайм дополнительного времени — всё решат эти минуты!")
      : (pStartIdx === 0
          ? "Стартовый свисток! Мяч в игре — смотрим футбол."
          : (mf.periodsCount > 2 ? `Свисток на ${pStartIdx + 1}-й тайм, команды возвращаются на поле.` : "Свисток на второй тайм, команды снова в деле."));
    push(a, 0, "none", "kickoff", [], koText);
  }
  let hold = R() < 0.5 ? "home" : "away";
  for (let m = a; m <= b; m++) {
    for (const sideKey of ["home", "away"] as const) {
      const pSubs = (ctx.lineup?.[sideKey]?.plannedSubs || []).filter((ps: any) => ps.minute === m);
      if (!pSubs.length) continue;
      const sideLimit = ctx?.legionLimitBySide?.[sideKey] ?? ctx?.legionLimit?.onPitch ?? ((ctx?.compId === "rpl" || ctx?.compId === "fnl") && !ctx?.intraSquad ? __srvCtx.getRplLegionLimit(__srvCtx.S()).onPitch : null);
      const isLegPid = (pid: string) => __srvCtx.isCtxPidLegionnaire(ctx, pid);
      const eligible = pSubs.filter((ps: any) => {
        const inNm = ctx.names?.[ps.inPid] || "";
        if (!onPitch[sideKey].has(ps.outPid) || subbedIn.has(ps.inPid) || (inNm && (off.has(inNm) || rcSet.has(inNm)))) return false;
        const myG = sideKey === "home" ? score[0] : score[1];
        const opG = sideKey === "home" ? score[1] : score[0];
        const cond = ps.condition || "always";
        if (cond === "winning" && !(myG > opG)) return false;
        if (cond === "losing" && !(myG < opG)) return false;
        if (cond === "drawing" && !(myG === opG)) return false;
        if (cond === "not_winning" && !(myG <= opG)) return false;
        return true;
      });
      // Execute legionnaire-out swaps before legionnaire-in swaps at the same minute
      eligible.sort((x: any, y: any) => {
        const dx = (isLegPid(x.inPid) ? 1 : 0) - (isLegPid(x.outPid) ? 1 : 0);
        const dy = (isLegPid(y.inPid) ? 1 : 0) - (isLegPid(y.outPid) ? 1 : 0);
        return dx - dy;
      });
      for (const ps of eligible) {
        if (!onPitch[sideKey].has(ps.outPid) || subbedIn.has(ps.inPid)) continue;
        const subRules = ctx?.subRules;
        const maxSubs = subRules ? subRules.maxSubs : SUB_MAX_PLAYERS;
        const maxWin = subRules ? subRules.maxWindows : SUB_MAX_WINDOWS;
        const nextTimes = [...subTimes[sideKey], m * 60 + 2];
        if ((maxSubs != null && subsCnt[sideKey] + 1 > maxSubs) || (maxWin != null && subWindows(nextTimes) > maxWin)) continue;
        if (sideLimit != null) {
          const curLeg = [...onPitch[sideKey]].filter(isLegPid).length;
          const nextLeg = curLeg - (isLegPid(ps.outPid) ? 1 : 0) + (isLegPid(ps.inPid) ? 1 : 0);
          if (nextLeg > sideLimit) continue;
        }
        subsCnt[sideKey]++;
        subTimes[sideKey].push(m * 60 + 2);
        onPitch[sideKey].delete(ps.outPid);
        onPitch[sideKey].add(ps.inPid);
        subbedIn.add(ps.inPid);
        push(m, 2, sideKey, "sub", [ps.inPid, ps.outPid], `Перестановка у ${inflectRuClub(ctx.sides[sideKey].name, "gen")}: ${ctx.names[ps.inPid]} меняет ${inflectRuPerson(ctx.names[ps.outPid], "acc")} по плану штаба.`);
      }
    }
    const s = hold, o = s === "home" ? "away" : "home", P = onP(s), Q = onP(o);
    if (!P.length || !Q.length) continue;
    const outP = P.filter((p) => __srvCtx.GROUP[ctx.pos[p]] !== "gk");
    const outQ = Q.filter((p) => __srvCtx.GROUP[ctx.pos[p]] !== "gk");
    const fieldP = outP.length ? outP : P;
    const fieldQ = outQ.length ? outQ : Q;

    const fitnessS = ctx.coaches?.[s]?.fitnessBonus || 1.0;
    const fatMapS = ctx.fatigue?.[s] || {};
    const tiredCountS = P.filter((pid) => fatMapS[pid]?.level === "exhausted" || fatMapS[pid]?.level === "tired").length;
    const forcedCountS = P.filter((pid) => ctx.slotFit?.[pid]?.severity === "forced" || ctx.slotFit?.[pid]?.severity === "critical").length;
    const lateFatiguePenalty = m > Math.round(totalMin * 0.72) ? ((fitnessS < 0.98 ? (1 - fitnessS) * 0.4 : 0) + tiredCountS * 0.03) : 0;
    const posPenalty = forcedCountS * 0.04;

    const tierS = ctx.sides?.[s]?.subTier || 1;
    const tierO = ctx.sides?.[o]?.subTier || 1;
    const tierGap = tierO - tierS;
    const bonusS = ctx.matchBonuses?.[s];
    const bonusO = ctx.matchBonuses?.[o];
    const bonusPowEdge = ((bonusS?.powerMod || 0) - (bonusO?.powerMod || 0)) * 0.08;
    const bonusAttBoost = (bonusS?.attackMod || 0) * 0.65;
    const bonusDefOpp = (bonusO?.defenseMod || 0) * 0.55;
    const classPossFactor = Math.max(0.65, Math.min(1.4, 1 - tierGap * 0.12 - bonusPowEdge * 0.5));
    const classAttackFactor = Math.max(0.65, Math.min(1.45, 1 + tierGap * 0.12 + bonusPowEdge + bonusAttBoost));
    const classGoalFactor = Math.max(0.7, Math.min(1.38, 1 + tierGap * 0.08 + bonusPowEdge * 0.75 + bonusAttBoost * 0.5 - bonusDefOpp));

    const errFactor = 1 + lateFatiguePenalty + posPenalty;
    const baseSwitchProb = 0.28 * Math.min(1.65, Math.max(0.6, errFactor)) * classPossFactor;
    if (R() < baseSwitchProb) hold = hold === "home" ? "away" : "home";

    const baseSec = 2 + Math.floor(R() * 9);
    const r = R();

    const rolesS = ctx.roles?.[s] || ctx.lineup?.[s]?.roles || {};
    const onPitchTaker = (roleKey: string) => {
      const pid = rolesS[roleKey];
      return pid && P.includes(pid) ? pid : null;
    };
    const shotThreshold = 0.13 * classAttackFactor;
    if (r < shotThreshold) {
      const bonusShooters = fieldP.filter((p) => (bonusS?.playerBonusesByPid?.[p] || []).some((pb) => ["goal", "brace", "goal_or_assist"].includes(pb.condition) || (pb.condition === "custom_targets" && (Number(pb.targetGoals || 0) > 0 || Number(pb.targetGa || 0) > 0))));
      const sh = (bonusShooters.length && R() < 0.38) ? pick(bonusShooters) : pickWeightedField(fieldP, "shot");
      const assister = fieldP.length > 1 ? pickWeightedField(fieldP, "pass", [sh]) : sh;
      const gk = Q.find((p) => ctx.pos[p] === "ВР") || null;
      const originRoll = R();
      let shotSec = baseSec + 7 + Math.floor(R() * 8);
      if (originRoll < 0.32 && assister && assister !== sh) {
        push(m, baseSec, s, "pass", [assister, sh], pickCommentatorPassLine(leadId, ctx.names[assister], ctx.names[sh], ctx.sides[s].name, ctx.sides[o].name, R(), recentPassIdxRef, getUsed("pass_2")));
      } else if (originRoll < 0.54) {
        const defClose = pickWeightedField(fieldQ, "tackle");
        push(m, baseSec, s, "dribble", defClose ? [sh, defClose] : [sh], pickFallbackAttackEventText("dribble", { p1: ctx.names[sh], p2: defClose ? ctx.names[defClose] : null, tName: ctx.sides[s].name, oppName: ctx.sides[o].name, rVal: R(), usedSet: getUsed("dribble") }));
      } else if (originRoll < 0.68) {
        const isRight = R() < 0.5;
        const cTaker = onPitchTaker(isRight ? "cornerRight" : "cornerLeft") || onPitchTaker(isRight ? "cornerLeft" : "cornerRight");
        push(m, baseSec, s, "corner", cTaker ? [cTaker] : [], pickFallbackAttackEventText("corner", { p1: cTaker ? ctx.names[cTaker] : null, tName: ctx.sides[s].name, oppName: ctx.sides[o].name, isRight, rVal: R(), usedSet: getUsed("corner") }));
      } else {
        shotSec = baseSec + 4 + Math.floor(R() * 6);
      }
      const flightSec = shotSec + 2 + Math.floor(R() * 3);
      const reactSec = flightSec + 2 + Math.floor(R() * 3);
      const outcomeSec = Math.min(54, reactSec + 2 + Math.floor(R() * 3));
      const x = +(0.04 + R() * 0.25 * Math.max(0.75, Math.min(1.3, 1 + tierGap * 0.07))).toFixed(2);
      push(m, shotSec, s, "shot", [sh], pickFallbackAttackEventText("shot", { p1: ctx.names[sh], tName: ctx.sides[s].name, oppName: ctx.sides[o].name, rVal: R(), usedSet: getUsed("shot") }), { xg: x });
      const q2 = R();
      const leadMarginS = (s === "home" ? score[0] - score[1] : score[1] - score[0]);
      const blowoutDamp = leadMarginS >= 7 ? 0.14 : leadMarginS >= 5 ? 0.35 : 1;
      const goalThreshold = 0.22 * classGoalFactor * blowoutDamp;
      if (q2 < goalThreshold && score[0] + score[1] < 15) {
        const nextSc = `${score[0] + (s === "home" ? 1 : 0)}:${score[1] + (s === "away" ? 1 : 0)}`;
        const assistPid = (assister && assister !== sh) ? assister : null;
        const gPlayers = assistPid ? [sh, assistPid] : [sh];
        if (R() < 0.72) push(m, flightSec, s, "highlight", [], pickFallbackAttackEventText("flight", { rVal: R(), usedSet: getUsed("flight") }));
        push(m, reactSec, s, "highlight", [], pickFallbackAttackEventText("keeper_goal_react", { p1: gk ? ctx.names[gk] : "", rVal: R(), usedSet: getUsed("keeper_goal_react") }));
        push(m, outcomeSec, s, "goal", gPlayers, pickFallbackAttackEventText("goal", { p1: ctx.names[sh], p2: gk ? ctx.names[gk] : null, tName: ctx.sides[s].name, scoreText: nextSc, rVal: R(), usedSet: getUsed("goal") }));
        if (isGoldenGoalMode) { goldenGoalScored = true; goldenGoalMin = m; goldenGoalSec = outcomeSec; break; }
      } else if (q2 < 0.50 && gk) {
        if (R() < 0.65) push(m, flightSec, s, "highlight", [], pickFallbackAttackEventText("flight", { xg: x, rVal: R(), usedSet: getUsed("flight") }));
        if (R() < 0.65) push(m, reactSec, s, "highlight", [], pickFallbackAttackEventText("keeper_save_react", { p1: ctx.names[gk], xg: x, rVal: R(), usedSet: getUsed("keeper_save_react") }));
        push(m, outcomeSec, o, "save", [gk, sh], pickFallbackAttackEventText("save", { p1: ctx.names[gk], p2: ctx.names[sh], xg: x, rVal: R(), usedSet: getUsed("save") }));
      } else if (q2 < 0.60) {
        const blocker = pickWeightedField(fieldQ, "tackle");
        push(m, reactSec, o, "tackle", blocker ? [blocker, sh] : [sh], pickFallbackAttackEventText("shot_block", { p1: blocker ? ctx.names[blocker] : null, p2: ctx.names[sh], tName: ctx.sides[o].name, oppName: ctx.sides[s].name, rVal: R(), usedSet: getUsed("shot_block") }));
        if (R() < 0.45) hold = o;
      } else if (q2 < 0.68) {
        push(m, flightSec, s, "highlight", [], pickFallbackAttackEventText("flight", { xg: x, rVal: R(), usedSet: getUsed("flight") }));
        push(m, reactSec, s, "highlight", [], pickFallbackAttackEventText("keeper_watch_react", { p1: gk ? ctx.names[gk] : "", rVal: R(), usedSet: getUsed("keeper_watch_react") }));
        push(m, outcomeSec, s, "post", [sh], pickFallbackAttackEventText("post", { p1: ctx.names[sh], p2: gk ? ctx.names[gk] : null, rVal: R(), usedSet: getUsed("post") }));
      } else {
        if (R() < 0.55) push(m, flightSec, s, "highlight", [], pickFallbackAttackEventText("flight", { rVal: R(), usedSet: getUsed("flight") }));
        if (R() < 0.40) push(m, reactSec, s, "highlight", [], pickFallbackAttackEventText("keeper_watch_react", { p1: gk ? ctx.names[gk] : "", rVal: R(), usedSet: getUsed("keeper_watch_react") }));
        push(m, outcomeSec, s, "miss", [sh], pickFallbackAttackEventText("miss", { p1: ctx.names[sh], p2: gk ? ctx.names[gk] : null, rVal: R(), usedSet: getUsed("miss") }));
      }
    } else if (r < 0.31) {
      // Realistic fouls: mostly light routine fouls with NO card (~82-85%), occasional verbal warning, ~14-18% yellow, genuinely rare red
      const f = pickWeightedField(fieldQ, "foul"), v = pickWeightedField(fieldP, "dribble");
      const fName = ctx.names[f], vName = ctx.names[v];
      const fAcc = inflectRuPerson(fName, "acc");
      const fDat = inflectRuPerson(fName, "dat");
      const fRolled = R();
      const isYellow = !noCardsCond && fRolled < discProf.yellowOnFoulProb && !rcSet.has(fName);
      const isDirectRed = !noCardsCond && !isYellow && rcSet.size === 0 && fRolled > 1 - discProf.allowStraightRedRate && m > 25;
      const fSec = 28 + Math.floor(R() * 16);
      push(m, fSec, o, "foul", [f, v], pickRealisticFoulLine(isYellow || isDirectRed, fName, vName, R(), getUsed(isYellow || isDirectRed ? "foul_yellow" : "foul_light")));
      if (isDirectRed && __srvCtx.GROUP[ctx.pos[f]] !== "gk") {
        rcSet.add(fName);
        off.add(fName);
        onPitch[o].delete(f);
        push(m, Math.min(55, fSec + 5), o, "red", [f], `Удаление! ${fName} пошёл в слишком опасный стык прямой ногой — красная карточка!`);
      } else if (isYellow) {
        if (ycSet.has(fName)) {
          rcSet.add(fName);
          off.add(fName);
          onPitch[o].delete(f);
          push(m, Math.min(54, fSec + 5), o, "yellow", [f], `Вторая жёлтая карточка ${fDat} за срыв атаки!`);
          push(m, Math.min(57, fSec + 8), o, "red", [f], `И это удаление! ${fName} оставляет ${inflectRuClub(ctx.sides[o].name, "acc")} вдесятером.`);
        } else {
          ycSet.add(fName);
          push(m, Math.min(55, fSec + 5), o, "yellow", [f], `Жёлтая карточка ${fDat} — арбитр посчитал нарушение достойным предупреждения.`);
        }
      } else if (R() < 0.22) {
        push(m, Math.min(53, fSec + 3), o, "verbal_warning", [f], `Судья обходится без карточки, но строго указывает ${fDat}: в следующий раз будет предупреждение.`);
      }
      const fkTaker = onPitchTaker("freekickNear") || onPitchTaker("freekickRight") || onPitchTaker("freekickLeft") || onPitchTaker("freekickFar");
      if (fkTaker && R() < 0.3) {
        push(m, Math.min(56, fSec + 9), s, "freekick", [fkTaker], pickFallbackAttackEventText("freekick", { p1: ctx.names[fkTaker], oppName: ctx.sides[o].name, rVal: R(), usedSet: getUsed("freekick") }));
      }
    } else if (r < 0.38) {
      const isRight = R() < 0.5;
      const cTaker = onPitchTaker(isRight ? "cornerRight" : "cornerLeft") || onPitchTaker(isRight ? "cornerLeft" : "cornerRight");
      const cSec = 26 + Math.floor(R() * 18);
      if (cTaker) {
        push(m, cSec, s, "corner", [cTaker], pickFallbackAttackEventText("corner", { p1: ctx.names[cTaker], tName: ctx.sides[s].name, oppName: ctx.sides[o].name, isRight, rVal: R(), usedSet: getUsed("corner") }));
      } else {
        push(m, cSec, s, "corner", [], pickFallbackAttackEventText("corner", { tName: ctx.sides[s].name, oppName: ctx.sides[o].name, isRight, rVal: R(), usedSet: getUsed("corner") }));
      }
    } else if (r < 0.45) {
      const t = pickWeightedField(fieldQ, "tackle"), l = pickWeightedField(fieldP, "dribble");
      push(m, 34 + Math.floor(R() * 18), o, "tackle", [t, l], pickFallbackAttackEventText("tackle", { p1: ctx.names[t], p2: ctx.names[l], tName: ctx.sides[o].name, oppName: ctx.sides[s].name, rVal: R(), usedSet: getUsed("tackle") }));
      hold = o;
    } else if (r < 0.49) {
      if (factIdx < factPool.length) {
        push(m, 22 + Math.floor(R() * 20), "none", "fact", [], factPool[factIdx++], { speaker: coShort || leadShort });
      }
    } else if (r < varChanceThreshold && m + 4 <= b && halfVarScenes < maxHalfVarScenes && prevVarScenes + halfVarScenes < (controversyPlan?.controversialAppeals ? 3 : 2)) {
      halfVarScenes++;
      const att = pick(fieldP);
      const def = pick(fieldQ);
      const attN = ctx.names[att];
      const defN = ctx.names[def];
      const attGen = inflectRuPerson(attN, "gen");
      const attAcc = inflectRuPerson(attN, "acc");
      const attInst = inflectRuPerson(attN, "inst");
      const defGen = inflectRuPerson(defN, "gen");
      const oppClubGen = inflectRuClub(ctx.sides[o].name, "gen");
      const attClubGen = inflectRuClub(ctx.sides[s].name, "gen");
      const refN = ctx.refereeCrew?.head?.name || "Арбитр";
      const spA = leadShort || "Комментатор";
      const spB = coShort || leadShort || "Комментатор";
      const quoteText = (who: string, body: string) => (booth?.duo ? body : `${who}: «${body.replace(/^[«"]|[»"]$/g, "")}»`);
      if (ctx?.supportsVar === false) {
        const noVarKind = R();
        if (noVarKind < 0.45 && !noOffsidesCond) {
          push(m, 15, s, "highlight", [att], `${attN} вколачивает мяч в сетку, но тут же поднимается флажок лайнсмена на ближней бровке!`);
          push(m + 1, 5, o, "offside", [att], `ГОЛ НЕ ЗАСЧИТАН! Помощник арбитра сразу фиксирует офсайд у ${attGen}, а ${refN} указывает на свободный удар. Счёт остаётся ${score[0]}:${score[1]}.`, { disallowedGoal: true });
          m += 1;
        } else if (noVarKind < 0.78) {
          const penTaker = onPitchTaker("penalty") || att;
          const penN = ctx.names[penTaker];
          const gk = Q.find((p) => ctx.pos[p] === "ВР") || null;
          push(m, 14, o, "foul", [def, att], `${defN} сбивает ${attAcc} в штрафной площади — ${refN} находился рядом и без колебаний указывает на точку!`);
          push(m + 1, 10, s, "penalty", [penTaker], `ПЕНАЛЬТИ в ворота ${oppClubGen}! ${penN} забирает мяч и готовится к удару.`);
          push(m + 1, 42, s, "shot", [penTaker], `${penN} ставит мяч на одиннадцатиметровую отметку... короткий разбег — мощный удар!`, { xg: 0.76 });
          push(m + 1, 45, s, "highlight", [], pickFallbackAttackEventText("flight", { rVal: R(), usedSet: getUsed("flight") }));
          if (R() < 0.76 && score[0] + score[1] < 15) {
            const nextSc = `${score[0] + (s === "home" ? 1 : 0)}:${score[1] + (s === "away" ? 1 : 0)}`;
            push(m + 1, 48, s, "highlight", [], pickFallbackAttackEventText("keeper_goal_react", { p1: gk ? ctx.names[gk] : "", rVal: R(), usedSet: getUsed("keeper_goal_react") }));
            push(m + 1, 51, s, "goal", [penTaker], `ГОЛ! ${penN} хладнокровно реализует пенальти — ${nextSc}!`);
            if (isGoldenGoalMode) { goldenGoalScored = true; goldenGoalMin = m + 1; goldenGoalSec = 51; break; }
          } else if (gk) {
            push(m + 1, 48, s, "highlight", [], pickFallbackAttackEventText("keeper_save_react", { p1: ctx.names[gk], rVal: R(), usedSet: getUsed("keeper_save_react") }));
            push(m + 1, 51, o, "save", [gk, penTaker], pickFallbackAttackEventText("penalty_save", { p1: ctx.names[gk], p2: penN, rVal: R(), usedSet: getUsed("penalty_save") }));
          } else {
            push(m + 1, 51, s, "miss", [penTaker], `${penN} бьёт с точки мимо створа — упущен идеальный шанс!`);
          }
          m += 1;
        } else {
          push(m, 16, s, "highlight", [att, def], `${attN} падает в штрафной ${oppClubGen} после стыка с ${inflectRuPerson(defN, "inst")} — ${refN} разводит руками и призывает продолжать игру!`);
          push(m, 35, "none", "tactical_note", [], quoteText(spB, `Очень пограничный эпизод, но в этом турнире без ВАР всё решает свисток арбитра в поле — игра продолжается.`));
        }
      } else {
        const varN = ctx.refereeCrew?.var || "видеоассистент";
        const varKind = R();
        if (varKind < 0.28 && !noOffsidesCond) {
          // Offside / buildup review — varied scenarios & commentator opinion can differ
          if (R() < 0.5) {
            push(m, 15, s, "highlight", [att], `${attN} вколачивает мяч под перекладину, но защитники ${oppClubGen} сразу поднимают руки, требуя проверить офсайд!`);
            push(m, 32, "none", "var", [att], `${refN} тормозит возобновление игры: ${varN} перепроверяет момент передачи в глубину и линию последнего защитника.`);
            push(m + 1, 20, "none", "commentator_intro", [], quoteText(spB, `По первому повтору мне кажется, ${attN} удержался за спиной защитника и гол чистый — хотя с боковой камеры всё очень на тоненького.`), { varPause: true, speaker: booth?.duo ? spB : undefined });
            push(m + 2, 10, o, "offside", [att], `ГОЛ ОТМЕНЁН! ВАР фиксирует миллиметровый выход корпуса ${attGen} за линию — ${booth?.duo ? `«Вот те раз, в динамике показалось иначе, но стоп-кадр не обманешь»` : `${spB}: «Вот те раз, в динамике показалось иначе, но стоп-кадр не обманешь»`}. Счёт остаётся ${score[0]}:${score[1]}.`, { disallowedGoal: true, speaker: booth?.duo ? spB : undefined });
            m += 2;
          } else {
            push(m, 15, s, "highlight", [att, def], `${attN} отправляет мяч в сетку после скидки, но игроки ${oppClubGen} спорят о перекрытии обзора вратарю!`);
            push(m, 30, "none", "var", [att], `Пауза перед центром поля: видеоассистенты проверяют, мешал ли партнёр ${attGen} из офсайда голкиперу увидеть момент удара.`);
            push(m + 1, 18, "none", "commentator_intro", [], quoteText(spA, `На мой вкус, игрок в центре вратарской перекрывал угол обзора — скорее всего, взятие ворот отменят.`), { varPause: true, speaker: booth?.duo ? spA : undefined });
            if (score[0] + score[1] < 15) {
              const nextSc = `${score[0] + (s === "home" ? 1 : 0)}:${score[1] + (s === "away" ? 1 : 0)}`;
              push(m + 2, 12, s, "goal", [att], `ГОЛ ЗАСЧИТАН! ${refN} убеждается, что вратарь видел траекторию с самого начала — счёт ${nextSc}!`, { speaker: booth?.duo ? spA : undefined });
              if (isGoldenGoalMode) { goldenGoalScored = true; goldenGoalMin = m + 2; goldenGoalSec = 12; break; }
            } else {
              push(m + 2, 12, o, "offside", [att], `ГОЛ ОТМЕНЁН! ВАР фиксирует миллиметровый офсайд в начале атаки — счёт остаётся ${score[0]}:${score[1]}.`, { disallowedGoal: true, speaker: booth?.duo ? spA : undefined });
            }
            m += 2;
          }
        } else if (varKind < 0.52) {
          // Penalty overturn (no foul / rebound off thigh into arm)
          push(m, 14, s, "highlight", [att, def], `${attN} оказывается на газоне в штрафной ${oppClubGen} в плотной дуэли с ${inflectRuPerson(defN, "inst")} — свисток молчит, но трибуны требуют повтора!`);
          push(m, 34, "none", "var", [att, def], `${refN} направляется к экрану у бровки оценить момент: мяч чиркнул по отставленной ноге или попал в прижатую руку?`);
          push(m + 1, 22, "none", "commentator_intro", [], quoteText(spA, `С крупного плана я бы ставил пенальти — ${defN} оставлял колено на пути форварда и явно перекрыл движение!`), { varPause: true, speaker: booth?.duo ? spA : undefined });
          push(m + 2, 15, "none", "var", [def], `Пенальти НЕ назначен: у монитора ${refN} увидел, что ${defN} сначала задел мяч, а касание было уже по инерции.`);
          m += 2;
        } else if (varKind < 0.78) {
          // Penalty awarded + run-up shot + kick resolution
          push(m, 12, s, "highlight", [att, def], `Прострел в штрафную ${oppClubGen} прерывается в жёстком подкате ${defGen} против ${attGen} — игроки ${attClubGen} хватаются за голову!`);
          push(m, 35, "none", "var", [att, def], `Игру останавливают ради просмотра у бокового экрана: проверяется дистанция до руки и движение корпуса ${defGen}.`);
          push(m + 1, 20, "none", "commentator_intro", [], quoteText(spB, `Дистанция была минимальной, рука вроде бы шла к корпусу — мне кажется, арбитр пожалеет обороняющихся и оставит игру без точки.`), { varPause: true, speaker: booth?.duo ? spB : undefined });
          const penTaker = onPitchTaker("penalty") || att;
          const penN = ctx.names[penTaker];
          push(m + 2, 20, s, "penalty", [penTaker], `После просмотра назначен ПЕНАЛЬТИ в ворота ${oppClubGen}! К мячу подходит ${penN} — напряжение на стадионе предельное!`);
          push(m + 2, 44, s, "shot", [penTaker], `${penN} ставит мяч на точку, короткая пауза... разбег и резкий удар!`, { xg: 0.76 });
          push(m + 2, 47, s, "highlight", [], pickFallbackAttackEventText("flight", { rVal: R(), usedSet: getUsed("flight") }));
          const gk = Q.find((p) => ctx.pos[p] === "ВР") || null;
          if (R() < 0.76 && score[0] + score[1] < 15) {
            const nextSc = `${score[0] + (s === "home" ? 1 : 0)}:${score[1] + (s === "away" ? 1 : 0)}`;
            push(m + 2, 50, s, "highlight", [], pickFallbackAttackEventText("keeper_goal_react", { p1: gk ? ctx.names[gk] : "", rVal: R(), usedSet: getUsed("keeper_goal_react") }));
            push(m + 2, 53, s, "goal", [penTaker], `ГОЛ! ${penN} хладнокровно реализует пенальти — ${nextSc}!`);
            if (isGoldenGoalMode) { goldenGoalScored = true; goldenGoalMin = m + 2; goldenGoalSec = 53; break; }
          } else if (gk) {
            push(m + 2, 50, s, "highlight", [], pickFallbackAttackEventText("keeper_save_react", { p1: ctx.names[gk], rVal: R(), usedSet: getUsed("keeper_save_react") }));
            push(m + 2, 53, o, "save", [gk, penTaker], pickFallbackAttackEventText("penalty_save", { p1: ctx.names[gk], p2: penN, rVal: R(), usedSet: getUsed("penalty_save") }));
          } else {
            push(m + 2, 53, s, "miss", [penTaker], `${penN} бьёт с точки выше перекладины!`);
          }
          m += 2;
        } else if (varKind < 0.88 && !noCardsCond && !ycSet.has(defN) && !rcSet.has(defN) && R() < 0.55) {
          // Red-card tackle review: either direct red or downgrade back to yellow
          const defDat = inflectRuPerson(defN, "dat");
          push(m, 14, o, "foul", [def, att], `${defN} жёстко стелется в подкате против ${attGen} на фланге — звучит свисток, игроки обступают арбитра!`);
          push(m, 34, "none", "var", [def, att], `${refN} бежит к боковому экрану: видеоассистент ${varN} просит пересмотреть точку попадания шипов и скорость стыка ${defGen}.`);
          push(m + 1, 20, "none", "commentator_intro", [], quoteText(spB, `На повторе в замедлении кажется страшно, но ${defN} всё же убирал прямую ногу в последний миг — скорее тянет на жёлтую, чем на удаление.`), { varPause: true, speaker: booth?.duo ? spB : undefined });
          if (R() < 0.35 && __srvCtx.GROUP[ctx.pos[def]] !== "gk") {
            rcSet.add(defN);
            off.add(defN);
            onPitch[o].delete(def);
            push(m + 2, 12, o, "red", [def], `КРАСНАЯ КАРТОЧКА после ВАР! ${refN} усмотрел опасный стык шипами выше голеностопа — ${defN} удалён с поля!`);
          } else {
            ycSet.add(defN);
            push(m + 2, 12, o, "yellow", [def], `ЖЁЛТАЯ КАРТОЧКА ${defDat}: после просмотра ${refN} ограничивается предупреждением, оставляя команды в равных составах.`);
          }
          m += 2;
        } else if (varKind < 0.90) {
          // Simulation dive review or buildup foul overturning goal
          const attDat = inflectRuPerson(attN, "dat");
          if (R() < 0.5 && !noCardsCond && !ycSet.has(attN) && !rcSet.has(attN)) {
            ycSet.add(attN);
            push(m, 16, s, "highlight", [att, def], `${attN} падает в штрафной при лёгком сближении с ${inflectRuPerson(defN, "inst")} — трибуны ревут, но свисток в пользу обороны!`);
            push(m, 36, "none", "var", [att, def], `${varN} быстро пересматривает ракурс из-за ворот: был ли зацеп за голеностоп ${attGen} или форвард поджал ноги заранее.`);
            push(m + 1, 14, s, "yellow", [att], `ПЕНАЛЬТИ НЕТ — ЖЁЛТАЯ за симуляцию ${attDat}! ВАР подтвердил, что контакта в ногах не было.`);
          } else {
            push(m, 14, s, "highlight", [att], `Мяч оказывается в воротах ${oppClubGen}, но игроки обороны показывают судье на толчок в спину в зарождении атаки!`);
            push(m, 34, "none", "var", [att, def], `${varN} прокручивает эпизод назад на 15 секунд — проверяет единоборство перед голевым перехватом.`);
            push(m + 1, 12, o, "foul", [att, def], `ГОЛ ОТМЕНЁН! ВАР зафиксировал фол в отборе в начале атаки — счёт остаётся ${score[0]}:${score[1]}.`, { disallowedGoal: true });
          }
          m += 1;
        } else {
          // Goal confirmed after quick check on earlier phase / shoulder vs hand
          const gk = Q.find((p) => ctx.pos[p] === "ВР") || null;
          push(m, 18, s, "shot", [att], `Резкий удар ${attGen} из-под защитника в дальний угол — замер стадион!`);
          push(m, 22, s, "highlight", [att], `Мяч влетает в сетку, но игроки ${oppClubGen} тут же окружают арбитра и просят проверить обработку мяча ${attGen} в начале атаки!`);
          if (score[0] + score[1] < 15) {
            const nextSc = `${score[0] + (s === "home" ? 1 : 0)}:${score[1] + (s === "away" ? 1 : 0)}`;
            push(m + 1, 5, s, "goal", [att], `ГОЛ ЗАСЧИТАН! Повтор с лицевой показал чистый приём на границе плеча и груди${gk ? ` — ${ctx.names[gk]} не дотянулся` : ""}. Счёт ${nextSc}!`);
            if (isGoldenGoalMode) { goldenGoalScored = true; goldenGoalMin = m + 1; goldenGoalSec = 5; break; }
          } else {
            push(m + 1, 5, o, "var", [att], `ГОЛ ОТМЕНЁН! Видеоассистент усмотрел касание руки в развитии атаки — счёт прежний ${score[0]}:${score[1]}.`, { disallowedGoal: true });
          }
          m += 1;
        }
      }
    } else {
      // Quiet / flow minute — diversify across pass, dribble, duel, possession, and occasional offside
      const flowRoll = R();
      if (flowRoll < 0.30) {
        const p1 = pickWeightedField(fieldP, "pass");
        const p2 = fieldP.length > 1 ? pickWeightedField(fieldP, "pass", [p1]) : p1;
        if (p1 && p2 && p2 !== p1) {
          push(m, baseSec + 4, s, "pass", [p1, p2], pickCommentatorPassLine(leadId, ctx.names[p1], ctx.names[p2], ctx.sides[s].name, ctx.sides[o].name, R(), recentPassIdxRef, getUsed("pass_2")));
        }
      } else if (flowRoll < 0.52) {
        const dr = pickWeightedField(fieldP, "dribble");
        const df = pickWeightedField(fieldQ, "tackle");
        if (dr) {
          push(m, baseSec + 6, s, "dribble", df ? [dr, df] : [dr], pickFallbackAttackEventText("dribble", { p1: ctx.names[dr], p2: df ? ctx.names[df] : null, tName: ctx.sides[s].name, oppName: ctx.sides[o].name, rVal: R(), usedSet: getUsed("dribble") }));
        }
      } else if (flowRoll < 0.68) {
        const d1 = pickWeightedField(fieldP, "generic");
        const d2 = pickWeightedField(fieldQ, "generic");
        if (d1 && d2) {
          push(m, baseSec + 8, s, "duel", [d1, d2], pickFallbackAttackEventText("duel", { p1: ctx.names[d1], p2: ctx.names[d2], tName: ctx.sides[s].name, oppName: ctx.sides[o].name, rVal: R(), usedSet: getUsed("duel") }));
        }
      } else if (flowRoll < 0.80) {
        const po1 = pickWeightedField(fieldP, "pass");
        const po2 = fieldP.length > 1 ? pickWeightedField(fieldP, "pass", [po1]) : null;
        if (po1) {
          push(m, baseSec + 5, s, "possession", po2 ? [po1, po2] : [po1], pickFallbackAttackEventText("possession", { p1: ctx.names[po1], p2: po2 ? ctx.names[po2] : null, tName: ctx.sides[s].name, oppName: ctx.sides[o].name, rVal: R(), usedSet: getUsed("possession") }));
        }
      } else if (!noOffsidesCond && flowRoll < 0.87) {
        const offP = pickWeightedField(fieldP, "shot");
        if (offP) {
          push(m, baseSec + 10, o, "offside", [offP], pickFallbackAttackEventText("offside", { p1: ctx.names[offP], tName: ctx.sides[s].name, oppName: ctx.sides[o].name, rVal: R(), usedSet: getUsed("offside") }));
          hold = o;
        }
      }
    }
    if (!touchlineWarnTried && !touchlineWarnDone && !touchlineCardDone && m >= touchlineWarnMin) {
      touchlineWarnTried = true;
      if (R() < touchlineWarnProb) {
        const sideT: "home" | "away" = R() < 0.5 ? "home" : "away";
        const tzPool = eligibleTechZone(sideT);
        const bpPool = eligibleBench(sideT);
        const sideClubGen = inflectRuClub(ctx.sides[sideT].name, "gen");
        if (tzPool.length && R() < 0.78) {
          touchlineWarnDone = true;
          const hotTz = tzPool.filter((x) => x.hot);
          const tz = (hotTz.length && R() < 0.65) ? pick(hotTz) : pick(tzPool);
          const fourth = ctx.refereeCrew?.fourth || "резервный арбитр";
          const refN = ctx.refereeCrew?.head?.name || "главный арбитр";
          const refAcc = refN === "главный арбитр" ? "главного арбитра" : inflectRuPerson(refN, "acc");
          const lines = [
            `Эмоции у бровки: ${tz.name} (${tz.roleTitle} ${sideClubGen}) бурно оспаривает решение судейской бригады — ${fourth} подзывает ${refAcc}, и тот ограничивается строгим устным внушением.`,
            `${tz.name} (${sideClubGen}) выходит за границы технической зоны на эмоциях, но ${fourth} быстро остужает пыл специалиста устным предупреждением.`
          ];
          push(m, 52, sideT, "verbal_warning", [], pick(lines), { person: tz.name, role: tz.role });
        } else if (bpPool.length) {
          touchlineWarnDone = true;
          const bpId = pick(bpPool);
          const bpName = ctx.names[bpId];
          const fourth = ctx.refereeCrew?.fourth || "резервный арбитр";
          push(m, 52, sideT, "verbal_warning", [bpId], `На скамейке запасных ${sideClubGen} слишком эмоционально реагирует ${bpName} — ${fourth} просит игрока успокоиться и вернуться на место.`, { benchCard: true });
        }
      }
    }
    if (!noCardsCond && !touchlineCardTried && !touchlineCardDone && m >= touchlineCardMin) {
      touchlineCardTried = true;
      if (R() < touchlineCardProb) {
        const sideT: "home" | "away" = R() < 0.5 ? "home" : "away";
        const tzPool = eligibleTechZone(sideT);
        const bpPool = eligibleBench(sideT);
        const sideClubGen = inflectRuClub(ctx.sides[sideT].name, "gen");
        if (tzPool.length && (R() < 0.78 || !bpPool.length)) {
          touchlineCardDone = true;
          const hotTz = tzPool.filter((x) => x.hot);
          const tz = (hotTz.length && R() < 0.68) ? pick(hotTz) : pick(tzPool);
          const fourth = ctx.refereeCrew?.fourth || "резервный арбитр";
          const fourthInst = fourth === "резервный арбитр" ? "резервным арбитром" : inflectRuPerson(fourth, "inst");
          const refN = ctx.refereeCrew?.head?.name || "арбитр";
          const isRareDirectRed = R() < 0.08 && rcSet.size === 0 && (discProf.tier === "intense" || !!ctx?.isDerby || !!ctx?.isFinal || !!ctx?.isRivalry);
          if (isRareDirectRed) {
            rcSet.add(tz.name);
            off.add(tz.name);
            push(m, 54, sideT, "red", [], `СКАНДАЛ У БРОВКИ! ${tz.name} (${tz.roleTitle} ${sideClubGen}) вступает в жёсткую перепалку с ${fourthInst} после свистка — ${refN} достаёт ПРЯМУЮ КРАСНУЮ карточку и удаляет специалиста из технической зоны!`, { person: tz.name, role: tz.role });
          } else if (ycSet.has(tz.name)) {
            rcSet.add(tz.name);
            off.add(tz.name);
            push(m, 54, sideT, "yellow", [], `Вторая жёлтая карточка у бровки! ${tz.name} (${tz.roleTitle} ${sideClubGen}) вновь не сдерживает эмоции в споре с ${fourthInst}.`, { person: tz.name, role: tz.role });
            push(m, 57, sideT, "red", [], `Удаление в технической зоне! ${tz.name} после второй жёлтой покидает скамейку ${sideClubGen} и досмотрит концовку с трибуны.`, { person: tz.name, role: tz.role });
          } else {
            ycSet.add(tz.name);
            const ycLines = [
              `Жёлтая карточка ${inflectRuPerson(tz.name, "dat")} (${tz.roleTitle} ${sideClubGen})! После громких споров с ${fourthInst} ${refN} подходит к бровке и наказывает представителя штаба.`,
              `${tz.name} (${tz.roleTitle} ${sideClubGen}) покидает пределы технической зоны и бурно жестикулирует в адрес судей — арбитр показывает ему жёлтую карточку.`,
              `Предупреждение для тренерского штаба ${sideClubGen}: ${tz.name} получает жёлтую карточку за эмоциональные претензии к ${fourthInst}.`
            ];
            push(m, 54, sideT, "yellow", [], pick(ycLines), { person: tz.name, role: tz.role });
          }
        } else if (bpPool.length) {
          touchlineCardDone = true;
          const bpId = pick(bpPool);
          const bpName = ctx.names[bpId];
          const fourth = ctx.refereeCrew?.fourth || "резервный арбитр";
          const fourthGen = fourth === "резервный арбитр" ? "резервного арбитра" : inflectRuPerson(fourth, "gen");
          const fourthInst = fourth === "резервный арбитр" ? "резервным арбитром" : inflectRuPerson(fourth, "inst");
          const refN = ctx.refereeCrew?.head?.name || "арбитр";
          const isRareDirectRed = R() < 0.06 && rcSet.size === 0 && (discProf.tier === "intense" || !!ctx?.isDerby || !!ctx?.isFinal || !!ctx?.isRivalry);
          if (isRareDirectRed) {
            rcSet.add(bpName);
            off.add(bpName);
            push(m, 54, sideT, "red", [bpId], `УДАЛЕНИЕ СО СКАМЕЙКИ! Запасной ${bpName} (${sideClubGen}) оскорбляет судейскую бригаду на бровке после сигнала ${fourthGen} — ${refN} показывает прямую красную карточку!`, { benchCard: true });
          } else if (ycSet.has(bpName)) {
            rcSet.add(bpName);
            off.add(bpName);
            push(m, 54, sideT, "yellow", [bpId], `Вторая жёлтая карточка на скамейке запасных! ${bpName} (${sideClubGen}) снова вмешивается в эпизод у бровки.`, { benchCard: true });
            push(m, 57, sideT, "red", [bpId], `Удаление запасного! ${bpName} после второй жёлтой покидает скамейку ${sideClubGen} и уже не сможет выйти на поле.`, { benchCard: true });
          } else {
            ycSet.add(bpName);
            const bLines = [
              `Жёлтая карточка запасному игроку! ${bpName} (${sideClubGen}) выбежал к самой бровке, пытаясь задержать ввод мяча, — ${fourth} подсказал арбитру.`,
              `Карточка на скамейке запасных ${sideClubGen}: ${bpName} слишком бурно спорит с ${fourthInst} и получает предупреждение.`
            ];
            push(m, 54, sideT, "yellow", [bpId], pick(bLines), { benchCard: true });
          }
        }
      }
    }
    if (nextErrIdx < plannedErrMins.length && m >= plannedErrMins[nextErrIdx] && m <= b - 1) {
      nextErrIdx++;
      const refN = ctx.refereeCrew?.head?.name || "арбитр";
      const spErr = coShort || leadShort || "Комментатор";
      const sClubGen = inflectRuClub(ctx.sides[s].name, "gen");
      const oClubGen = inflectRuClub(ctx.sides[o].name, "gen");
      const att = pick(fieldP);
      const def = pick(fieldQ);
      const attN = ctx.names[att];
      const defN = ctx.names[def];
      const attGen = inflectRuPerson(attN, "gen");
      const attAcc = inflectRuPerson(attN, "acc");
      const defGen = inflectRuPerson(defN, "gen");
      const quoteErr = (body: string) => (booth?.duo ? body : `${spErr}: «${body}»`);
      const ycDef = !noCardsCond ? fieldQ.find((pid) => ycSet.has(ctx.names[pid]) && !rcSet.has(ctx.names[pid])) : null;
      const errRoll = R();
      if (ycDef && errRoll < 0.28) {
        const yName = ctx.names[ycDef];
        push(m, 44, o, "foul", [ycDef, att], `${yName} откровенно срывает опасную контратаку ${sClubGen}, сбивая ${attAcc} в центре поля!`);
        push(m, 55, o, "ref_error", [ycDef], `СУДЕЙСКАЯ ОШИБКА! У ${inflectRuPerson(yName, "gen")} уже была жёлтая карточка, фол явно тянул на вторую — ${quoteErr(`${refN} щадит нарушителя и оставляет ${oClubGen} в полном составе, хотя вся скамейка соперника в шоке!`)}`);
      } else if (errRoll < 0.56) {
        push(m, 43, s, "highlight", [att, def], `${attN} прорывается в штрафную ${oClubGen}, где ${defN} опоздал с подкатом и заплетает ноги форварду!`);
        push(m, 55, o, "ref_error", [def, att], `СУДЕЙСКАЯ ОШИБКА! ${refN} не назначает очевидный пенальти в ворота ${oClubGen} — ${quoteErr(`чистейший контакт в ногу на повторе, непонятно, почему свисток промолчал!`)}`);
      } else if (!noOffsidesCond && errRoll < 0.78) {
        push(m, 42, o, "offside", [att], `Острый выход ${attGen} один на один срывается свистком бокового арбитра — зафиксирован офсайд.`);
        push(m, 55, o, "ref_error", [att], `СУДЕЙСКАЯ ОШИБКА! Повтор на стоп-кадре показывает, что ${attN} находился в метре до линии — ${quoteErr(`убойный выход один на один украден у ${sClubGen}!`)}`);
      } else if (ctx?.supportsVar === false && !noCardsCond && m <= b - 2 && errRoll < 0.90) {
        const penTaker = onPitchTaker("penalty") || att;
        const penN = ctx.names[penTaker];
        const gk = Q.find((p) => ctx.pos[p] === "ВР") || null;
        push(m, 22, s, "ref_error", [att, def], `СУДЕЙСКАЯ ОШИБКА! ${defN} чисто выбивает мяч в подкате, но ${refN} ошибочно указывает на точку в пользу ${sClubGen} — ${quoteErr(`на повторе касания ноги вообще не было, ВАР здесь нет и решение уже не отменить!`)}`);
        push(m, 34, s, "penalty", [penTaker], `Спорный ПЕНАЛЬТИ в ворота ${oClubGen}! Под гул трибун ${penN} подходит к одиннадцатиметровой отметке.`);
        push(m, 45, s, "shot", [penTaker], `${penN} разбегается под свист гостевого сектора и пробивает по воротам!`, { xg: 0.76 });
        push(m, 48, s, "highlight", [], pickFallbackAttackEventText("flight", { rVal: R(), usedSet: getUsed("flight") }));
        if (R() < 0.76 && score[0] + score[1] < 15) {
          const nextSc = `${score[0] + (s === "home" ? 1 : 0)}:${score[1] + (s === "away" ? 1 : 0)}`;
          push(m, 51, s, "highlight", [], pickFallbackAttackEventText("keeper_goal_react", { p1: gk ? ctx.names[gk] : "", rVal: R(), usedSet: getUsed("keeper_goal_react") }));
          push(m, 54, s, "goal", [penTaker], `ГОЛ! ${penN} реализует спорный пенальти — ${nextSc}!`);
          if (isGoldenGoalMode) { goldenGoalScored = true; goldenGoalMin = m; goldenGoalSec = 54; break; }
        } else if (gk) {
          push(m, 51, s, "highlight", [], pickFallbackAttackEventText("keeper_save_react", { p1: ctx.names[gk], rVal: R(), usedSet: getUsed("keeper_save_react") }));
          push(m, 54, o, "save", [gk, penTaker], pickFallbackAttackEventText("penalty_save", { p1: ctx.names[gk], p2: penN, rVal: R(), usedSet: getUsed("penalty_save") }));
        } else {
          push(m, 54, s, "miss", [penTaker], `${penN} бьёт мимо створа со спорного пенальти — справедливость восторжествовала!`);
        }
      } else {
        push(m, 40, s, "corner", [], `Судья назначает опасный угловой у ворот ${oClubGen} после рикошета у лицевой линии.`);
        push(m, 55, s, "ref_error", [att, def], `СУДЕЙСКАЯ ОШИБКА! На повторе отчётливо видно, что мяч ушёл за лицевую именно от ${attGen} — ${quoteErr(`${oClubGen} отбирают законный удар от ворот, дав сопернику опасный стандарт.`)}`);
      }
    }
  }
  if (goldenGoalScored) {
    push(goldenGoalMin, Math.min(59, goldenGoalSec + 6), "none", "fulltime", [], `ЗОЛОТОЙ ГОЛ! Финальный свисток немедленно завершает матч: ${ctx.sides.home.name} ${score[0]}:${score[1]} ${ctx.sides.away.name}!`);
    return ev;
  }
  const lastEvMin = ev.length ? ev[ev.length - 1].min : b;
  if (breakMins.includes(b)) {
    const bNum = breakMins.indexOf(b) + 1;
    const htTxt = ctx?.isExtraTimePhase
      ? `Перерыв между таймами дополнительного времени — ${score[0]}:${score[1]}.`
      : (mf.periodsCount > 2 ? `Перерыв после ${bNum}-го тайма — ${score[0]}:${score[1]}.` : `Свисток на перерыв — ${score[0]}:${score[1]}.`);
    push(Math.max(b, lastEvMin), 59, "none", "halftime", [], htTxt);
  }
  if (b >= totalMin) push(Math.max(totalMin, lastEvMin), 59, "none", "fulltime", [], `${ctx?.isExtraTimePhase ? "Свисток об окончании дополнительного времени!" : "Финальный свисток!"} Итог встречи: ${ctx.sides.home.name} ${score[0]}:${score[1]} ${ctx.sides.away.name}.`);
  return ev;
}

function extractCanonicalMatchPayload(r: any) {
  const root = r && typeof r === "object" && !Array.isArray(r) ? r : {};
  const rawEvents = Array.isArray(r)
    ? r
    : (root.events || root.match_events || root.timeline || root.data?.events || root.match?.events || []);
  const rawState = (root.state_at_end && typeof root.state_at_end === "object" ? root.state_at_end : null)
    || (root.state && typeof root.state === "object" ? root.state : null)
    || (root.data?.state_at_end && typeof root.data.state_at_end === "object" ? root.data.state_at_end : null)
    || {};
  const chosenScenario = String(rawState.chosen_scenario ?? root.chosen_scenario ?? "").trim();
  const voiceContinuityNote = String(rawState.voice_continuity_note ?? rawState.voiceContinuityNote ?? root.voice_continuity_note ?? "").trim();
  const halftimeAdjustments = String(rawState.halftime_adjustments ?? root.halftime_adjustments ?? "").trim();
  const rawDigest = rawState.halftime_digest ?? rawState.halftime_summary ?? rawState.first_half_summary ?? root.halftime_digest ?? root.halftime_summary;
  const halftimeDigest = Array.isArray(rawDigest)
    ? rawDigest.map((x: any) => String(x || "").trim()).filter(Boolean).slice(0, 5)
    : (typeof rawDigest === "string" && rawDigest.trim()
        ? rawDigest.split(/\n+|\s*;\s*/).map((x) => x.replace(/^\d+[.)]\s*/, "").trim()).filter(Boolean).slice(0, 5)
        : []);
  const rawKm = rawState.key_moments ?? root.key_moments;
  const keyMoments = Array.isArray(rawKm)
    ? rawKm.map((x: any) => String(x || "").trim()).filter(Boolean).slice(0, 8)
    : [];
  const momentumNote = String(rawState.momentum_note ?? root.momentum_note ?? root.note ?? "").trim();
  const energySpent = rawState.energy_spent ?? rawState.fatigue_report ?? root.energy_spent ?? root.fatigue_report ?? null;
  const refereeEval = rawState.referee_eval ?? rawState.refereeEval ?? root.referee_eval ?? root.refereeEval ?? null;
  const varEval = rawState.var_eval ?? rawState.varEval ?? root.var_eval ?? root.varEval ?? null;
  const assistantsEval = rawState.assistants_eval ?? rawState.assistantsEval ?? root.assistants_eval ?? root.assistantsEval ?? null;
  const awayLogisticsEval = rawState.away_logistics_eval ?? rawState.awayLogisticsEval ?? root.away_logistics_eval ?? null;
  const stadiumEval = rawState.stadium_eval ?? rawState.stadiumEval ?? root.stadium_eval ?? root.stadiumEval ?? null;
  const interviewsPart1 = rawState.interviews_part1 ?? rawState.interviewsPart1 ?? root.interviews_part1 ?? null;
  const interviewsPost = rawState.interviews_post ?? rawState.interviewsPost ?? root.interviews_post ?? null;
  const rawRatings = rawState.ratings ?? rawState.player_ratings ?? rawState.playerRatings ?? root.ratings ?? root.player_ratings ?? root.playerRatings;
  const ratings = Array.isArray(rawRatings) ? rawRatings : null;
  const motmId = String(rawState.motmId ?? rawState.motm_id ?? root.motmId ?? root.motm_id ?? "").trim() || null;
  const motmInterview = rawState.motmInterview ?? rawState.motm_interview ?? interviewsPost?.motmInterview ?? interviewsPost?.motm_interview ?? interviewsPost?.motm ?? root.motmInterview ?? root.motm_interview ?? null;
  return {
    rawEvents: Array.isArray(rawEvents) ? rawEvents : [],
    stats: root.stats ?? root.data?.stats ?? null,
    note: momentumNote,
    stateAtEnd: {
      chosen_scenario: chosenScenario,
      voice_continuity_note: voiceContinuityNote,
      halftime_digest: halftimeDigest,
      halftime_adjustments: halftimeAdjustments,
      momentum_note: momentumNote,
      key_moments: keyMoments,
      energy_spent: energySpent,
      referee_eval: refereeEval,
      var_eval: varEval,
      assistants_eval: assistantsEval,
      away_logistics_eval: awayLogisticsEval,
      stadium_eval: stadiumEval,
      interviews_part1: interviewsPart1,
      interviews_post: interviewsPost,
      ratings,
      motmId,
      motmInterview
    }
  };
}

async function genPeriod(a, b, ctx, prev, note, depth = 0, onAtomicSuccess?: (seg: { a: number; b: number; events: any[]; note: string; fallback?: boolean; energyReport?: any; refereeReport?: any; varReport?: any; assistantsReport?: any }) => Promise<void> | void, partInfo?: { partNum: number; totalParts: number }) {
  const sys = __srvCtx.db.settings.systemPrompt || __srvCtx.SYS_DEFAULT;
  if (!__srvCtx.hasLLM()) {
    const out = { a, b, events: fakePeriod(a, b, ctx, prev), note, fallback: true };
    if (onAtomicSuccess) await onAtomicSuccess(out);
    return out;
  }
  let issues = "", lastErr = "", lastErrorObj: any = null;
  const maxAttempts = 2;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      const st = prev.length ? deriveState(prev, ctx, note) : null;
      const user = __srvCtx.buildUser(ctx, a, b, st, issues, "full", partInfo);
      if (!ctx.prompt1) ctx.prompt1 = user;
      const r = await __srvCtx.llmJSON(sys, user, { task: "match", temp: 0.9, max: 3e4 });
      const payload = extractCanonicalMatchPayload(r);
      const rawEvents = payload.rawEvents;
      const mf = ctx?.matchFormat || __srvCtx.resolveMatchFormat({});
      const totalMin = mf.totalMinutes || 90;
      const breakMins: number[] = Array.isArray(mf.breakMinutes) ? mf.breakMinutes : [45];
      const isGoldenGoalDone = !!(ctx?.isExtraTimePhase && ctx?.extraTimeRule?.goldenGoal && rawEvents.some((x) => ["goal", "own_goal"].includes(normalizeEventType(x?.type))) && rawEvents.some((x) => normalizeEventType(x?.type) === "fulltime"));
      const lastRawMin = rawEvents.reduce((mx, x) => {
        const pm = parseEventMinSec(x || {});
        return Number.isFinite(pm.min) && pm.min > mx ? pm.min : mx;
      }, a - 1);
      if (r?._repaired && b - a >= 14 && depth < 2 && !isGoldenGoalDone && lastRawMin < b - 4) {
        const usableEnd = Math.max(a + 8, Math.min(b - 1, lastRawMin));
        if (rawEvents.length >= 8 && lastRawMin >= a + 8) {
          const evsPartial = normalizeEvents(rawEvents, a, usableEnd, ctx, prev, 3, { strictLegionSub: false, lenient: true });
          const partialOut = { a, b: usableEnd, events: evsPartial, note: payload.stateAtEnd.momentum_note || note, fallback: false, energyReport: null, refereeReport: null, varReport: null, assistantsReport: null };
          if (onAtomicSuccess) await onAtomicSuccess(partialOut);
          const tailSeg = await genPeriod(usableEnd + 1, b, ctx, prev.concat(evsPartial), partialOut.note, depth + 1, onAtomicSuccess, partInfo);
          return {
            a,
            b,
            events: evsPartial.concat(tailSeg.events),
            note: tailSeg.note || partialOut.note,
            fallback: !!tailSeg.fallback,
            energyReport: tailSeg.energyReport || null,
            refereeReport: tailSeg.refereeReport || null,
            varReport: tailSeg.varReport || null,
            assistantsReport: tailSeg.assistantsReport || null
          };
        }
        throw new Error("ответ ИИ оборвался до завершения отрезка");
      }
      const evs = normalizeEvents(rawEvents, a, b, ctx, prev, 3, { strictLegionSub: false, lenient: attempt + 1 >= maxAttempts });
      if (!isGoldenGoalDone) {
        const [scH, scA] = rescore(prev.concat(evs));
        const lastEvMin = evs.length ? Math.max(b, Number(evs[evs.length - 1].min) || b) : b;
        if (breakMins.includes(b) && !evs.some((x) => x.type === "halftime")) {
          evs.push({ min: Math.max(b, lastEvMin), sec: 59, team: "none", type: "halftime", players: [], pids: [], text: `Свисток на перерыв — ${scH}:${scA}.` });
        }
        if (b >= totalMin && !evs.some((x) => x.type === "fulltime")) {
          evs.push({ min: Math.max(totalMin, lastEvMin), sec: 59, team: "none", type: "fulltime", players: [], pids: [], text: `${ctx?.isExtraTimePhase ? "Свисток об окончании дополнительного времени!" : "Финальный свисток!"} Итог: ${scH}:${scA}.` });
        }
      }
      const chosenScenario = payload.stateAtEnd.chosen_scenario;
      const halftimeAdjustments = payload.stateAtEnd.halftime_adjustments;
      const digestItems = payload.stateAtEnd.halftime_digest;
      if (chosenScenario) ctx.chosenScenario = chosenScenario;
      if (payload.stateAtEnd.voice_continuity_note) ctx.voiceContinuityNote = payload.stateAtEnd.voice_continuity_note;
      if (halftimeAdjustments) ctx.halftimeAdjustments = halftimeAdjustments;
      if (payload.stateAtEnd.key_moments.length) ctx.keyMoments = payload.stateAtEnd.key_moments;
      if (digestItems.length) {
        ctx.halftimeDigest = digestItems;
      } else if (breakMins.includes(b) && (!Array.isArray(ctx.halftimeDigest) || !ctx.halftimeDigest.length)) {
        const fbDigest = [chosenScenario, halftimeAdjustments, payload.stateAtEnd.momentum_note].filter(Boolean);
        if (fbDigest.length) ctx.halftimeDigest = fbDigest;
      }
      if (!ctx.isExtraTimePhase && a === 1) {
        const liveFix = __srvCtx.fx(ctx.fid) || {
          id: ctx.fid,
          home: ctx.sides?.home?.id,
          away: ctx.sides?.away?.id,
          date: ctx.date,
          time: ctx.time,
          comp: ctx.compId,
          neutralField: !!ctx.neutralField
        };
        saveFixtureLogisticsAiEvalFromMatch(__srvCtx.getLogisticsCtx(), liveFix, payload.stateAtEnd.away_logistics_eval, ctx.weather);
        const savedStadEval = saveFixtureStadiumAiEvalFromMatch(__srvCtx.getStadiumActCtx(), liveFix, payload.stateAtEnd.stadium_eval);
        if (savedStadEval) {
          ctx.stadiumAiEval = savedStadEval;
        }
        if (ctx.sides?.home?.id && ctx.sides?.away?.id) {
          ctx.awayLogistics = {
            home: getAwayLogisticsMatchImpact(__srvCtx.getLogisticsCtx(), liveFix, ctx.sides.home.id),
            away: getAwayLogisticsMatchImpact(__srvCtx.getLogisticsCtx(), liveFix, ctx.sides.away.id)
          };
          for (const side of ["home", "away"] as const) {
            if (ctx.awayLogistics[side]?.isAwayTravel && liveFix[side]) {
              const fatCalc = __srvCtx.computePlayerFatigue(liveFix[side], liveFix);
              if (!ctx.fatigue) ctx.fatigue = { home: {}, away: {} };
              if (!ctx.fatigue[side]) ctx.fatigue[side] = {};
              for (const pid of [...(ctx.lineup?.[side]?.starters || []), ...(ctx.lineup?.[side]?.bench || [])]) {
                ctx.fatigue[side][pid] = fatCalc.forPlayer(pid);
              }
            }
          }
        }
      }
      if (!ctx.isExtraTimePhase && payload.stateAtEnd.interviews_part1 && typeof payload.stateAtEnd.interviews_part1 === "object") {
        ctx._interviewsPart1 = {
          ...(ctx._interviewsPart1 && typeof ctx._interviewsPart1 === "object" ? ctx._interviewsPart1 : {}),
          ...payload.stateAtEnd.interviews_part1
        };
        const recapBits: string[] = [];
        for (const [labelSide, rawHt] of [
          [ctx.sides?.home?.name || "Хозяева", ctx._interviewsPart1.halftimePlayerHome],
          [ctx.sides?.away?.name || "Гости", ctx._interviewsPart1.halftimePlayerAway]
        ] as const) {
          if (rawHt && typeof rawHt === "object") {
            const pNm = String(rawHt.playerName || rawHt.name || "").trim();
            const firstAns = Array.isArray(rawHt.qa) && rawHt.qa[0]?.a ? String(rawHt.qa[0].a).trim() : String(rawHt.quote || "").trim();
            if (pNm || firstAns) recapBits.push(`${labelSide}${pNm ? ` (${pNm})` : ""}: «${firstAns.slice(0, 180)}»`);
          }
        }
        if (recapBits.length) ctx.halftimeInterviewRecap = recapBits.join(" | ");
      }
      if (payload.stateAtEnd.interviews_post && typeof payload.stateAtEnd.interviews_post === "object") {
        ctx._interviewsPart2 = {
          ...(ctx._interviewsPart2 && typeof ctx._interviewsPart2 === "object" ? ctx._interviewsPart2 : {}),
          ...payload.stateAtEnd.interviews_post
        };
      }
      if (b >= totalMin && (Array.isArray(payload.stateAtEnd.ratings) || payload.stateAtEnd.motmId || payload.stateAtEnd.motmInterview)) {
        ctx._matchRatingsData = {
          ratings: Array.isArray(payload.stateAtEnd.ratings) ? payload.stateAtEnd.ratings : [],
          motmId: payload.stateAtEnd.motmId || null,
          motmInterview: payload.stateAtEnd.motmInterview || null
        };
      }
      const normAsstEval = b >= totalMin ? __srvCtx.normalizeJudgeEvalPayload(payload.stateAtEnd.assistants_eval, { maxSummaryLen: 260 }) : null;
      if (normAsstEval) {
        ctx._assistantsEval = normAsstEval;
      }
      const rawEnergy = b >= totalMin ? payload.stateAtEnd.energy_spent : null;
      const rawRefEval = b >= totalMin ? __srvCtx.normalizeJudgeEvalPayload(payload.stateAtEnd.referee_eval) : null;
      const rawVarEval = b >= totalMin && ctx.supportsVar !== false ? __srvCtx.normalizeJudgeEvalPayload(payload.stateAtEnd.var_eval, { allowAvar: true }) : null;
      const out = { a, b, events: evs, note: payload.stateAtEnd.momentum_note || note, fallback: false, energyReport: rawEnergy, refereeReport: rawRefEval, varReport: rawVarEval, assistantsReport: normAsstEval };
      if (onAtomicSuccess) await onAtomicSuccess(out);
      return out;
    } catch (e: any) {
      lastErr = e.message;
      lastErrorObj = e;
      issues = e.message;
      if (e.noLLM || e.capped || e.authInvalid || e.daily || e.quotaExhausted || e.status === 429 || e.status === 401 || e.status === 403 || e.status === 503) {
        throw e;
      }
      if (attempt + 1 < maxAttempts) {
        await __srvCtx.sleep(1500);
      }
    }
  }
  if (b - a >= 14 && depth < 2) {
    const mid = Math.floor((a + b) / 2);
    const r1 = await genPeriod(a, mid, ctx, prev, note, depth + 1, onAtomicSuccess, partInfo);
    const r2 = await genPeriod(mid + 1, b, ctx, prev.concat(r1.events), r1.note, depth + 1, onAtomicSuccess, partInfo);
    return { a, b, events: r1.events.concat(r2.events), note: r2.note, fallback: !!(r1.fallback || r2.fallback), energyReport: r2.energyReport || r1.energyReport || null, refereeReport: r2.refereeReport || r1.refereeReport || null, varReport: r2.varReport || r1.varReport || null, assistantsReport: r2.assistantsReport || r1.assistantsReport || null };
  }
  throw Object.assign(new Error(`ИИ не вернул корректный период ${a}–${b}: ${lastErr}`), {
    status: lastErrorObj?.status,
    daily: lastErrorObj?.daily,
    authInvalid: lastErrorObj?.authInvalid,
    quotaExhausted: lastErrorObj?.quotaExhausted
  });
}

var LIGHT_SYS_ADD = `

═══ РЕЖИМ СВОДКИ МАТЧА (ПЕРЕОПРЕДЕЛЯЕТ РАЗДЕЛ 2 ПРОМТА ПРО SHOT->GOAL И РАЗДЕЛ 11) ═══
Это матч нижней лиги или медиалиги: поминутная хроника, прематч (раздел 0) и послематчевые реплики не нужны. Учитывай ВСЕ входные данные (профили, стиль и форму игроков, место в таблице, тренеров, схемы, конкретные тактические установки, тренировочный процесс, речь тренера, погоду, газон, мотивацию, целевой сценарий матча), но верни только итог одним JSON: {"events":[...],"stats":{...},"energy_spent":{...},"referee_eval":{"rating":число_2_0_10_0,"summary":"..."},"var_eval":{"rating":число_2_0_10_0,"avarRating":число_2_0_10_0,"summary":"..."},"assistants_eval":{"rating":число_2_0_10_0,"summary":"..."},"stadium_eval":{"totalAttendance":целое,"awayFans":целое,"atmosphereSummary":"..."},"note":"..."}.
events — только значимые события всего матча (по указанному во входных данных формату времени): все голы и автоголы (players: [автор, ассистент, если есть]), пенальти, жёлтые и красные карточки (включая редкие карточки тренеру/штабу через "person" + "role": "head"|"staff", "players": [] или запасному на скамейке через "players": ["Имя со скамейки"]), травмы, замены, ошибки судьи/VAR, событие fulltime в конце основного времени. Не более 30 событий, text — одна короткая строка. Поля min/sec/team/type/players/text — как в разделе 11. Никаких pass/dribble/shot/save/possession — голы указываются сразу событием "goal" или "own_goal" БЕЗ отдельного "shot".
ОБЯЗАТЕЛЬНО: строго соблюдай заданный во входных данных целевой счёт и количество голов каждой команды (НИ В КОЕМ СЛУЧАЕ не своди матчи к 1:1, если целевой счёт иной!). Передай характер и нерв именно этого матча по турнирной мотивации (битва за 1-е место/вылет, дерби, товарищеский матч), а не усреднённый шаблон.
stats — {"home":{"shots":int,"shots_on_target":int,"xg":число,"corners":int,"fouls":int,"offsides":int,"tackles":int,"possession":int},"away":{...}}. Цифры согласованы с событиями: удары в створ не меньше голов, удары не меньше ударов в створ, фолов не меньше карточек, владение двух команд в сумме 100.
energy_spent — {"Имя Фамилия":{"spent":целое_0_60,"reason":"кратко за какую работу"}} для каждого участника матча по реальной работе на поле (ВР: 3–11%, спокойный ЦЗ: 10–18%, обычный полевой: 18–28%, высокий прессинг/рывки: 30–46%, выход в конце: 3–14%).
referee_eval — {"rating":число_2_0_10_0,"summary":"одно предложение оценки работы судьи от ИИ (2.0–10.0) в этом матче"}.
var_eval — {"rating":число_2_0_10_0,"avarRating":число_2_0_10_0,"summary":"одно предложение оценки работы видеоассистентов ВАР от ИИ (если VAR включён в этом матче)"}.
assistants_eval — {"rating":число_2_0_10_0,"summary":"короткая оценка работы помощников судьи"}.
stadium_eval — живая оценка трибун и посещаемости на основе афиши, погоды, цены билетов, шоу и работы с болельщиками (без фиксированных +%).
note — одно предложение об игре, отражающее реальный ход, сценарий и итоговый счёт матча. Счёт движок считает по событиям goal/own_goal.`;

function lightRand() {
  return crypto2.randomBytes(4).readUInt32BE(0) / 4294967296;
}

function samplePoisson(lambda: number, maxVal = 6): number {
  const L = Math.exp(-__srvCtx.clamp(lambda, 0.05, 5.5));
  let k = 0;
  let p = 1;
  do {
    k++;
    p *= Math.max(1e-9, lightRand());
  } while (p > L && k <= maxVal + 1);
  return __srvCtx.clamp(k - 1, 0, maxVal);
}

function inferTacticalProfileModifiers(lineup: any) {
  const byAdmin = !!lineup?.byAdmin;
  const cleanTac = __srvCtx.sanitizeTacticalTextForSim(lineup?.tactics || "", { byAdmin });
  const cleanTr = __srvCtx.sanitizeTacticalTextForSim(lineup?.training || "", { byAdmin });
  const txt = `${cleanTac} ${cleanTr}`.toLowerCase().trim();
  const fmParts = String(lineup?.formation || "4-3-3").split("-").map((x) => Number(x)).filter((n) => Number.isFinite(n) && n > 0);
  const defLine = fmParts.length >= 2 ? fmParts[0] : 4;
  const fwdLine = fmParts.length >= 2 ? fmParts[fmParts.length - 1] : 3;

  let attackMod = 0;
  let defenseMod = 0;
  let possMod = 0;
  let tempoPush = 0;
  const labels: string[] = [];

  if (defLine >= 5) {
    defenseMod += 0.25;
    attackMod -= 0.12;
    possMod -= 2;
    tempoPush -= 0.04;
    labels.push(`плотная оборона (${defLine} защитников)`);
  } else if (defLine === 3) {
    attackMod += 0.18;
    defenseMod -= 0.12;
    tempoPush += 0.04;
  }
  if (fwdLine >= 3 && defLine <= 4) {
    attackMod += 0.12;
  }

  if (txt) {
    const highPress = /(?:высок[а-яё]*\s+прессинг|контрпрессинг|давлен[а-яё]*|душить\s+в\s+прессинг|прессингуем)/i.test(txt);
    const ultraAtt = /(?:атакующ[а-яё]*|в\s+атак[уе]|ва-банк|навал|агрессивн[а-яё]*|быстр[а-яё]*\s+гол|штурм|смело\s+впер[её]д|играем\s+первым\s+номером)/i.test(txt);
    const lowBlock = /(?:низк[а-яё]*\s+блок|автобус|от\s+оборон|глубок[а-яё]*\s+оборон|суши[тьм]|на\s+удержан|компактно\s+сзади|плотно\s+в\s+защит|беречь\s+ворота|играем\s+от\s+печки)/i.test(txt);
    const counter = /(?:контратак|вторым\s+номером|быстр[а-яё]*\s+выход|заброс[а-яё]*\s+за\s+спин|вертикальн)/i.test(txt);
    const possStyle = /(?:контрол[ья]\s+мяч|владен[а-яё]*|коротк[а-яё]*\s+пас|тики-?так|комбинацион|через\s+контроль|дорожить\s+мячом)/i.test(txt);
    const wingOrCross = /(?:фланг|навес|кросс|стандарты|углов|дальн[а-яё]*\s+удар|реализац)/i.test(txt);

    if (highPress) {
      attackMod += 0.25;
      defenseMod -= 0.14;
      possMod += 3.5;
      tempoPush += 0.08;
      labels.push("высокий прессинг");
    }
    if (ultraAtt) {
      attackMod += 0.3;
      defenseMod -= 0.22;
      possMod += 2.5;
      tempoPush += 0.1;
      labels.push("акцент на атаку");
    }
    if (lowBlock) {
      defenseMod += 0.34;
      attackMod -= 0.2;
      possMod -= 5.5;
      tempoPush -= 0.1;
      labels.push("низкий блок / игра от обороны");
    }
    if (counter) {
      attackMod += 0.12;
      possMod -= 3.5;
      labels.push("быстрые контратаки");
    }
    if (possStyle) {
      possMod += 5.5;
      attackMod += 0.1;
      labels.push("контроль мяча и пас");
    }
    if (wingOrCross) {
      attackMod += 0.14;
      labels.push("акцент на фланги/стандарты");
    }
  }
  return {
    attackMod: __srvCtx.clamp(attackMod, -0.4, 0.55),
    defenseMod: __srvCtx.clamp(defenseMod, -0.35, 0.55),
    possMod: __srvCtx.clamp(possMod, -9, 9),
    tempoPush: __srvCtx.clamp(tempoPush, -0.15, 0.18),
    summary: labels.slice(0, 2).join(", ")
  };
}

function computeLightMatchProfile(ctx: any) {
  const compId = String(ctx?.compId || "");
  let standingsRows: any[] = [];
  try {
    if (compId) standingsRows = __srvCtx.table(compId, ctx?.date) || [];
  } catch {
    standingsRows = [];
  }
  const sideMetrics = (s: "home" | "away") => {
    const tid = ctx?.sides?.[s]?.id;
    const starters: string[] = ctx?.lineup?.[s]?.starters || [];
    const ratings: number[] = [];
    const attRatings: number[] = [];
    const defRatings: number[] = [];
    let fitPen = 0;
    let fatPen = 0;
    const teamPow = __srvCtx.getTeamPowerScore(tid);
    for (const pid of starters) {
      const p = __srvCtx.player(pid);
      const mvRaw = Number(p?.marketValue || 0);
      const mvMln = mvRaw >= 1000 ? mvRaw / 1e6 : mvRaw;
      const mvBonus = mvMln > 0 ? __srvCtx.clamp(Math.log10(1 + mvMln) * 2.2, 0, 3.2) : 0;
      const safePerf = Number(p?.avgRating || (Number(p?.rating) > 0 && Number(p?.rating) <= 10.5 ? p.rating : 0));
      const perfBonus = Number(p?.matches) > 0 && safePerf > 0 ? __srvCtx.clamp((safePerf - 6.6) * 2.5, -1.5, 2.5) : 0;
      const gaBonus = Math.min(2.0, ((Number(p?.goals) || 0) * 0.25 + (Number(p?.assists) || 0) * 0.18));
      const r = teamPow + mvBonus + perfBonus + gaBonus;
      ratings.push(r);
      const pos = String(ctx?.pos?.[pid] || p?.pos || "");
      const grp = __srvCtx.GROUP[pos] || "mid";
      if (grp === "fwd" || pos === "АП") attRatings.push(r);
      else if (grp === "def" || grp === "gk") defRatings.push(r);
      const sev = ctx?.slotFit?.[pid]?.severity;
      if (sev === "critical") fitPen += 1.6;
      else if (sev === "forced") fitPen += 0.55;
      const fatLv = ctx?.fatigue?.[s]?.[pid]?.level;
      if (fatLv === "exhausted") fatPen += 1.05;
      else if (fatLv === "tired") fatPen += 0.45;
    }
    const basePow = ratings.length ? ratings.reduce((a, b) => a + b, 0) / ratings.length : teamPow;
    const attPow = attRatings.length ? attRatings.reduce((a, b) => a + b, 0) / attRatings.length : basePow;
    const defPow = defRatings.length ? defRatings.reduce((a, b) => a + b, 0) / defRatings.length : basePow;
    const row = standingsRows.find((x) => x.id === tid);
    let formBonus = 0;
    if (row && row.p >= 2) {
      const ppg = row.pts / Math.max(1, row.p);
      formBonus += __srvCtx.clamp((ppg - 1.35) * 1.4, -1.6, 1.8);
      const recent = Array.isArray(row.form) ? row.form.slice(-4) : [];
      for (const res of recent) {
        if (res === "В") formBonus += 0.25;
        else if (res === "П") formBonus -= 0.25;
      }
    }
    const coach = ctx?.coaches?.[s]?.coach;
    const coachBonus = coach?.name && !String(coach?.id || "").startsWith("none_") ? 0.2 : 0;
    const logImpact = ctx?.awayLogistics?.[s];
    const logPowerMod = logImpact?.isAwayTravel ? Number(logImpact.powerMod || 0) : 0;
    const bonusImpact = ctx?.matchBonuses?.[s];
    const bonusPowerMod = bonusImpact?.hasBonus ? Number(bonusImpact.powerMod || 0) : 0;
    const tacMod = inferTacticalProfileModifiers(ctx?.lineup?.[s]);
    const effPow = basePow - Math.min(6, fitPen * 0.65) - Math.min(5, fatPen * 0.6) + formBonus + coachBonus + logPowerMod + bonusPowerMod;
    return {
      pow: +effPow.toFixed(1),
      att: +(attPow + (bonusImpact?.attackMod || 0) * 8 + tacMod.attackMod * 6).toFixed(1),
      def: +(defPow + (bonusImpact?.defenseMod || 0) * 8 + tacMod.defenseMod * 6).toFixed(1),
      fitPen,
      fatPen,
      tacMod
    };
  };

  const mH = sideMetrics("home");
  const mA = sideMetrics("away");
  const subTierH = Number(ctx?.sides?.home?.subTier || 1);
  const subTierA = Number(ctx?.sides?.away?.subTier || 1);
  const tierEdgeH = (subTierA - subTierH) * 4.0;
  const powDiff = (mH.pow - mA.pow) + tierEdgeH;
  const attEdgeH = (mH.att - mA.def) * 0.035;
  const attEdgeA = (mA.att - mH.def) * 0.035;
  const awayMitigation = ctx?.awayLogistics?.away?.isAwayTravel ? Number(ctx.awayLogistics.away.homeEdgeMitigation || 0) : 0;
  const homeEdge = ctx?.neutralField ? 0 : __srvCtx.clamp(0.24 - awayMitigation, 0.08, 0.30);

  // Tempo & openness roll combines natural variety with coaches' tactical intentions
  const uTempo = lightRand();
  const rawTempoMod = uTempo < 0.22 ? 0.72 + lightRand() * 0.16 : uTempo > 0.78 ? 1.24 + lightRand() * 0.34 : 0.92 + lightRand() * 0.26;
  const tempoMod = __srvCtx.clamp(rawTempoMod + mH.tacMod.tempoPush + mA.tacMod.tempoPush, 0.62, 1.65);
  const tilt = (lightRand() - 0.5) * 0.38;

  const mf = ctx?.matchFormat || __srvCtx.resolveMatchFormat({});
  const durFactor = __srvCtx.clamp((mf.totalMinutes || 90) / 90, 0.15, 2.0);
  const maxLamH = Math.abs(subTierA - subTierH) >= 3 ? 3.5 : 3.1;
  const maxLamA = Math.abs(subTierA - subTierH) >= 3 ? 3.5 : 3.0;
  const baseLambdaH = __srvCtx.clamp((1.16 + powDiff * 0.08 + attEdgeH + homeEdge + tilt) * tempoMod * durFactor, 0.25, maxLamH);
  const baseLambdaA = __srvCtx.clamp((1.08 - powDiff * 0.08 + attEdgeA - (homeEdge * 0.35) - tilt) * tempoMod * durFactor, 0.2, maxLamA);

  let targetH = samplePoisson(baseLambdaH, 8);
  let targetA = samplePoisson(baseLambdaA, 8);
  // Keep blowouts >5:0 very rare and >7:0 ultra-rare, and strictly cap total goals <= 15
  if (Math.abs(targetH - targetA) > 7 && lightRand() < 0.85) {
    if (targetH > targetA) targetH = targetA + 6 + (lightRand() < 0.35 ? 1 : 0);
    else targetA = targetH + 6 + (lightRand() < 0.35 ? 1 : 0);
  } else if (Math.abs(targetH - targetA) > 5 && lightRand() < 0.55) {
    if (targetH > targetA) targetH = targetA + 4 + (lightRand() < 0.4 ? 1 : 0);
    else targetA = targetH + 4 + (lightRand() < 0.4 ? 1 : 0);
  }
  while (targetH + targetA > 15) {
    if (targetH >= targetA && targetH > 0) targetH--;
    else if (targetA > 0) targetA--;
    else break;
  }

  const tacPossDiff = mH.tacMod.possMod - mA.tacMod.possMod;
  const possH = __srvCtx.clamp(Math.round(50 + powDiff * 1.45 + tacPossDiff + (ctx?.neutralField ? 0 : 3) + (lightRand() - 0.5) * 14), 32, 68);
  const sotH = Math.max(targetH, targetH + Math.max(1, Math.round((Math.floor(lightRand() * 4) + (possH >= 50 ? 2 : 1)) * Math.sqrt(durFactor))));
  const sotA = Math.max(targetA, targetA + Math.max(1, Math.round((Math.floor(lightRand() * 4) + (possH < 50 ? 2 : 1)) * Math.sqrt(durFactor))));
  const shH = Math.max(sotH + 1, sotH + Math.max(1, Math.round((3 + Math.floor(lightRand() * 7) + Math.max(0, Math.round(mH.tacMod.attackMod * 4))) * durFactor)));
  const shA = Math.max(sotA + 1, sotA + Math.max(1, Math.round((3 + Math.floor(lightRand() * 7) + Math.max(0, Math.round(mA.tacMod.attackMod * 4))) * durFactor)));
  const xgH = +__srvCtx.clamp(targetH * 0.48 + (sotH - targetH) * 0.14 + (shH - sotH) * 0.04 + 0.12 * durFactor, Math.max(0.12, targetH * 0.35), 5.5).toFixed(2);
  const xgA = +__srvCtx.clamp(targetA * 0.48 + (sotA - targetA) * 0.14 + (shA - sotA) * 0.04 + 0.12 * durFactor, Math.max(0.12, targetA * 0.35), 5.5).toFixed(2);

  const diffGoals = targetH - targetA;
  let scenarioHint = "упорная ничья";
  if (targetH === 0 && targetA === 0) scenarioHint = "плотная тактическая борьба и безголевая ничья 0:0";
  else if (diffGoals === 0) scenarioHint = targetH >= 2 ? "результативная открытая ничья" : "ничья в равной борьбе";
  else if (diffGoals >= 3) scenarioHint = "крупная победа хозяев";
  else if (diffGoals === 2) scenarioHint = "уверенная победа хозяев";
  else if (diffGoals === 1) scenarioHint = "напряжённая победа хозяев с минимальным перевесом";
  else if (diffGoals <= -3) scenarioHint = "крупная выездная победа гостей";
  else if (diffGoals === -2) scenarioHint = "уверенная выездная победа гостей";
  else scenarioHint = "трудовая победа гостей с разницей в один мяч";

  const hName = ctx?.sides?.home?.name || "Хозяева";
  const aName = ctx?.sides?.away?.name || "Гости";
  let favoriteNote = `равные шансы, небольшое преимущество домашнего поля у «${hName}»`;
  if (ctx?.neutralField && Math.abs(powDiff) < 1.2) favoriteNote = "нейтральное поле, равные по силам соперники";
  else if (powDiff >= 2.2) favoriteNote = `«${hName}» заметный фаворит по силе состава и готовности`;
  else if (powDiff <= -2.2) favoriteNote = `«${aName}» заметный фаворит по силе состава и текущей форме`;
  else if (powDiff > 0.8) favoriteNote = `лёгкий перевес на стороне «${hName}»`;
  else if (powDiff < -0.8) favoriteNote = `лёгкий перевес на стороне «${aName}»`;

  const tacBits: string[] = [];
  if (mH.tacMod.summary) tacBits.push(`«${hName}»: ${mH.tacMod.summary}`);
  if (mA.tacMod.summary) tacBits.push(`«${aName}»: ${mA.tacMod.summary}`);

  return {
    powH: mH.pow,
    attH: mH.att,
    defH: mH.def,
    powA: mA.pow,
    attA: mA.att,
    defA: mA.def,
    targetH,
    targetA,
    possH,
    shH,
    sotH,
    xgH,
    shA,
    sotA,
    xgA,
    scenarioHint,
    favoriteNote,
    tacticalHint: tacBits.join("; ")
  };
}

function reconcileLightGoals(events: any[], rawStats: any, rawNote: string, ctx: any, prof: any) {
  let out = Array.isArray(events) ? events.map((e) => ({ ...e })) : [];
  const offPids = new Set<string>();
  const subbedInPids = new Set<string>();
  for (const e of out) {
    if (e.type === "red" && e.pids?.[0]) offPids.add(e.pids[0]);
    if (e.type === "injury" && e.pids?.[0] && (e.out_days === void 0 || e.out_days > 0)) offPids.add(e.pids[0]);
    if (e.type === "sub") {
      if (e.pids?.[1]) offPids.add(e.pids[1]);
      if (e.pids?.[0]) subbedInPids.add(e.pids[0]);
    }
  }
  const adjustSide = (side: "home" | "away", target: number) => {
    const goalIdxs: number[] = [];
    out.forEach((e, i) => {
      if ((e.type === "goal" || e.type === "own_goal") && e.team === side) goalIdxs.push(i);
    });
    if (goalIdxs.length > target) {
      const toRemove = new Set(goalIdxs.slice(target));
      out = out.filter((_, i) => !toRemove.has(i));
    } else if (goalIdxs.length < target) {
      const need = target - goalIdxs.length;
      const poolIds = [...(ctx?.lineup?.[side]?.starters || []), ...[...subbedInPids].filter((pid) => ctx?.pidSide?.[pid] === side)]
        .filter((pid) => pid && !offPids.has(pid) && ctx?.pos?.[pid] !== "ВР");
      const fallbackPool = (ctx?.lineup?.[side]?.starters || []).filter((pid: string) => ctx?.pos?.[pid] !== "ВР");
      const cands = poolIds.length ? poolIds : fallbackPool.length ? fallbackPool : (ctx?.lineup?.[side]?.starters || []);
      const weighted: string[] = [];
      for (const pid of cands) {
        const pos = String(ctx?.pos?.[pid] || "");
        const grp = __srvCtx.GROUP[pos] || "mid";
        const w = grp === "fwd" ? 5 : pos === "АП" ? 4 : grp === "mid" ? 2 : 1;
        for (let k = 0; k < w; k++) weighted.push(pid);
      }
      const pickScorer = () => (weighted.length ? weighted[Math.floor(lightRand() * weighted.length)] : cands[0]) || null;
      const mfLight = ctx?.matchFormat || __srvCtx.resolveMatchFormat({});
      const totalLightMin = mfLight.totalMinutes || 90;
      const usedMins = new Set(out.filter((e) => e.min > 0 && e.min < totalLightMin).map((e) => Number(e.min)));
      for (let g = 0; g < need; g++) {
        let min = __srvCtx.clamp(2 + Math.floor(lightRand() * Math.max(2, totalLightMin - 3)), 2, Math.max(2, totalLightMin - 1));
        for (let t = 0; t < 15 && usedMins.has(min); t++) min = __srvCtx.clamp(2 + Math.floor(lightRand() * Math.max(2, totalLightMin - 2)), 2, Math.max(2, totalLightMin - 1));
        usedMins.add(min);
        const sec = Math.floor(lightRand() * 55);
        const scorer = pickScorer();
        const assisterPool = cands.filter((pid) => pid !== scorer);
        const assister = assisterPool.length && lightRand() < 0.72 ? assisterPool[Math.floor(lightRand() * assisterPool.length)] : null;
        const pls = [scorer, assister].filter(Boolean) as string[];
        const scorerName = scorer ? ctx?.names?.[scorer] || scorer : ctx?.sides?.[side]?.name || "Игрок";
        const assistTxt = assister ? ` с передачи ${ctx?.names?.[assister] || assister}` : "";
        out.push({
          min,
          sec,
          team: side,
          type: "goal",
          players: pls.map((pid) => ctx?.names?.[pid] || pid),
          pids: pls,
          text: `ГОЛ! ${scorerName} поражает ворота соперника${assistTxt}!`
        });
      }
    }
  };

  adjustSide("home", prof.targetH);
  adjustSide("away", prof.targetA);

  if (!out.some((e) => e.type === "kickoff")) {
    out.unshift({ min: 1, sec: 0, team: "none", type: "kickoff", players: [], pids: [], text: "Стартовый свисток! Матч начался." });
  }
  out = out
    .filter((e) => e.type !== "fulltime")
    .sort((a, b) => (Number(a.min) * 60 + Number(a.sec || 0)) - (Number(b.min) * 60 + Number(b.sec || 0)));
  const mfEnd = ctx?.matchFormat || __srvCtx.resolveMatchFormat({});
  const totalEndMin = mfEnd.totalMinutes || 90;
  const firstBreakMin = mfEnd.breakMinutes?.[0] ?? 45;
  let htH = 0, htA = 0;
  for (const e of out) {
    if (e.type === "halftime") {
      e.text = `Перерыв! Счёт к перерыву ${htH}:${htA}.`;
      break;
    }
    if (Number(e.min || 0) <= firstBreakMin && (e.type === "goal" || e.type === "own_goal")) {
      if (e.team === "home") htH++;
      else if (e.team === "away") htA++;
    }
  }
  const lastMin = out.length ? Math.max(totalEndMin, Number(out[out.length - 1].min || totalEndMin)) : totalEndMin;
  out.push({ min: lastMin, sec: 59, team: "none", type: "fulltime", players: [], pids: [], text: `Финальный свисток! Итоговый счёт ${prof.targetH}:${prof.targetA}.` });

  const stats = rawStats && typeof rawStats === "object" ? { ...rawStats } : {
    home: { shots: prof.shH, shots_on_target: prof.sotH, xg: prof.xgH, corners: 4 + Math.floor(lightRand() * 4), fouls: 10 + Math.floor(lightRand() * 6), offsides: Math.floor(lightRand() * 3), tackles: 12 + Math.floor(lightRand() * 8), possession: prof.possH },
    away: { shots: prof.shA, shots_on_target: prof.sotA, xg: prof.xgA, corners: 3 + Math.floor(lightRand() * 4), fouls: 10 + Math.floor(lightRand() * 6), offsides: Math.floor(lightRand() * 3), tackles: 12 + Math.floor(lightRand() * 8), possession: 100 - prof.possH }
  };
  for (const [side, tg, defSot, defSh, defXg] of [
    ["home", prof.targetH, prof.sotH, prof.shH, prof.xgH],
    ["away", prof.targetA, prof.sotA, prof.shA, prof.xgA]
  ] as const) {
    const stSide = { ...(stats[side] || {}) };
    stSide.shots_on_target = Math.max(tg, Number.isFinite(+stSide.shots_on_target) ? Math.round(+stSide.shots_on_target) : defSot);
    stSide.shots = Math.max(stSide.shots_on_target, Number.isFinite(+stSide.shots) ? Math.round(+stSide.shots) : defSh);
    if (!Number.isFinite(+stSide.xg)) stSide.xg = defXg;
    stats[side] = stSide;
  }
  const hName = ctx?.sides?.home?.name || "Хозяева";
  const aName = ctx?.sides?.away?.name || "Гости";
  const note = rawNote && !/\b1\s*:\s*1\b/.test(rawNote)
    ? rawNote
    : `${hName} — ${aName} ${prof.targetH}:${prof.targetA}: ${prof.scenarioHint}.`;
  return { events: out, stats, note };
}

function buildExtraTimePeriods(regTotalMin: number, tieRule: ReturnType<typeof __srvCtx.resolveMatchTieBreakerRule>): Array<[number, number]> {
  const ep = tieRule.extraPeriodsCount === 1 ? 1 : 2;
  const epm = __srvCtx.clamp(Math.round(tieRule.extraPeriodMinutes || 15), 3, 30);
  if (ep === 1) return [[regTotalMin + 1, regTotalMin + epm]];
  return [
    [regTotalMin + 1, regTotalMin + epm],
    [regTotalMin + epm + 1, regTotalMin + epm * 2]
  ];
}

function buildExtraTimeContext(ctx: any, tieRule: ReturnType<typeof __srvCtx.resolveMatchTieBreakerRule>, regTotalMin: number) {
  const ep = tieRule.extraPeriodsCount === 1 ? 1 : 2;
  const epm = __srvCtx.clamp(Math.round(tieRule.extraPeriodMinutes || 15), 3, 30);
  const etTotal = ep * epm;
  const periodStarts = ep === 2 ? [regTotalMin + 1, regTotalMin + epm + 1] : [regTotalMin + 1];
  const breakMinutes = ep === 2 ? [regTotalMin + epm] : [];
  return {
    ...ctx,
    isExtraTimePhase: true,
    regularTotalMinutes: regTotalMin,
    extraTimeRule: tieRule,
    tieBreakerRule: tieRule,
    matchFormat: {
      mode: `et_${ep}x${epm}`,
      periodsCount: ep,
      periodMinutes: epm,
      totalMinutes: regTotalMin + etTotal,
      periodStarts,
      breakMinutes,
      isCustom: true,
      label: `Доп. время ${tieRule.extraFormatLabel}`,
      promptSummary: `Дополнительное время ${tieRule.extraFormatLabel}${tieRule.goldenGoal ? " (правило золотого гола)" : ""}`
    }
  };
}

function prepareEventsForExtraTime(events: any[], regTotalMin: number, tieRule: ReturnType<typeof __srvCtx.resolveMatchTieBreakerRule>) {
  const copy = [...(events || [])];
  const ftIdx = copy.findIndex((x) => x.type === "fulltime");
  const breakEv = {
    min: ftIdx >= 0 ? Math.max(regTotalMin, Number(copy[ftIdx]?.min) || regTotalMin) : regTotalMin,
    sec: 59,
    team: "none",
    type: "halftime",
    isExtraTimeBreak: true,
    players: [],
    pids: [],
    text: `Основное время завершено вничью — впереди дополнительное время (${tieRule.extraFormatLabel}${tieRule.goldenGoal ? ", правило золотого гола" : ""}).`
  };
  if (ftIdx >= 0) {
    return [...copy.slice(0, ftIdx), breakEv];
  }
  return [...copy, breakEv];
}

async function genLight(ctx) {
  const mf = ctx?.matchFormat || __srvCtx.resolveMatchFormat({});
  const totalMin = mf.totalMinutes || 90;
  const tieRule = ctx.tieBreakerRule || __srvCtx.resolveMatchTieBreakerRule({ comp: ctx.compId, intraSquad: ctx.intraSquad, friendlyConditions: ctx.friendlyConditions });
  const runEtAfterLight = async (baseRes: { events: any[]; stats: any; note: string; energyReport: any; refereeReport: any; varReport?: any; fallback?: boolean }) => {
    const [regH, regA] = rescore(baseRes.events);
    if (regH !== regA || !tieRule.hasExtraTime) return baseRes;
    let combinedEvents = prepareEventsForExtraTime(baseRes.events, totalMin, tieRule);
    const etCtx = buildExtraTimeContext(ctx, tieRule, totalMin);
    const etPeriods = buildExtraTimePeriods(totalMin, tieRule);
    const preEtLen = combinedEvents.length;
    ctx.playedExtraTime = true;
    ctx.regularTotalMinutes = totalMin;
    ctx.extraTotalMinutes = tieRule.extraTotalMinutes;
    let outNote = baseRes.note;
    let outEnergy = baseRes.energyReport;
    let outRefEval = baseRes.refereeReport;
    let outVarEval = baseRes.varReport || null;
    let outFallback = !!baseRes.fallback;
    for (const [etA, etB] of etPeriods) {
      const seg = await genPeriod(etA, etB, etCtx, combinedEvents, outNote, 0);
      combinedEvents = combinedEvents.concat(seg.events);
      outNote = seg.note || outNote;
      if (seg.energyReport) outEnergy = seg.energyReport;
      if (seg.refereeReport) outRefEval = seg.refereeReport;
      if (seg.varReport) outVarEval = seg.varReport;
      outFallback = outFallback || !!seg.fallback;
      if (tieRule.goldenGoal && combinedEvents.slice(preEtLen).some((x) => x.type === "goal" || x.type === "own_goal")) {
        break;
      }
    }
    if (![...combinedEvents].reverse().some((x) => x.type === "fulltime")) {
      const lastM = combinedEvents.length ? Number(combinedEvents[combinedEvents.length - 1].min) || (totalMin + tieRule.extraTotalMinutes) : (totalMin + tieRule.extraTotalMinutes);
      combinedEvents.push({ min: Math.max(totalMin + tieRule.extraTotalMinutes, lastM), sec: 59, team: "none", type: "fulltime", players: [], pids: [], text: "Свисток об окончании дополнительного времени!" });
    }
    return { events: combinedEvents, stats: baseRes.stats, note: outNote, energyReport: outEnergy, refereeReport: outRefEval, varReport: outVarEval, fallback: outFallback };
  };
  if (!__srvCtx.hasLLM()) {
    return runEtAfterLight({ events: fakePeriod(1, totalMin, ctx, []), stats: null, note: "", energyReport: null, refereeReport: null, varReport: null, fallback: true });
  }
  const prof = computeLightMatchProfile(ctx);
  ctx.lightProfile = prof;
  const sys = (__srvCtx.db.settings.systemPrompt || __srvCtx.SYS_DEFAULT) + LIGHT_SYS_ADD;
  let issues = "", lastErr = "", lastErrorObj: any = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const user = __srvCtx.buildUser(ctx, 1, totalMin, null, issues, "light") + "\n\nВерни сводку в режиме сводки: JSON {events, stats, energy_spent, referee_eval, var_eval, stadium_eval, note}.";
      if (!ctx.prompt1) ctx.prompt1 = user;
      const r = await __srvCtx.llmJSON(sys, user, { task: "match-light", temp: 0.9, max: 16e3 });
      const payload = extractCanonicalMatchPayload(r);
      const liveFixLight = __srvCtx.fx(ctx.fid) || {
        id: ctx.fid,
        home: ctx.sides?.home?.id,
        away: ctx.sides?.away?.id,
        date: ctx.date,
        time: ctx.time,
        comp: ctx.compId,
        neutralField: !!ctx.neutralField
      };
      const savedStadLight = saveFixtureStadiumAiEvalFromMatch(__srvCtx.getStadiumActCtx(), liveFixLight, payload.stateAtEnd.stadium_eval);
      if (savedStadLight) ctx.stadiumAiEval = savedStadLight;
      const rawEvents = payload.rawEvents;
      let events = normalizeEvents(rawEvents, 1, totalMin, ctx, [], 0, { strictLegionSub: attempt === 0 });
      let stats = payload.stats || null;
      let note = payload.note || "";
      const [gotH, gotA] = rescore(events);
      if (gotH !== prof.targetH || gotA !== prof.targetA) {
        if (attempt === 0) {
          throw new Error(`Счёт по событиям goal/own_goal получился ${gotH}:${gotA}, а по сценарию матча должен быть ровно ${prof.targetH}:${prof.targetA}`);
        }
        const fixed = reconcileLightGoals(events, stats, note, ctx, prof);
        events = fixed.events;
        stats = fixed.stats;
        note = fixed.note;
      }
      const rawEnergy = payload.stateAtEnd.energy_spent;
      const rawRefEval = __srvCtx.normalizeJudgeEvalPayload(payload.stateAtEnd.referee_eval);
      const rawVarEval = ctx.supportsVar !== false ? __srvCtx.normalizeJudgeEvalPayload(payload.stateAtEnd.var_eval, { allowAvar: true }) : null;
      const normAsstLight = __srvCtx.normalizeJudgeEvalPayload(payload.stateAtEnd.assistants_eval, { maxSummaryLen: 260 });
      if (normAsstLight) ctx._assistantsEval = normAsstLight;
      return await runEtAfterLight({ events, stats, note, energyReport: rawEnergy, refereeReport: rawRefEval, varReport: rawVarEval });
    } catch (e: any) {
      lastErr = e.message;
      lastErrorObj = e;
      issues = e.message;
      if (e.noLLM || e.capped || e.authInvalid || e.daily || e.quotaExhausted || e.status === 429 || e.status === 401 || e.status === 403) {
        throw e;
      }
    }
  }
  throw Object.assign(new Error(`ИИ не вернул сводку матча: ${lastErr}`), {
    status: lastErrorObj?.status,
    daily: lastErrorObj?.daily,
    authInvalid: lastErrorObj?.authInvalid,
    quotaExhausted: lastErrorObj?.quotaExhausted
  });
}

function applyLightStats(st, ls, ctx) {
  if (!ls) return;
  const n = (v, lo, hi) => Number.isFinite(+v) && v !== null && v !== "" ? __srvCtx.clamp(Math.round(+v), lo, hi) : null;
  for (const s of ["home", "away"]) {
    const o = ls[s];
    if (!o) continue;
    const T = st.teams[s];
    const sot = n(o.shots_on_target, 0, 30), sh = n(o.shots, 0, 40);
    if (sot !== null) T.sot = Math.max(sot, T.g);
    T.sh = Math.max(sh !== null ? sh : T.sh, T.sot);
    const xg = +o.xg;
    if (Number.isFinite(xg)) T.xg = +__srvCtx.clamp(xg, 0, 6).toFixed(2);
    const co = n(o.corners, 0, 25);
    if (co !== null) T.co = co;
    const fo = n(o.fouls, 0, 40);
    if (fo !== null) T.fo = Math.max(fo, T.yc + T.rc);
    const of = n(o.offsides, 0, 15);
    if (of !== null) T.off = of;
    const tk = n(o.tackles, 0, 50);
    if (tk !== null) T.tk = tk;
  }
  for (const s of ["home", "away"]) {
    const o = s === "home" ? "away" : "home";
    st.teams[s].sv = Math.max(0, st.teams[o].sot - st.teams[o].g);
    const gk = Object.keys(st.players).find((pid) => ctx.pidSide[pid] === s && ctx.pos[pid] === "\u0412\u0420" && ctx.lineup[s].starters.includes(pid));
    if (gk) st.players[gk].sv = st.teams[s].sv;
  }
  const ph = n(ls.home?.possession, 25, 75);
  if (ph !== null) st.poss = [ph, 100 - ph];
}

function applyMatchEnergyToStats(st, m, f) {
  if (!st || !st.players) return;
  const ctx = m?.ctx || {};
  const events = Array.isArray(m?.events) ? m.events : [];
  const rawReport = m?.energyReport || m?.energy_spent || null;
  const aiByPid = new Map<string, { spent: number; reason: string }>();
  if (rawReport && ctx?.names) {
    const idx = indexNames(ctx);
    const activeIdx = idx.filter((x) => (st.players[x.pid]?.min || 0) > 0);
    const ingestEntry = (nameOrPid: string, val: any, sideHint: string | null = null) => {
      if (val == null) return;
      const cleaned = String(nameOrPid || "").replace(/\s*\([^)]*\)\s*$/, "").trim();
      let pid: string | null = st.players[nameOrPid]
        ? nameOrPid
        : resolve(activeIdx, nameOrPid, sideHint) ||
          (cleaned && cleaned !== nameOrPid ? resolve(activeIdx, cleaned, sideHint) : null) ||
          resolve(idx, nameOrPid, sideHint) ||
          (cleaned && cleaned !== nameOrPid ? resolve(idx, cleaned, sideHint) : null);
      if (!pid) return;
      const rawNum = typeof val === "number" || typeof val === "string"
        ? Number(val)
        : Number(val?.spent ?? val?.energySpent ?? val?.energy_spent ?? val?.fatigue ?? (val?.remaining !== void 0 ? 100 - Number(val.remaining) : NaN));
      if (!Number.isFinite(rawNum)) return;
      const reason = typeof val === "object" && val !== null
        ? String(val.reason || val.work || val.note || val.comment || "").trim().slice(0, 140)
        : "";
      aiByPid.set(pid, { spent: rawNum, reason });
    };
    if (Array.isArray(rawReport)) {
      for (const item of rawReport) {
        if (!item) continue;
        ingestEntry(String(item.pid || item.id || item.player || item.name || ""), item, item.side || null);
      }
    } else if (typeof rawReport === "object") {
      if (rawReport.home && typeof rawReport.home === "object" && !Array.isArray(rawReport.home)) {
        for (const [k, v] of Object.entries(rawReport.home)) ingestEntry(k, v, "home");
      }
      if (rawReport.away && typeof rawReport.away === "object" && !Array.isArray(rawReport.away)) {
        for (const [k, v] of Object.entries(rawReport.away)) ingestEntry(k, v, "away");
      }
      for (const [k, v] of Object.entries(rawReport)) {
        if (k === "home" || k === "away") continue;
        ingestEntry(k, v, null);
      }
    }
  }
  const actMap: Record<string, { passes: number; dribbles: number; tackles: number; duels: number; shots: number; saves: number; fouls: number }> = {};
  for (const e of events) {
    const p0 = e?.pids?.[0];
    if (!p0) continue;
    const rec = actMap[p0] ||= { passes: 0, dribbles: 0, tackles: 0, duels: 0, shots: 0, saves: 0, fouls: 0 };
    if (e.type === "pass") rec.passes++;
    else if (e.type === "dribble") rec.dribbles++;
    else if (e.type === "tackle") rec.tackles++;
    else if (e.type === "duel") rec.duels++;
    else if (e.type === "shot" || e.type === "goal") rec.shots++;
    else if (e.type === "save") rec.saves++;
    else if (e.type === "foul") rec.fouls++;
  }
  const wd = f?.weatherDetails || {};
  const temp = Number(wd?.temp);
  const weatherMod = (Number.isFinite(temp) && temp >= 27 ? 3 : 0) + (wd?.pitch === "heavy" || wd?.condition === "rain" || wd?.condition === "snow" ? 2.5 : 0);
  const schedMin = Math.max(5, Number(ctx?.matchFormat?.totalMinutes || __srvCtx.resolveMatchFormat(f).totalMinutes || 90));
  for (const [pid, ps] of Object.entries(st.players) as any[]) {
    if (!ps || !(ps.min > 0)) continue;
    const pos = String(ctx?.pos?.[pid] || __srvCtx.player(pid)?.pos || "").trim();
    const isGk = pos === "ВР";
    const mins = Math.max(1, Math.round(ps.min));
    const minFrac = __srvCtx.clamp(mins / schedMin, 0.08, 1.25);
    const ai = aiByPid.get(pid);
    if (ai) {
      const maxCap = isGk ? 18 : mins <= 25 ? 24 : mins <= 55 ? 40 : 58;
      const minCap = isGk ? 2 : mins <= 20 ? 2 : 5;
      ps.energySpent = __srvCtx.clamp(Math.round(ai.spent), minCap, maxCap);
      ps.energyReason = ai.reason || (isGk ? "оценка ИИ: вратарская нагрузка" : "оценка ИИ по объёму работы в матче");
      ps.energySource = "ai";
      continue;
    }
    if (isGk) {
      const sv = Number(ps.sv || actMap[pid]?.saves || 0);
      const gkActs = (actMap[pid]?.passes || 0) * 0.15;
      ps.energySpent = __srvCtx.clamp(Math.round((4 + sv * 0.65 + gkActs) * Math.min(1.1, Math.max(0.25, minFrac))), 2, 15);
      ps.energyReason = sv >= 5 ? `активная игра в воротах (${sv} сейвов)` : "спокойная игра в воротах";
      ps.energySource = "events";
      continue;
    }
    const act = actMap[pid] || { passes: 0, dribbles: 0, tackles: 0, duels: 0, shots: 0, saves: 0, fouls: 0 };
    const baseByPos = pos === "ЦЗ" ? 13.5 : pos === "ЛЗ" || pos === "ПЗ" || pos === "ОП" ? 17 : pos === "ЦП" || pos === "АП" ? 18 : 17;
    const work = act.tackles * 1.0 + act.duels * 0.8 + act.dribbles * 0.85 + act.shots * 0.65 + act.fouls * 0.55 + act.passes * 0.25 + (Number(ps.tk || 0) * 0.4);
    const rawSpent = (baseByPos + work + weatherMod) * minFrac;
    ps.energySpent = __srvCtx.clamp(Math.round(rawSpent), mins <= 20 ? 2 : 6, 48);
    ps.energyReason = ps.energySpent >= 30 ? "высокая беговая нагрузка и борьба" : ps.energySpent <= 16 ? "экономная игра без лишних рывков" : "средний объём работы";
    ps.energySource = "events";
  }
}

function shotMapHash(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967295;
}

function inferShotSpatialData(params: {
  shotEv: any;
  outcomeEv: any;
  outcome: "goal" | "save" | "post" | "miss" | "blocked";
  idx: number;
  min: number;
  sec: number;
  attSide: "home" | "away";
  xg: number;
  isPenalty: boolean;
  isFreekick: boolean;
}) {
  const { shotEv, outcomeEv, outcome, idx, min, sec, attSide, xg, isPenalty, isFreekick } = params;
  const sTxt = String(shotEv?.text || "").trim();
  const oTxt = String(outcomeEv?.text || "").trim();
  const combined = `${sTxt} ${oTxt}`.toLowerCase();
  const h1 = shotMapHash(`${idx}:${min}:${sec}:${attSide}:p1:${combined.slice(0, 48)}`);
  const h2 = shotMapHash(`${idx}:${min}:${sec}:${attSide}:p2:${outcome}`);
  const h3 = shotMapHash(`${idx}:${min}:${sec}:${attSide}:g1:${oTxt.slice(0, 48)}`);
  const h4 = shotMapHash(`${idx}:${min}:${sec}:${attSide}:g2:${sTxt.slice(0, 48)}`);

  const rawShotZone = String(outcomeEv?.shot_zone || shotEv?.shot_zone || "").trim().toLowerCase();
  const rawGoalTarget = String(outcomeEv?.goal_target || shotEv?.goal_target || "").trim().toLowerCase();

  let pitchZone = rawShotZone;
  let pitchZoneLabel = "Штрафная";
  let pitchX = 50;
  let pitchY = 20;

  const hasLeft = /слева|левого\s+фланга|левый\s+край|левом\s+фланге|левый\s+полуфланг|с\s+левой\s+стороны|левого\s+угла/i.test(combined);
  const hasRight = /справа|правого\s+фланга|правый\s+край|правом\s+фланге|правый\s+полуфланг|с\s+правой\s+стороны|правого\s+угла/i.test(combined);
  const sideHint: "left" | "right" | "center" = hasLeft && !hasRight ? "left" : hasRight && !hasLeft ? "right" : "center";

  const isTextPenalty = isPenalty || /пенальт|11-?метров|одиннадцатиметров|с\s+точки\b/i.test(combined);
  const isTextFreekick = !isTextPenalty && (isFreekick || /со\s+штрафн|прямым\s+ударом\s+со\s+штрафн|стандарта\s+пробил|стенк/i.test(combined));
  const isSixYard = /вратарск|в\s+упор|с\s+пары\s+метров|с\s+метра|с\s+двух\s+метров|на\s+линии\s+вратарской|пустые\s+ворота|замкнул\s+прострел|добиван/i.test(combined) || (!isTextPenalty && xg >= 0.45);
  const isOutside = /из-?за\s+штрафн|из-?за\s+пределов\s+штрафн|издали|дальн(?:им|ий)|с\s+дистанции|с\s+2[2-9]\s*м|с\s+3[0-5]\s*м|из-?за\s+дуги|из-?за\s+линии\s+штрафн/i.test(combined) || (!isTextPenalty && !isSixYard && xg <= 0.065 && !/в\s+штрафн|головой/i.test(combined));
  const isSharpAngle = /острого\s+угла|с\s+угла\s+вратарской|лицевой\s+линии/i.test(combined);
  const isBoxEdge = /линии\s+штрафной|с\s+дуги\s+штрафной|полукруга|радиуса\s+штрафной/i.test(combined);
  const isHeader = /головой|со\s+второго\s+этажа|навес/i.test(combined);

  if (!pitchZone) {
    if (isTextPenalty) pitchZone = "penalty";
    else if (isTextFreekick) pitchZone = "freekick";
    else if (isSixYard) pitchZone = "six_yard";
    else if (isOutside) pitchZone = sideHint === "left" ? "outside_left" : sideHint === "right" ? "outside_right" : "outside_center";
    else if (sideHint === "left") pitchZone = "box_left";
    else if (sideHint === "right") pitchZone = "box_right";
    else pitchZone = "box_center";
  }

  switch (pitchZone) {
    case "penalty":
      pitchX = +(49.4 + h1 * 1.2).toFixed(1);
      pitchY = 21.0;
      pitchZoneLabel = "Пенальти (11 м)";
      break;
    case "freekick":
      pitchX = +(sideHint === "left" ? 24 + h1 * 14 : sideHint === "right" ? 62 + h1 * 14 : 37 + h1 * 26).toFixed(1);
      pitchY = +(35 + h2 * 16).toFixed(1);
      pitchZoneLabel = "Штрафной удар";
      break;
    case "six_yard":
      pitchX = +(sideHint === "left" ? 37 + h1 * 6 : sideHint === "right" ? 57 + h1 * 6 : 41 + h1 * 18).toFixed(1);
      pitchY = +(4.2 + h2 * 5.8).toFixed(1);
      pitchZoneLabel = "Вратарская";
      break;
    case "outside_left":
      pitchX = +(19 + h1 * 17).toFixed(1);
      pitchY = +(34 + h2 * 20).toFixed(1);
      pitchZoneLabel = "Дальний удар (левый полуфланг)";
      break;
    case "outside_right":
      pitchX = +(64 + h1 * 17).toFixed(1);
      pitchY = +(34 + h2 * 20).toFixed(1);
      pitchZoneLabel = "Дальний удар (правый полуфланг)";
      break;
    case "outside_center":
      pitchX = +(36 + h1 * 28).toFixed(1);
      pitchY = +(34 + h2 * 21).toFixed(1);
      pitchZoneLabel = "Дальний удар (центр)";
      break;
    case "box_left":
      if (isSharpAngle) {
        pitchX = +(22 + h1 * 9).toFixed(1);
        pitchY = +(8 + h2 * 10).toFixed(1);
        pitchZoneLabel = "Острый угол слева";
      } else {
        pitchX = +(24 + h1 * 14).toFixed(1);
        pitchY = +(12 + h2 * 15).toFixed(1);
        pitchZoneLabel = "Штрафная (левый край)";
      }
      break;
    case "box_right":
      if (isSharpAngle) {
        pitchX = +(69 + h1 * 9).toFixed(1);
        pitchY = +(8 + h2 * 10).toFixed(1);
        pitchZoneLabel = "Острый угол справа";
      } else {
        pitchX = +(62 + h1 * 14).toFixed(1);
        pitchY = +(12 + h2 * 15).toFixed(1);
        pitchZoneLabel = "Штрафная (правый край)";
      }
      break;
    default:
      if (isBoxEdge) {
        pitchX = +(sideHint === "left" ? 34 + h1 * 8 : sideHint === "right" ? 58 + h1 * 8 : 39 + h1 * 22).toFixed(1);
        pitchY = +(27.5 + h2 * 4.5).toFixed(1);
        pitchZoneLabel = "Линия штрафной";
      } else if (isSharpAngle) {
        const goLeft = sideHint === "left" || (sideHint === "center" && h1 < 0.5);
        pitchX = +(goLeft ? 23 + h1 * 8 : 69 + h1 * 8).toFixed(1);
        pitchY = +(8 + h2 * 10).toFixed(1);
        pitchZoneLabel = goLeft ? "Острый угол слева" : "Острый угол справа";
      } else {
        pitchX = +(37 + h1 * 26).toFixed(1);
        pitchY = +(isHeader ? 9.5 + h2 * 9.5 : 12 + h2 * 15).toFixed(1);
        pitchZoneLabel = isHeader ? "Штрафная (головой)" : "Центр штрафной";
      }
      break;
  }

  // Goal frame coordinate space (0..100 x 0..100):
  // Left post X=18, Right post X=82, Crossbar Y=24, Goal line Y=82
  let goalTarget = rawGoalTarget;
  let goalX = 50;
  let goalY = 54;
  let goalZoneLabel = "По центру";

  const txtLeft = /влев|лев(?:ый|ую|ой|ом)\s+(?:угол|девят|нижн|штанг|от\s+ворот)|мимо\s+левой/i.test(combined);
  const txtRight = /вправ|прав(?:ый|ую|ой|ом)\s+(?:угол|девят|нижн|штанг|от\s+ворот)|мимо\s+правой/i.test(combined);
  const txtNear = /ближн(?:ий|юю|ем)\s+(?:угол|девят|штанг)/i.test(combined);
  const txtFar = /дальн(?:ий|юю|ем)\s+(?:угол|девят|штанг)/i.test(combined);
  const txtTop = /девятк|верхн(?:ий|юю|ем)|под\s+перекладин|под\s+самую\s+планк|верхом/i.test(combined);
  const txtLow = /нижн(?:ий|юю|ем)|низом|шест[её]рк|в\s+притир|под\s+штанг|у\s+земли|по\s+газону/i.test(combined);
  const txtCenter = /по\s+центру|прямо\s+в\s+(?:вратар|кипер|руки|корпус|грудь)|во\s+вратаря/i.test(combined);
  const isHeroicSaveText = /м[её]ртв|невероятн|сумасшедш|фантаст|кончиками\s+пальц|вытянул|из\s+девят|под\s+самую\s+перекладин|в\s+красивом\s+прыж|в\s+отчаянном\s+броск|шпагат/i.test(combined);
  const isRoutineSaveText = /уверенно\s+(?:забрал|выбирает|фиксир)|спокойно\s+(?:поймал|гасит|ловит|накры)|в\s+руки|в\s+перчатк|намертво|без\s+отскок|накрыл\s+(?:мяч|на\s+грудь)|накрывает\s+(?:на\s+грудь|телом)|фиксирует|в\s+корпус|прямо\s+во\s+вратаря|по\s+центру|кулаками\s+вынос/i.test(combined);

  let tgtSide: "left" | "right" | "center" = "center";
  if (txtLeft && !txtRight) tgtSide = "left";
  else if (txtRight && !txtLeft) tgtSide = "right";
  else if (txtNear) tgtSide = pitchX < 46 ? "left" : pitchX > 54 ? "right" : (h3 < 0.5 ? "left" : "right");
  else if (txtFar) tgtSide = pitchX < 46 ? "right" : pitchX > 54 ? "left" : (h3 < 0.5 ? "right" : "left");

  if (outcome === "blocked") {
    goalX = +(36 + h3 * 28).toFixed(1);
    goalY = +(58 + h4 * 18).toFixed(1);
    goalZoneLabel = "Заблокирован до створа";
  } else if (outcome === "miss") {
    const isOver = rawGoalTarget === "over" || /выше\s+(?:ворот|перекладин)|над\s+перекладин|на\s+трибун|свечой|перебросил\s+ворота/i.test(combined);
    if (rawGoalTarget === "wide_left" || (!isOver && txtLeft)) {
      goalTarget = "wide_left";
      goalX = +(6 + h3 * 8.5).toFixed(1);
      goalY = +(24 + h4 * 52).toFixed(1);
      goalZoneLabel = "Мимо (влево)";
    } else if (rawGoalTarget === "wide_right" || (!isOver && txtRight)) {
      goalTarget = "wide_right";
      goalX = +(85.5 + h3 * 8.5).toFixed(1);
      goalY = +(24 + h4 * 52).toFixed(1);
      goalZoneLabel = "Мимо (вправо)";
    } else if (isOver || h3 < 0.44) {
      goalTarget = "over";
      goalX = +(22 + h4 * 56).toFixed(1);
      goalY = +(6 + h3 * 13).toFixed(1);
      goalZoneLabel = "Выше ворот";
    } else if (h3 < 0.72) {
      goalTarget = "wide_left";
      goalX = +(7 + h4 * 7.5).toFixed(1);
      goalY = +(25 + h3 * 50).toFixed(1);
      goalZoneLabel = "Мимо (влево)";
    } else {
      goalTarget = "wide_right";
      goalX = +(85.5 + h4 * 7.5).toFixed(1);
      goalY = +(25 + h3 * 50).toFixed(1);
      goalZoneLabel = "Мимо (вправо)";
    }
  } else if (outcome === "post") {
    const isCross = rawGoalTarget === "crossbar" || /перекладин|верхнюю\s+планк/i.test(combined);
    const isCornerFrame = /крестовин/i.test(combined);
    if (isCornerFrame) {
      const leftCorner = tgtSide === "left" || (tgtSide === "center" && h3 < 0.5);
      goalTarget = leftCorner ? "post_left" : "post_right";
      goalX = leftCorner ? 18.5 : 81.5;
      goalY = 24.5;
      goalZoneLabel = leftCorner ? "Левая крестовина" : "Правая крестовина";
    } else if (isCross) {
      goalTarget = "crossbar";
      goalX = +(25 + h3 * 50).toFixed(1);
      goalY = 24.0;
      goalZoneLabel = "Перекладина";
    } else if (rawGoalTarget === "post_left" || tgtSide === "left" || (tgtSide === "center" && rawGoalTarget !== "post_right" && h3 < 0.5)) {
      goalTarget = "post_left";
      goalX = 18.0;
      goalY = +(29 + h4 * 46).toFixed(1);
      goalZoneLabel = "Левая штанга";
    } else {
      goalTarget = "post_right";
      goalX = 82.0;
      goalY = +(29 + h4 * 46).toFixed(1);
      goalZoneLabel = "Правая штанга";
    }
  } else {
    // Goal or Save: inside goal mouth X: 19.5..80.5, Y: 26..80
    if (!goalTarget) {
      let sideSlot: "left" | "center" | "right" = tgtSide;
      if (sideSlot === "center" && !txtCenter) {
        if (outcome === "save") {
          if (isRoutineSaveText) sideSlot = "center";
          else if (isHeroicSaveText || h3 < 0.72) sideSlot = h3 < 0.36 ? "left" : "right";
          else sideSlot = "center";
        } else {
          // Goal without explicit direction tends to corners realistically
          sideSlot = h3 < 0.42 ? "left" : h3 < 0.84 ? "right" : "center";
        }
      }
      let heightSlot: "top" | "mid" | "low" = txtTop ? "top" : txtLow ? "low" : "mid";
      if (!txtTop && !txtLow) {
        if (outcome === "save") {
          if (isHeroicSaveText) heightSlot = h4 < 0.62 ? "top" : "low";
          else if (isRoutineSaveText) heightSlot = "mid";
          else heightSlot = h4 < 0.32 ? "top" : h4 < 0.68 ? "low" : "mid";
        } else {
          heightSlot = h4 < 0.34 ? "top" : h4 < 0.78 ? "low" : "mid";
        }
      }
      goalTarget = `${heightSlot}_${sideSlot}`;
    }

    const [vKey, hKey] = goalTarget.includes("_") ? goalTarget.split("_") : ["mid", "center"];
    if (hKey === "left") goalX = +(20.5 + h3 * 12).toFixed(1);
    else if (hKey === "right") goalX = +(67.5 + h3 * 12).toFixed(1);
    else goalX = +(41 + h3 * 18).toFixed(1);

    if (vKey === "top") goalY = +(26.5 + h4 * 12).toFixed(1);
    else if (vKey === "low") goalY = +(65 + h4 * 14).toFixed(1);
    else goalY = +(43 + h4 * 17).toFixed(1);

    const zMap: Record<string, string> = {
      top_left: "Левая девятка",
      top_center: "Под перекладину",
      top_right: "Правая девятка",
      mid_left: "Левый угол",
      mid_center: "По центру ворот",
      mid_right: "Правый угол",
      low_left: "Левый нижний угол",
      low_center: "По центру низом",
      low_right: "Правый нижний угол"
    };
    goalZoneLabel = zMap[goalTarget] || "В створ ворот";
  }

  // Post-shot threat (PSxG) & Goalkeeper save difficulty
  const onTarget = outcome === "goal" || outcome === "save";
  let psxg = 0;
  let saveDifficulty: "heroic" | "hard" | "routine" | null = null;
  if (onTarget) {
    const edgeDist = __srvCtx.clamp(Math.abs(goalX - 50) / 31, 0, 1);
    const isTopZone = goalY <= 40;
    const isCornerZone = edgeDist >= 0.45;
    const baseThreat = xg * (edgeDist < 0.25 ? 0.68 : 0.92 + edgeDist * 0.48)
      + (isTopZone && isCornerZone ? 0.14 : isCornerZone ? 0.06 : 0);
    psxg = +__srvCtx.clamp(baseThreat, 0.03, 0.96).toFixed(2);
    if (outcome === "save") {
      if (isHeroicSaveText && psxg < 0.26) psxg = 0.26;
      if (psxg >= 0.28 || (isTopZone && isCornerZone && xg >= 0.12) || isHeroicSaveText) {
        saveDifficulty = "heroic";
      } else if (psxg >= 0.14 || isCornerZone) {
        saveDifficulty = "hard";
      } else {
        saveDifficulty = "routine";
      }
    }
  }

  return {
    pitchX,
    pitchY,
    pitchZone,
    pitchZoneLabel,
    goalX,
    goalY,
    goalTarget,
    goalZoneLabel,
    onTarget,
    psxg,
    saveDifficulty
  };
}

function buildMatchShotMap(events: any[], ctx: any) {
  const activeGk: Record<"home" | "away", string | null> = { home: null, away: null };
  const gkMeta: Record<string, { id: string; name: string; side: "home" | "away"; shotsFaced: number; saves: number; goalsConceded: number; heroSaves: number; hardSaves: number; routineSaves: number; xgFaced: number; psxgFaced: number; zoneSaves: { corners: number; center: number; top: number; low: number } }> = {};

  const ensureGk = (pid: string | null | undefined, side: "home" | "away") => {
    if (!pid) return null;
    if (!gkMeta[pid]) {
      gkMeta[pid] = {
        id: pid,
        name: ctx?.names?.[pid] || "Вратарь",
        side: (ctx?.pidSide?.[pid] === "home" || ctx?.pidSide?.[pid] === "away") ? ctx.pidSide[pid] : side,
        shotsFaced: 0,
        saves: 0,
        goalsConceded: 0,
        heroSaves: 0,
        hardSaves: 0,
        routineSaves: 0,
        xgFaced: 0,
        psxgFaced: 0,
        zoneSaves: { corners: 0, center: 0, top: 0, low: 0 }
      };
    }
    return gkMeta[pid];
  };

  for (const s of ["home", "away"] as const) {
    const starters = Array.isArray(ctx?.lineup?.[s]?.starters) ? ctx.lineup[s].starters : [];
    const gkPid = starters.find((pid: string) => ctx?.pos?.[pid] === "\u0412\u0420") || starters[0] || null;
    if (gkPid) {
      activeGk[s] = gkPid;
      if (ctx?.pos?.[gkPid] === "\u0412\u0420") ensureGk(gkPid, s);
    }
  }

  const shots: any[] = [];
  let open: { s: "home" | "away"; pid: string | null; xg: number; ev: any; isPenalty: boolean; isFreekick: boolean } | null = null;
  let pendingPenaltySide: "home" | "away" | null = null;
  let pendingPenaltyTime = -1;
  let lastFkSide: "home" | "away" | null = null;
  let lastFkTime = -1;

  const pushShot = (params: {
    idx: number;
    attSide: "home" | "away";
    shooterPid: string | null;
    gkPid: string | null;
    outcome: "goal" | "save" | "post" | "miss" | "blocked";
    shotEv: any;
    outcomeEv: any;
    xg: number;
    isPenalty: boolean;
    isFreekick: boolean;
  }) => {
    const evRef = params.outcomeEv || params.shotEv;
    const min = Number(evRef?.min ?? params.shotEv?.min ?? 0);
    const sec = Number(evRef?.sec ?? params.shotEv?.sec ?? 0);
    const defSide: "home" | "away" = params.attSide === "home" ? "away" : "home";
    const resolvedGkPid = params.gkPid || activeGk[defSide] || null;
    const spatial = inferShotSpatialData({
      shotEv: params.shotEv,
      outcomeEv: params.outcomeEv,
      outcome: params.outcome,
      idx: params.idx,
      min,
      sec,
      attSide: params.attSide,
      xg: params.xg,
      isPenalty: params.isPenalty,
      isFreekick: params.isFreekick
    });

    const shooterName = (params.shooterPid && ctx?.names?.[params.shooterPid])
      || (params.shotEv?.players?.[0])
      || (params.outcome !== "save" ? params.outcomeEv?.players?.[0] : params.outcomeEv?.players?.[1])
      || "Игрок";
    const gkName = (resolvedGkPid && ctx?.names?.[resolvedGkPid])
      || (params.outcome === "save" ? params.outcomeEv?.players?.[0] : null)
      || "Вратарь";

    const shotItem = {
      id: `sh_${params.idx}_${min}_${sec}`,
      min,
      sec,
      side: params.attSide,
      defSide,
      outcome: params.outcome,
      shooterId: params.shooterPid || null,
      shooterName,
      gkId: resolvedGkPid,
      gkName,
      xg: +__srvCtx.clamp(params.xg, 0.01, 0.96).toFixed(2),
      psxg: spatial.psxg,
      onTarget: spatial.onTarget,
      isPenalty: params.isPenalty,
      isFreekick: params.isFreekick,
      pitchX: spatial.pitchX,
      pitchY: spatial.pitchY,
      pitchZone: spatial.pitchZone,
      pitchZoneLabel: spatial.pitchZoneLabel,
      goalX: spatial.goalX,
      goalY: spatial.goalY,
      goalTarget: spatial.goalTarget,
      goalZoneLabel: spatial.goalZoneLabel,
      saveDifficulty: spatial.saveDifficulty,
      text: String(params.outcomeEv?.text || params.shotEv?.text || "").trim(),
      shotText: String(params.shotEv?.text || "").trim()
    };
    shots.push(shotItem);

    if (spatial.onTarget && resolvedGkPid) {
      const gkRec = ensureGk(resolvedGkPid, defSide);
      if (gkRec) {
        gkRec.shotsFaced++;
        gkRec.xgFaced = +(gkRec.xgFaced + shotItem.xg).toFixed(2);
        gkRec.psxgFaced = +(gkRec.psxgFaced + spatial.psxg).toFixed(2);
        if (params.outcome === "save") {
          gkRec.saves++;
          if (spatial.saveDifficulty === "heroic") gkRec.heroSaves++;
          else if (spatial.saveDifficulty === "hard") gkRec.hardSaves++;
          else gkRec.routineSaves++;
          if (Math.abs(spatial.goalX - 50) >= 14) gkRec.zoneSaves.corners++;
          else gkRec.zoneSaves.center++;
          if (spatial.goalY <= 40) gkRec.zoneSaves.top++;
          else if (spatial.goalY >= 64) gkRec.zoneSaves.low++;
        } else if (params.outcome === "goal") {
          gkRec.goalsConceded++;
        }
      }
    }
  };

  (Array.isArray(events) ? events : []).forEach((e, i) => {
    if (!e || Number(e.min) < 0) return;
    if (String(e.type || "").startsWith("pen_shootout")) return;
    const tSec = Number(e.min || 0) * 60 + Number(e.sec || 0);
    const s = e.team;
    const ok = s === "home" || s === "away";
    const o: "home" | "away" = s === "home" ? "away" : "home";
    const p0 = e.pids?.[0] || null;
    const p1 = e.pids?.[1] || null;

    if (e.type === "sub" && ok) {
      if (p0 && (ctx?.pos?.[p0] === "\u0412\u0420" || p1 === activeGk[s])) {
        activeGk[s] = p0;
        ensureGk(p0, s);
      }
      return;
    }
    if ((e.type === "red" || e.type === "injury") && p0 && (p0 === activeGk.home || p0 === activeGk.away)) {
      const sd = ctx?.pidSide?.[p0] || (p0 === activeGk.home ? "home" : "away");
      if (activeGk[sd] === p0) activeGk[sd] = null;
      return;
    }
    if (e.type === "var" && /отмен|не\s+назнач/i.test(String(e.text || ""))) {
      pendingPenaltySide = null;
      return;
    }
    if (e.type === "penalty" && ok) {
      pendingPenaltySide = s;
      pendingPenaltyTime = tSec;
      return;
    }
    if (e.type === "freekick" && ok) {
      lastFkSide = s;
      lastFkTime = tSec;
      return;
    }

    if (e.type === "shot" && ok) {
      if (open) {
        pushShot({
          idx: i,
          attSide: open.s,
          shooterPid: open.pid,
          gkPid: activeGk[open.s === "home" ? "away" : "home"],
          outcome: "blocked",
          shotEv: open.ev,
          outcomeEv: null,
          xg: open.xg,
          isPenalty: open.isPenalty,
          isFreekick: open.isFreekick
        });
      }
      const isPen = pendingPenaltySide === s && Math.abs(tSec - pendingPenaltyTime) <= 180;
      if (isPen) pendingPenaltySide = null;
      const isFk = !isPen && lastFkSide === s && Math.abs(tSec - lastFkTime) <= 25 && !/навес|подач|розыгрыш/i.test(String(e.text || ""));
      open = {
        s,
        pid: p0,
        xg: Number(e.xg) || (isPen ? 0.76 : 0.08),
        ev: e,
        isPenalty: isPen,
        isFreekick: isFk
      };
      return;
    }

    if (e.type === "goal" && ok) {
      const isPen = open ? open.isPenalty : (pendingPenaltySide === s && Math.abs(tSec - pendingPenaltyTime) <= 180);
      if (isPen) pendingPenaltySide = null;
      const isFk = open ? open.isFreekick : (!isPen && lastFkSide === s && Math.abs(tSec - lastFkTime) <= 25 && !/навес|подач|розыгрыш/i.test(String(e.text || "")));
      pushShot({
        idx: i,
        attSide: open ? open.s : s,
        shooterPid: open?.pid || p0,
        gkPid: activeGk[o],
        outcome: "goal",
        shotEv: open?.ev || null,
        outcomeEv: e,
        xg: open ? open.xg : (Number(e.xg) || (isPen ? 0.76 : 0.30)),
        isPenalty: isPen,
        isFreekick: isFk
      });
      open = null;
      return;
    }

    if (e.type === "save" && ok) {
      let gkPid = (p0 && ctx?.pos?.[p0] === "\u0412\u0420") ? p0 : (p1 && ctx?.pos?.[p1] === "\u0412\u0420") ? p1 : activeGk[s];
      if (!gkPid) gkPid = activeGk[s];
      const shooterPid = open?.pid || ((p1 && p1 !== gkPid && ctx?.pos?.[p1] !== "\u0412\u0420") ? p1 : (p0 && p0 !== gkPid && ctx?.pos?.[p0] !== "\u0412\u0420" ? p0 : null));
      const isPen = open ? open.isPenalty : (pendingPenaltySide === o && Math.abs(tSec - pendingPenaltyTime) <= 180);
      if (isPen) pendingPenaltySide = null;
      const isFk = open ? open.isFreekick : (!isPen && lastFkSide === o && Math.abs(tSec - lastFkTime) <= 25);
      pushShot({
        idx: i,
        attSide: open ? open.s : o,
        shooterPid,
        gkPid,
        outcome: "save",
        shotEv: open?.ev || null,
        outcomeEv: e,
        xg: open ? open.xg : (Number(e.xg) || (isPen ? 0.76 : 0.14)),
        isPenalty: isPen,
        isFreekick: isFk
      });
      open = null;
      return;
    }

    if ((e.type === "miss" || e.type === "post") && ok) {
      const isPen = open ? open.isPenalty : (pendingPenaltySide === s && Math.abs(tSec - pendingPenaltyTime) <= 180);
      if (isPen) pendingPenaltySide = null;
      const isFk = open ? open.isFreekick : (!isPen && lastFkSide === s && Math.abs(tSec - lastFkTime) <= 25);
      pushShot({
        idx: i,
        attSide: open ? open.s : s,
        shooterPid: open?.pid || p0,
        gkPid: activeGk[o],
        outcome: e.type,
        shotEv: open?.ev || null,
        outcomeEv: e,
        xg: open ? open.xg : (Number(e.xg) || (isPen ? 0.76 : 0.06)),
        isPenalty: isPen,
        isFreekick: isFk
      });
      open = null;
      return;
    }
  });

  if (open) {
    pushShot({
      idx: (events?.length || 0),
      attSide: open.s,
      shooterPid: open.pid,
      gkPid: activeGk[open.s === "home" ? "away" : "home"],
      outcome: "blocked",
      shotEv: open.ev,
      outcomeEv: null,
      xg: open.xg,
      isPenalty: open.isPenalty,
      isFreekick: open.isFreekick
    });
  }

  const gkBySide: Record<"home" | "away", any[]> = { home: [], away: [] };
  for (const g of Object.values(gkMeta)) {
    const side = g.side === "away" ? "away" : "home";
    const savePct = g.shotsFaced > 0 ? Math.round((g.saves / g.shotsFaced) * 100) : 100;
    const goalsPrevented = +(g.psxgFaced - g.goalsConceded).toFixed(2);
    gkBySide[side].push({ ...g, savePct, goalsPrevented });
  }
  for (const s of ["home", "away"] as const) {
    gkBySide[s].sort((a, b) => b.shotsFaced - a.shotsFaced || b.saves - a.saves);
  }

  const zonesBySide = {
    home: { sixYard: 0, box: 0, outside: 0, setPiece: 0 },
    away: { sixYard: 0, box: 0, outside: 0, setPiece: 0 }
  };
  for (const sh of shots) {
    const zb = zonesBySide[sh.side as "home" | "away"];
    if (!zb) continue;
    if (sh.isPenalty || sh.isFreekick) zb.setPiece++;
    else if (sh.pitchZone === "six_yard") zb.sixYard++;
    else if (String(sh.pitchZone || "").startsWith("outside")) zb.outside++;
    else zb.box++;
  }

  return {
    shots,
    goalkeepers: gkBySide,
    zones: zonesBySide
  };
}

function computeStats(events, ctx, opts: any = null) {
  const mk = () => ({ g: 0, sh: 0, sot: 0, xg: 0, fo: 0, co: 0, yc: 0, rc: 0, staffYc: 0, staffRc: 0, tk: 0, sv: 0, off: 0, penF: 0, penA: 0, refF: 0, refA: 0, sub: 0 });
  const t = { home: mk(), away: mk() }, P = {}, posT = { home: 0, away: 0 };
  const staffCards: Array<{ side: string; teamId: string; person: string; role: string; type: string; min: number }> = [];
  const pl = (pid) => {
    if (!pid) return {};
    return P[pid] ||= { id: pid, n: ctx.names[pid], t: ctx.pidTeam[pid], side: ctx.pidSide[pid], min: 0, g: 0, a: 0, yc: 0, rc: 0, tk: 0, sv: 0, sh: 0, xg: 0, ff: 0, fa: 0, cs: 0 };
  };
  const start = {}, end = {}, subbedInPids = /* @__PURE__ */ new Set();
  for (const s of ["home", "away"]) {
    for (const pid of ctx.lineup[s].starters) start[pid] = 0;
  }
  const ftEv = events.find((x) => x.type === "fulltime");
  const isFinal = Boolean(ftEv || opts?.final);
  let maxPositiveMin = 0;
  let hasStarted = false;
  for (const ev of events) {
    const evMin = Number(ev?.min);
    if (Number.isFinite(evMin) && evMin >= 0) {
      if (evMin > maxPositiveMin) maxPositiveMin = evMin;
      hasStarted = true;
    }
    if (ev?.type === "kickoff") hasStarted = true;
  }
  const schedMin = Math.max(5, Number(ctx?.matchFormat?.totalMinutes || 90));
  const lastMin = ftEv
    ? Math.max(schedMin, Number(ftEv.min) || schedMin)
    : isFinal
      ? Math.max(schedMin, maxPositiveMin)
      : (hasStarted ? maxPositiveMin : 0);
  const playT = /* @__PURE__ */ new Set(["possession", "pass", "dribble", "tackle", "shot", "corner", "freekick", "save", "miss", "post", "goal", "penalty", "offside"]);
  let open = null;
  events.forEach((e, i) => {
    const s = e.team, o = s === "home" ? "away" : "home", ok = s === "home" || s === "away", T = ok ? t[s] : null, To = ok ? t[o] : null;
    if (ok && playT.has(e.type) && events[i + 1]) T && (posT[s] += __srvCtx.clamp(events[i + 1].min * 60 + events[i + 1].sec - (e.min * 60 + e.sec), 0, 75));
    const p0 = e.pids?.[0], p1 = e.pids?.[1];
    switch (e.type) {
      case "shot":
        if (ok) {
          T.sh++;
          T.xg += e.xg || 0.08;
          open = { s, pid: p0 };
          const x = pl(p0);
          if (x.sh !== void 0) {
            x.sh++;
            x.xg += e.xg || 0.08;
          }
        }
        break;
      case "penalty":
        if (ok) {
          T.penF++;
          To.penA++;
        }
        break;
      case "goal":
        if (ok) {
          T.g++;
          T.sot++;
          if (!open) {
            T.sh++;
            T.xg += 0.3;
          }
          pl(p0).g++;
          if (p1) pl(p1).a++;
          if (!open && p0) {
            pl(p0).sh++;
          }
        }
        open = null;
        break;
      case "own_goal":
        if (ok) T.g++;
        break;
      case "save":
        if (ok) {
          T.sv++;
          if (!open) {
            To.sh++;
            To.xg += 0.1;
          }
          To.sot++;
          let gkPid = (p0 && ctx.pos?.[p0] === "ВР") ? p0 : (p1 && ctx.pos?.[p1] === "ВР") ? p1 : null;
          if (!gkPid) {
            const activeGk = Object.keys(start).find((pid) => ctx.pidSide?.[pid] === s && ctx.pos?.[pid] === "ВР" && end[pid] === void 0);
            if (activeGk) gkPid = activeGk;
          }
          if (gkPid) pl(gkPid).sv++;
          const shooterPid = (p1 && p1 !== gkPid && ctx.pos?.[p1] !== "ВР") ? p1 : (p0 && p0 !== gkPid && ctx.pos?.[p0] !== "ВР" ? p0 : null);
          if (!open && shooterPid) pl(shooterPid).sh++;
        }
        open = null;
        break;
      case "miss":
      case "post":
        if (ok && !open) {
          T.sh++;
          T.xg += 0.05;
          if (p0) pl(p0).sh++;
        }
        open = null;
        break;
      case "foul":
        if (ok) {
          T.fo++;
          if (p0) pl(p0).ff++;
          if (p1) pl(p1).fa++;
        }
        break;
      case "yellow":
        if (ok) {
          T.yc++;
          if (p0) {
            const px = pl(p0);
            px.yc++;
            if (e.benchCard || (start[p0] === void 0 && !subbedInPids.has(p0))) px.benchCard = true;
          } else if (e.person) {
            T.staffYc++;
            staffCards.push({ side: s, teamId: ctx?.sides?.[s]?.id || "", person: e.person, role: e.role || "staff", type: "yellow", min: Number(e.min) || 0 });
          }
        }
        break;
      case "red":
        if (ok) {
          T.rc++;
          if (p0) {
            const px = pl(p0);
            px.rc++;
            if (e.benchCard || (start[p0] === void 0 && !subbedInPids.has(p0))) {
              px.benchCard = true;
            } else {
              end[p0] = e.min;
            }
          } else if (e.person) {
            T.staffRc++;
            staffCards.push({ side: s, teamId: ctx?.sides?.[s]?.id || "", person: e.person, role: e.role || "staff", type: "red", min: Number(e.min) || 0 });
          }
        }
        break;
      case "corner":
        if (ok) T.co++;
        break;
      case "offside":
        if (ok) T.off++;
        break;
      case "tackle":
        if (ok) {
          T.tk++;
          if (p0) pl(p0).tk++;
        }
        break;
      case "ref_error":
        if (ok) {
          T.refF++;
          To.refA++;
        }
        break;
      case "sub":
        if (ok) {
          T.sub++;
          if (p1) end[p1] = e.min;
          if (p0) {
            start[p0] = e.min;
            subbedInPids.add(p0);
            if (P[p0]) delete P[p0].benchCard;
          }
        }
        break;
    }
  });
  for (const pid of Object.keys(start)) {
    const x = pl(pid);
    const rawMin = Math.max(0, (end[pid] ?? lastMin) - start[pid]);
    x.min = subbedInPids.has(pid) ? Math.max(1, rawMin) : rawMin;
    x.started = !subbedInPids.has(pid) && start[pid] === 0;
  }
  for (const side of ["home", "away"]) {
    const conc = t[side === "home" ? "away" : "home"].g;
    if (conc === 0 && (isFinal || lastMin >= Math.round(schedMin * 0.66))) {
      for (const pid of Object.keys(start)) {
        if (ctx.pidSide[pid] === side && ctx.pos[pid] === "\u0412\u0420" && end[pid] === void 0) pl(pid).cs = 1;
      }
    }
  }
  for (const side of ["home", "away"]) t[side].xg = +t[side].xg.toFixed(2);
  for (const x of Object.values(P)) x.xg = +x.xg.toFixed(2);
  const tot = posT.home + posT.away;
  const poss = tot > 0 ? [Math.round(posT.home / tot * 100)] : [50];
  poss.push(100 - poss[0]);
  const shotMap = buildMatchShotMap(events, ctx);
  return { teams: t, players: P, poss, staffCards, shotMap };
}

function buildLiveStatsPayload(m: any, f: any) {
  if (!m || !f || !m.ctx) return {};
  const evSlice = m.events.slice(0, f.pos);
  const rawStats = computeStats(evSlice, m.ctx, { final: false });
  const cleanPlayers: Record<string, any> = {};
  for (const [pid, ps] of Object.entries(rawStats.players || {}) as any[]) {
    const { maxSpeed: _drop, ...rest } = ps || {};
    const pPos = m.ctx?.pos?.[pid] || __srvCtx.player(pid)?.pos || rest.pos;
    cleanPlayers[pid] = { ...rest, sv: pPos === "\u0412\u0420" ? (rest.sv || 0) : 0 };
  }
  const stats = { ...rawStats, players: cleanPlayers };
  const rawRatings = __srvCtx.computeMatchRatings({ ...m, events: evSlice, stats }, f, __srvCtx.tn(f.home), __srvCtx.tn(f.away));
  const ratingsList = rawRatings.map((r: any) => {
    const { maxSpeed: _drop, ...rest } = r || {};
    const rPos = rest.pos || __srvCtx.player(rest.playerId || rest.id)?.pos;
    return { ...rest, saves: rPos === "\u0412\u0420" ? (rest.saves || 0) : 0 };
  });
  return {
    stats,
    ratings: Object.fromEntries(ratingsList.map((r: any) => [r.playerId || r.id, r]))
  };
}

var live = {};

var timers = {};

var fullSim = (f) => true;

var AUTO_COMPS = /* @__PURE__ */ new Set(["rpl", "fnl", "cup", "supercup", "playoff", "playoff_rpl_fnl", "friendly_match", "national", "national_u21"]);

var isMediaFx = (f) => String(f.comp || "").startsWith("media") || String(f.playoffTieId || "").startsWith("media");

var isAutoFx = (f) => (AUTO_COMPS.has(f.comp) || __srvCtx.isTournamentCompId(f.comp)) && !isMediaFx(f);

var isLightFx = (f) => !isAutoFx(f) && (/^(2la|2lb|media)/.test(String(f.comp || "")) || isMediaFx(f));

var AI_MAX_LATE_MS = 6 * 36e5;

var queue = [];

var running = 0;

var STAFF_ROLE_LIST = ["head", "assistant", "gk", "fitness", "set_pieces", "attack", "analyst", "doctor"];

var REQUIRED_STAFF_ROLES = ["head", "assistant", "gk", "fitness", "doctor"];

var KNOCKOUT_COMPS = ["cup", "supercup", "playoff"];

function techProblems(f, tid, side?: "home" | "away") {
  const out = [];
  if (f?.noRestrictions) return out;
  if (!tid || !__srvCtx.team(tid)) return out;
  if (!__srvCtx.isClubOwned(tid)) return out;
  if (__srvCtx.isIntraSquad(f)) {
    const uniqCount = new Set(__srvCtx.intraSquadClubPlayers(tid).map((p) => p.id)).size;
    if (uniqCount < 22) out.push("недостаточно игроков в команде для спарринга (нужно минимум 22)");
  } else if ((!__srvCtx.ntTypeOfTid(tid) && !__srvCtx.db.squads[tid]) || __srvCtx.squadOf(tid).length < 11) {
    out.push("\u043D\u0435 \u043F\u043E\u0434\u0430\u043D\u0430 \u0437\u0430\u044F\u0432\u043A\u0430");
  }
  const miss = REQUIRED_STAFF_ROLES.filter((r) => !__srvCtx.hasStaffRole(tid, r));
  if (miss.length) out.push(`\u043D\u0435 \u0443\u043A\u043E\u043C\u043F\u043B\u0435\u043A\u0442\u043E\u0432\u0430\u043D \u0442\u0440\u0435\u043D\u0435\u0440\u0441\u043A\u0438\u0439 \u0448\u0442\u0430\u0431 (\u043D\u0435\u0442: ${miss.map((r) => __srvCtx.STAFF_ROLES[r]?.title || r).join(", ")})`);
  if (!__srvCtx.db.lineups[__srvCtx.lineupKey(f, tid, side)]) out.push("\u043D\u0435 \u043F\u043E\u0434\u0430\u043D \u0441\u043E\u0441\u0442\u0430\u0432 \u043D\u0430 \u043C\u0430\u0442\u0447");
  const travelCheck = isAwayOrTravelFixture(__srvCtx.getLogisticsCtx(), f, tid);
  if (travelCheck.needsTravel && !__srvCtx.db.awayLogistics?.[`${f.id}:${tid}`]?.confirmedAt) {
    out.push("не организован выезд на матч (неявка команды)");
  }
  return out;
}

var OWNER_STALE_MS = 12e4;

function isOwnedByOtherInstance(f) {
  if (!__srvCtx.pgActive || !f || !f._ownerId || f._ownerId === __srvCtx.INSTANCE_ID) return false;
  return Date.now() - Number(f._ownerAt || 0) < OWNER_STALE_MS;
}

function syncFixtureFromRemote(f, remote) {
  if (!f || !remote || typeof remote !== "object") return;
  for (const k of ["status", "hg", "ag", "final", "pen", "st", "pos", "hold", "motm", "err", "note", "fallback", "aiCalls", "genProgress", "_ownerId", "_ownerAt"]) {
    if (remote[k] !== void 0) f[k] = remote[k];
  }
  __srvCtx.pgMarkFixtureSynced(f.id, f);
}

function enqueue(id, force = false, manual = true) {
  const f = __srvCtx.fx(id);
  if (!f || f.status !== "scheduled") return;
  if (__srvCtx.getSeasonBreakBlockReason(f)) return;
  if (isOwnedByOtherInstance(f)) return;
  if (queue.some((j) => j.id === id)) return;
  if (!force && __srvCtx.isTechDefeatEnabledForFixture(f)) {
    if (manual || Date.now() >= __srvCtx.realAt(f).getTime()) {
      const pr = { home: techProblems(f, f.home, "home"), away: techProblems(f, f.away, "away") };
      if (pr.home.length || pr.away.length) {
        const applied = __srvCtx.applyTechDefeat(f, pr);
        if (!applied && !manual) {
          f.noAuto = true;
          __srvCtx.save();
        }
        return;
      }
    } else {
      const pr = { home: techProblems(f, f.home, "home"), away: techProblems(f, f.away, "away") };
      if (pr.home.length || pr.away.length) {
        return;
      }
    }
  }
  f.status = "queued";
  f.err = "";
  if (manual) {
    f.autoRetries = 0;
    f.autoRetryAt = 0;
    f.noAuto = false;
  }
  if (!__srvCtx.pgActive) __srvCtx.save();
  queue.push({ id, manual });
  pumpQ();
}

function pumpQ() {
  while (running < (+__srvCtx.db.settings.aiParallel || 2) && queue.length) {
    running++;
    const job = queue.shift();
    runMatch(job.id, { manual: job.manual }).catch((e) => console.error("runMatch", e)).finally(() => {
      running--;
      pumpQ();
    });
  }
}

async function runMatch(id, opts = {}) {
  const f = __srvCtx.fx(id);
  if (!f) return;
  if (__srvCtx.getSeasonBreakBlockReason(f)) {
    if (f.status === "queued") {
      f.status = "scheduled";
      __srvCtx.save();
    }
    return;
  }
  if (f.status !== "scheduled" && f.status !== "queued") return;
  if (__srvCtx.pgActive) {
    const claim = await __srvCtx.pgTryClaimFixture(id, __srvCtx.INSTANCE_ID, { allowStatuses: ["scheduled", "queued"], staleMs: OWNER_STALE_MS });
    if (!claim.claimed) {
      if (claim.remote) {
        syncFixtureFromRemote(f, claim.remote);
        if (claim.remote.status === "done") {
          const rm = await __srvCtx.pgFetchMatch(id);
          if (rm) __srvCtx.mcache.set(id, rm);
          __srvCtx.invalidateAgg();
        }
      }
      return;
    }
  }
  const curBefore = __srvCtx.fx(id);
  if (!curBefore || curBefore.status === "done" || curBefore.status === "live") return;
  const priorAiCalls = Number(f.aiCalls || 0);
  const genStartedAt = Date.now();
  const genToken = __srvCtx.uid();
  f._genToken = genToken;
  f._ownerId = __srvCtx.INSTANCE_ID;
  f._ownerAt = Date.now();
  f.status = "generating";
  f.err = "";
  f.hold = null;
  __srvCtx.saveNow(true);
  const mfForCap = __srvCtx.resolveMatchFormat(f);
  const tbForCap = __srvCtx.resolveMatchTieBreakerRule(f);
  const baseCap = +__srvCtx.db.settings.maxAiCalls || 12;
  const minCapNeeded = mfForCap.periodsCount + (tbForCap.hasExtraTime ? tbForCap.extraPeriodsCount + 2 : 0) + 4;
  const store = { ai: true, calls: 0, cap: Math.max(baseCap, minCapNeeded) };
  await __srvCtx.aiCtx.run(store, async () => {
    const stillValid = () => {
      const cf = __srvCtx.fx(id);
      return !!cf && cf._genToken === genToken && cf.status === "generating";
    };
    let aiCallsBase = 0;
    try {
      const light = isLightFx(f);
      const maybeSaved = !light && (f.genProgress?.upToMin > 0 || __srvCtx.mcache.has(id) || !__srvCtx.pgActive)
        ? await __srvCtx.ensureMatch(id, true)
        : null;
      if (!stillValid()) return;
      const savedTotalMin = maybeSaved?.ctx?.matchFormat?.totalMinutes || __srvCtx.resolveMatchFormat(f).totalMinutes || 90;
      const canResumeCp = Boolean(
        !light &&
        maybeSaved &&
        maybeSaved.partial === true &&
        maybeSaved.ctx &&
        maybeSaved.ctx.sides?.home?.id === f.home &&
        maybeSaved.ctx.sides?.away?.id === f.away &&
        Array.isArray(maybeSaved.events) &&
        maybeSaved.events.length > 0 &&
        Number(maybeSaved.upToMin) > 0 &&
        Number(maybeSaved.upToMin) < savedTotalMin
      );
      const ctx = canResumeCp ? maybeSaved.ctx : await __srvCtx.buildCtx(f);
      if (!stillValid()) return;
      let events = canResumeCp ? maybeSaved.events.slice() : [];
      let note = canResumeCp ? String(maybeSaved.note || "") : "";
      let fallback = canResumeCp ? !!maybeSaved.fallback : false;
      let lightStats = null;
      let energyReport: any = canResumeCp ? (maybeSaved.energyReport || null) : null;
      let refereeReport: any = canResumeCp ? (__srvCtx.normalizeJudgeEvalPayload(maybeSaved.refereeReport) || null) : null;
      let varReport: any = canResumeCp ? (__srvCtx.normalizeJudgeEvalPayload(maybeSaved.varReport, { allowAvar: true }) || null) : null;
      let assistantsReport: any = canResumeCp ? (__srvCtx.normalizeJudgeEvalPayload(maybeSaved.assistantsReport, { maxSummaryLen: 260 }) || null) : null;
      let upToMin = canResumeCp ? (Number(maybeSaved.upToMin) || 0) : 0;
      aiCallsBase = canResumeCp ? Number(maybeSaved.aiCalls || priorAiCalls || 0) : 0;
      f.aiCalls = aiCallsBase;
      if (!canResumeCp && f.genProgress) {
        f.genProgress = null;
      }
      if (light) {
        const r = await genLight(ctx);
        events = r.events;
        lightStats = r.stats;
        note = r.note;
        energyReport = r.energyReport || null;
        refereeReport = r.refereeReport || null;
        varReport = r.varReport || null;
        fallback = !!r.fallback;
      } else {
        const mf = ctx.matchFormat || __srvCtx.resolveMatchFormat(f);
        const totalMin = mf.totalMinutes || 90;
        const periods = __srvCtx.buildMatchFormatPeriods(mf, false);
        const onSegmentSuccess = async (seg: { a: number; b: number; events: any[]; note: string; fallback?: boolean; energyReport?: any; refereeReport?: any; varReport?: any; assistantsReport?: any }) => {
          if (!stillValid()) return;
          events = events.concat(seg.events);
          note = seg.note;
          if (seg.energyReport) energyReport = seg.energyReport;
          if (seg.refereeReport) refereeReport = seg.refereeReport;
          if (seg.varReport) varReport = seg.varReport;
          if (seg.assistantsReport) assistantsReport = seg.assistantsReport;
          fallback = fallback || !!seg.fallback;
          upToMin = Math.max(upToMin, Number(seg.b) || 0);
          const totalCalls = aiCallsBase + store.calls;
          f.aiCalls = totalCalls;
          if (upToMin < totalMin) {
            f.genProgress = {
              upToMin,
              totalMin,
              completedChunks: periods.filter(([, pb]) => pb <= upToMin).length,
              totalChunks: periods.length,
              nextFromMin: upToMin + 1,
              updatedAt: Date.now()
            };
            await __srvCtx.putMatchNow(id, {
              partial: true,
              version: 1,
              upToMin,
              events,
              ctx,
              note,
              fallback,
              energyReport,
              refereeReport,
              varReport,
              assistantsReport,
              aiCalls: totalCalls,
              updatedAt: Date.now()
            });
            __srvCtx.saveNow(true);
          }
        };
        for (let idx = 0; idx < periods.length; idx++) {
          const [a2, b] = periods[idx];
          if (!stillValid()) return;
          if (b <= upToMin) continue;
          const segStart = a2 <= upToMin ? upToMin + 1 : a2;
          if (segStart > b) continue;
          f._ownerAt = Date.now();
          __srvCtx.pgRefreshOwner(id, __srvCtx.INSTANCE_ID);
          await genPeriod(segStart, b, ctx, events, note, 0, onSegmentSuccess, { partNum: idx + 1, totalParts: periods.length });
        }
        const [regH, regA] = rescore(events);
        const tieRule = ctx.tieBreakerRule || __srvCtx.resolveMatchTieBreakerRule(f);
        if (regH === regA && tieRule.hasExtraTime && stillValid()) {
          events = prepareEventsForExtraTime(events, totalMin, tieRule);
          const etCtx = buildExtraTimeContext(ctx, tieRule, totalMin);
          const etPeriods = buildExtraTimePeriods(totalMin, tieRule);
          const preEtLen = events.length;
          ctx.playedExtraTime = true;
          ctx.regularTotalMinutes = totalMin;
          ctx.extraTotalMinutes = tieRule.extraTotalMinutes;
          for (const [etA, etB] of etPeriods) {
            if (!stillValid()) return;
            f._ownerAt = Date.now();
            __srvCtx.pgRefreshOwner(id, __srvCtx.INSTANCE_ID);
            await genPeriod(etA, etB, etCtx, events, note, 0, async (seg) => {
              if (!stillValid()) return;
              events = events.concat(seg.events);
              note = seg.note;
              if (seg.energyReport) energyReport = seg.energyReport;
              if (seg.refereeReport) refereeReport = seg.refereeReport;
              if (seg.varReport) varReport = seg.varReport;
              fallback = fallback || !!seg.fallback;
              f.aiCalls = aiCallsBase + store.calls;
            });
            if (tieRule.goldenGoal && events.slice(preEtLen).some((x) => x.type === "goal" || x.type === "own_goal")) {
              break;
            }
          }
          if (etCtx.chosenScenario) ctx.chosenScenario = etCtx.chosenScenario;
          if (etCtx.voiceContinuityNote) ctx.voiceContinuityNote = etCtx.voiceContinuityNote;
          if (etCtx.halftimeAdjustments) ctx.halftimeAdjustments = etCtx.halftimeAdjustments;
          if (etCtx.halftimeDigest) ctx.halftimeDigest = etCtx.halftimeDigest;
          if (etCtx._interviewsPart2) ctx._interviewsPart2 = etCtx._interviewsPart2;
          if (etCtx._matchRatingsData) ctx._matchRatingsData = etCtx._matchRatingsData;
          if (![...events].reverse().some((x) => x.type === "fulltime")) {
            const lastEtMin = events.length ? Number(events[events.length - 1].min) || (totalMin + tieRule.extraTotalMinutes) : (totalMin + tieRule.extraTotalMinutes);
            events.push({ min: Math.max(totalMin + tieRule.extraTotalMinutes, lastEtMin), sec: 59, team: "none", type: "fulltime", players: [], pids: [], text: "Свисток об окончании дополнительного времени!" });
          }
        }
      }
      if (!stillValid()) return;
      events.forEach((e, i) => e.i = i);
      const [h, a] = rescore(events);
      f.aiCalls = aiCallsBase + store.calls;
      f.err = "";
      f.genProgress = null;
      f.autoRetries = 0;
      f.autoRetryAt = 0;
      f.final = [h, a];
      f.hg = 0;
      f.ag = 0;
      f.pos = 0;
      f.fallback = !!fallback;
      f._ownerId = __srvCtx.INSTANCE_ID;
      f._ownerAt = Date.now();
      let interviews: any = null;
      try {
        if (!light) {
          const assembled = __srvCtx.assembleMatchInterviewsFromParts({
            fixture: f,
            events,
            ctx,
            part1: ctx._interviewsPart1,
            part2: ctx._interviewsPart2,
            ratingsData: ctx._matchRatingsData,
            finalScore: [h, a]
          });
          interviews = assembled.interviews;
        } else {
          interviews = await __srvCtx.generateMatchInterviewsWithAI({ fixture: f, events, ctx, light, lightStats, finalScore: [h, a] });
        }
      } catch (ivErr: any) {
        console.warn("match interviews fallback:", ivErr?.message || ivErr);
      }
      const aiRatingsPayload = ctx._matchRatingsData && Array.isArray(ctx._matchRatingsData.ratings) && ctx._matchRatingsData.ratings.length > 0
        ? ctx._matchRatingsData
        : null;
      assistantsReport = __srvCtx.normalizeJudgeEvalPayload(assistantsReport || ctx._assistantsEval, { maxSummaryLen: 260 }) || null;
      refereeReport = __srvCtx.normalizeJudgeEvalPayload(refereeReport) || null;
      varReport = __srvCtx.fixtureSupportsVar(f) ? (__srvCtx.normalizeJudgeEvalPayload(varReport, { allowAvar: true }) || null) : null;
      if (refereeReport) f.refereeReport = { ...refereeReport };
      if (varReport) f.varReport = { ...varReport };
      if (assistantsReport) f.assistantsReport = { ...assistantsReport };
      await __srvCtx.putMatchNow(id, {
        events,
        ctx,
        fallback,
        light,
        lightStats,
        energyReport,
        refereeReport,
        varReport,
        ...(assistantsReport ? { assistantsReport } : {}),
        ...(aiRatingsPayload ? { aiMatchRatings: aiRatingsPayload } : {}),
        ...(interviews ? { interviews } : {}),
        ...(interviews?.motm?.playerId ? { aiMotmId: interviews.motm.playerId } : {}),
        ...(interviews?.motm?.quote ? {
          aiMotmInterview: {
            headline: interviews.motm.headline,
            quote: interviews.motm.quote,
            qa: Array.isArray(interviews.motm.qa) ? interviews.motm.qa : [],
            tacticsComment: "",
            mood: interviews.motm.mood || "blunt"
          }
        } : {})
      });
      if (!stillValid()) return;
      __srvCtx.stabilityCtrl?.recordGenerationSuccess({
        fixture: f,
        ms: Date.now() - genStartedAt,
        fallback: !!fallback,
      });
      if (light) {
        f.pos = events.length;
        if (note) f.note = note;
        __srvCtx.saveNow(true);
        await finish(id);
        return;
      }
      const targetMs = __srvCtx.realAt(f).getTime();
      const startAt = opts.manual ? Date.now() : Number.isFinite(targetMs) ? Math.max(Date.now(), targetMs) : Date.now();
      const waitMs = startAt - Date.now();
      if (waitMs > 1e3) {
        if (waitMs > 2147483647) {
          f.status = "scheduled";
          f.hold = null;
          f._genToken = null;
          f._ownerId = null;
          f._ownerAt = 0;
          __srvCtx.saveNow(true);
          return;
        }
        f.hold = startAt;
        __srvCtx.saveNow(true);
        if (timers[id]) clearTimeout(timers[id]);
        timers[id] = setTimeout(() => beginLive(id), waitMs);
      } else {
        beginLive(id);
      }
    } catch (e: any) {
      if (!stillValid()) return;
      const rawErrStr = String(e?.message || e);
      const isLeaked = !!(e?.leaked || /reported\s+as\s+leaked|key\s+was\s+leaked|\bleaked\b/i.test(rawErrStr));
      const allProvidersBlockedNow = __srvCtx.areAllProvidersAuthBlocked(Date.now());
      const isTemporaryCooldown = !!e?.temporaryCooldown;
      const isAuthErr = !!(e?.authInvalid || isLeaked || e?.status === 401 || e?.status === 403);
      const isFatalAuth = allProvidersBlockedNow && !isTemporaryCooldown && (isAuthErr || e?.status === 402 || e?.billingInvalid);
      const isQuotaOrAuth = !!(e?.daily || e?.quotaExhausted || e?.status === 429 || isAuthErr);
      const errText = isTemporaryCooldown
        ? "Временная пауза ключей ИИ (лимит запросов / перегрузка). Автоповтор запустится автоматически."
        : (e?.status === 429 || e?.daily || e?.quotaExhausted)
          ? "Превышена квота ИИ (429 RESOURCE_EXHAUSTED). Повторный запрос выполнится автоматически."
          : isAuthErr
            ? (isLeaked
                ? "API-ключ заблокирован как скомпрометированный (403 PERMISSION_DENIED: leaked). Замените ключ в настройках."
                : "Ошибка API-ключа ИИ (401/403). Проверьте ключи в secrets.json или в настройках администратора.")
            : __srvCtx.extractReadableGeminiMessage(rawErrStr);
      if (isQuotaOrAuth) {
        console.warn("матч не удалось сгенерировать:", errText);
      } else {
        console.error("матч не удалось сгенерировать:", errText);
      }
      f.aiCalls = aiCallsBase + store.calls;
      f.status = "scheduled";
      f._genToken = null;
      f._ownerId = null;
      f._ownerAt = 0;
      f.err = errText;
      if (!opts.manual) {
        f.autoRetries = (f.autoRetries || 0) + 1;
        if (e.noLLM || isFatalAuth) {
          f.noAuto = true;
          f.autoRetryAt = 0;
        } else {
          f.noAuto = false;
          const backoffMs = e?.retryAfterMs
            ? __srvCtx.clamp(Number(e.retryAfterMs), 12e3, 90e3)
            : (e?.daily || e?.quotaExhausted)
              ? 90e3
              : Math.min(60e3, 15e3 * f.autoRetries);
          f.autoRetryAt = Date.now() + backoffMs;
        }
      }
      __srvCtx.saveNow(true);
      __srvCtx.stabilityCtrl?.recordGenerationFailure({
        fixture: f,
        errText,
        rawError: rawErrStr,
        allProvidersBlocked: allProvidersBlockedNow,
        quotaOrAuth: isQuotaOrAuth,
      });
    }
  });
}

function beginLive(id) {
  if (timers[id]) {
    clearTimeout(timers[id]);
    delete timers[id];
  }
  const f = __srvCtx.fx(id);
  if (!f || f.status !== "generating" || !__srvCtx.getMatch(id)) return;
  f.hold = null;
  f.status = "live";
  f._ownerId = __srvCtx.INSTANCE_ID;
  f._ownerAt = Date.now();
  __srvCtx.saveNow(true);
  startLive(id);
}

function startLive(id) {
  if (timers[id]) {
    clearTimeout(timers[id]);
    delete timers[id];
  }
  const f = __srvCtx.fx(id), m = __srvCtx.getMatch(id);
  if (!f || !m || !Array.isArray(m.events) || f.status === "done") return;
  f._ownerId = __srvCtx.INSTANCE_ID;
  f._ownerAt = Date.now();
  let lastOwnerPing = Date.now();
  let lastLiveSaveAt = Date.now();
  live[id] ||= { clients: /* @__PURE__ */ new Set() };
  if (f.pos === 0) {
    const motStart = __srvCtx.getMatchOfTheTourInfo(f);
    const motStartLine = motStart.isMatchOfTheTour ? `⭐ <b>МАТЧ ТУРА${motStart.reason ? ` · ${__srvCtx.esc(motStart.reason)}` : ""}</b>\n` : "";
    const closedStartLine = __srvCtx.isClosedFriendly(f) ? `🔒 <b>ЗАКРЫТЫЙ МАТЧ (только в боте для команд)</b>\n` : "";
    const showPreLine = m.ctx?.stadiumActivity?.showHighlights ? `\n🎭 <b>На арене:</b> ${__srvCtx.esc(m.ctx.stadiumActivity.showHighlights)}` : "";
    __srvCtx.tgMatchBroadcast(f, f?.comp || "rpl", `${closedStartLine}${motStartLine}🏟 <b>${__srvCtx.esc(__srvCtx.sideDisplayName(f, "home"))} — ${__srvCtx.esc(__srvCtx.sideDisplayName(f, "away"))}</b>
${__srvCtx.esc(__srvCtx.compName(f))}, ${__srvCtx.esc(__srvCtx.roundLabel(f))}${showPreLine}
Трансляция началась${__srvCtx.db.settings.siteUrl ? `: ${__srvCtx.esc(__srvCtx.db.settings.siteUrl)}/#/match/${id}` : ""}`, { ruleKey: "liveMatchEvents", kind: "match_start" });
    if (__srvCtx.tgSendMatchInterviews(f, m, "preMatch")) {
      __srvCtx.save();
    }
  }
  const step = () => {
    const curF = __srvCtx.fx(id);
    if (!curF || curF.status !== "live") {
      if (timers[id]) {
        clearTimeout(timers[id]);
        delete timers[id];
      }
      return;
    }
    const now = Date.now();
    curF._ownerAt = now;
    if (now - lastOwnerPing >= 25e3) {
      lastOwnerPing = now;
      __srvCtx.pgRefreshOwner(id, __srvCtx.INSTANCE_ID);
    }
    if (curF.pos >= m.events.length) {
      if (timers[id]) {
        clearTimeout(timers[id]);
        delete timers[id];
      }
      void finish(id);
      return;
    }
    const e = m.events[curF.pos++];
    if (e && e.i == null) e.i = curF.pos - 1;
    curF.hg = e.score[0];
    curF.ag = e.score[1];
    const hasWatchers = (live[id]?.clients?.size || 0) > 0;
    const liveSnap = hasWatchers && (Number(e?.min) >= 0 || curF.pos === 1 || e?.type === "halftime" || e?.type === "fulltime")
      ? buildLiveStatsPayload(m, curF)
      : {};
    pushLive(id, { type: "event", e, ...liveSnap });
    __srvCtx.tgEvent(curF, e);
    let sentHalftimeIv = false;
    const htMinThr = (() => { const bm = __srvCtx.resolveMatchFormat(curF).breakMinutes; return bm.length ? bm[0] + 1 : Infinity; })();
    if (e.type === "halftime" || (Number(e.min) >= htMinThr && !curF.tgInterviewsSent?.halftime && !m.light)) {
      sentHalftimeIv = __srvCtx.tgSendMatchInterviews(curF, m, "halftime");
    }
    const isKeyLiveEvent = sentHalftimeIv || e.type === "goal" || e.type === "own_goal" || e.type === "red" || e.type === "pen_goal" || e.type === "halftime" || e.type === "fulltime";
    if (isKeyLiveEvent || now - lastLiveSaveAt >= 15e3) {
      lastLiveSaveAt = now;
      __srvCtx.save();
    }
    const nx = m.events[curF.pos];
    const d = computeLiveEventDelayMs(e, nx, __srvCtx.db.settings);
    timers[id] = setTimeout(step, d);
  };
  step();
}

function pushLive(id, obj) {
  const l = live[id];
  if (!l || !l.clients.size) return;
  const msgId = obj?.type === "event" && Number.isFinite(Number(obj?.e?.i)) ? `id: ${Number(obj.e.i)}\n` : "";
  const s = msgId + "data: " + JSON.stringify(obj) + "\n\n";
  for (const r of [...l.clients]) {
    if (r.writableEnded || r.destroyed) {
      l.clients.delete(r);
      continue;
    }
    try {
      r.write(s);
      r.flush?.();
    } catch {
      l.clients.delete(r);
    }
  }
}

var finishingMatches = new Set<string>();

async function finish(id, opts: { recovery?: boolean } = {}) {
  if (finishingMatches.has(id)) return;
  if (timers[id]) {
    clearTimeout(timers[id]);
    delete timers[id];
  }
  const f = __srvCtx.fx(id);
  const m = __srvCtx.getMatch(id) || (__srvCtx.pgActive ? await __srvCtx.ensureMatch(id) : null);
  if (!f || !m || f.status === "done") return;
  const isRecovery = !!opts?.recovery;
  finishingMatches.add(id);
  try {
  const finishMf = __srvCtx.resolveMatchFormat(f);
  const finishHtThr = finishMf.breakMinutes.length ? finishMf.breakMinutes[0] + 1 : Infinity;
  if (!isRecovery && !m.light && Array.isArray(m.events) && (f.pos || 0) < m.events.length) {
    for (let idx = f.pos || 0; idx < m.events.length; idx++) {
      const ev = m.events[idx];
      __srvCtx.tgEvent(f, ev);
      if (ev?.type === "halftime" || (Number(ev?.min) >= finishHtThr && !f.tgInterviewsSent?.halftime)) {
        __srvCtx.tgSendMatchInterviews(f, m, "halftime");
      }
    }
  }
  if (Array.isArray(m.events) && m.events.length > 0) {
    const [rh, ra] = rescore(m.events);
    f.final = [rh, ra];
    f.hg = rh;
    f.ag = ra;
    f.pos = m.events.length;
  } else if (Array.isArray(f.final) && f.final.length >= 2) {
    f.hg = Number(f.final[0]) || 0;
    f.ag = Number(f.final[1]) || 0;
  } else {
    f.hg = Number(f.hg) || 0;
    f.ag = Number(f.ag) || 0;
    f.final = [f.hg, f.ag];
  }
  f.hold = null;
  f._genToken = null;
  f.err = "";
  f.genProgress = null;
  if (isRecovery && m.stats && m.stats.teams) {
    f.st = m.stats;
  } else {
    f.st = computeStats(m.events, m.ctx, { final: true });
    if (m.light) applyLightStats(f.st, m.lightStats, m.ctx);
    applyMatchEnergyToStats(f.st, m, f);
    m.stats = f.st;
  }
  const hadPenBefore = !!f.pen;
  const tbFinish = __srvCtx.resolveMatchTieBreakerRule(f);
  if (!isRecovery && !f.pen && ((f.hg === f.ag && tbFinish.hasShootout) || tbFinish.alwaysShootout)) {
    f.pen = shootout(f, m, { kicksPerSide: tbFinish.shootoutKicks });
  }
  if (!isRecovery) __srvCtx.checkPlayoffShootout(f, m);
  if (!isRecovery && !hadPenBefore && f.pen?.kicks?.length) {
    appendShootoutEventsToMatch(f, m, true);
  }
  const HName = __srvCtx.sideDisplayName(f, "home"), AName = __srvCtx.sideDisplayName(f, "away");
  const cH = __srvCtx.getCoachForTeam(f.home), cA = __srvCtx.getCoachForTeam(f.away);
  if (!(isRecovery && Array.isArray(m.ratings) && m.ratings.length > 0)) {
    const skipFinishRatingsLLM = !m.light && !m.fallback && Number(f.aiCalls || 0) > 0;
    const aiRatingRes = await __srvCtx.computeMatchRatingsWithAI(m, f, HName, AName, { skipLLM: skipFinishRatingsLLM });
    m.ratings = aiRatingRes.ratings;
    m.ratingsSource = aiRatingRes.source;
    if (aiRatingRes.aiMotmId) m.aiMotmId = aiRatingRes.aiMotmId;
    const existingIvMotmSamePlayer = m.interviews?.motm?.qa?.length && (!aiRatingRes.aiMotmId || String(m.interviews.motm.playerId) === String(aiRatingRes.aiMotmId));
    if (existingIvMotmSamePlayer) {
      m.aiMotmInterview = {
        headline: m.interviews.motm.headline,
        quote: m.interviews.motm.quote,
        qa: m.interviews.motm.qa,
        tacticsComment: "",
        mood: m.interviews.motm.mood || "blunt"
      };
    } else if (aiRatingRes.aiMotmInterview) {
      m.aiMotmInterview = aiRatingRes.aiMotmInterview;
    } else if (!m.aiMotmInterview && m.interviews?.motm?.quote) {
      m.aiMotmInterview = {
        headline: m.interviews.motm.headline,
        quote: m.interviews.motm.quote,
        qa: Array.isArray(m.interviews.motm.qa) ? m.interviews.motm.qa : [],
        tacticsComment: "",
        mood: m.interviews.motm.mood || "blunt"
      };
    }
  }
  if (!(isRecovery && m.motm)) {
    m.motm = __srvCtx.getMatchMotm(m, f, HName, AName, cH, cA);
  }
  if (m.motm) f.motm = { pid: m.motm.pid, name: m.motm.name, pos: m.motm.pos, teamId: m.motm.teamId, teamName: m.motm.teamName, rating: m.motm.rating };
  if (!m.interviews) {
    if (!isRecovery && __srvCtx.hasLLM() && m.light) {
      try {
        m.interviews = await __srvCtx.generateMatchInterviewsWithAI({
          fixture: f,
          events: m.events || [],
          ctx: m.ctx || {},
          light: !!m.light,
          lightStats: m.lightStats,
          finalScore: [Number(f.hg ?? 0), Number(f.ag ?? 0)]
        });
      } catch (ivErr: any) {
        console.warn("finish AI interviews error:", ivErr?.message || ivErr);
      }
    }
    if (!m.interviews) {
      m.interviews = __srvCtx.buildFallbackMatchInterviews({
        fixture: f,
        events: m.events || [],
        ctx: m.ctx || {},
        homeName: HName,
        awayName: AName,
        coachHome: cH,
        coachAway: cA,
        motm: m.motm,
        finalScore: [Number(f.hg ?? 0), Number(f.ag ?? 0)]
      });
    }
  } else if (m.motm && !isRecovery) {
    m.interviews.motm = {
      playerId: m.motm.pid,
      playerName: m.motm.name,
      pos: m.motm.pos,
      teamId: m.motm.teamId,
      teamName: m.motm.teamName,
      teamLogo: m.motm.teamLogo,
      rating: m.motm.rating,
      headline: m.motm.headline,
      quote: m.motm.interview?.quote || m.interviews.motm?.quote || "",
      qa: __srvCtx.normalizeQaList(m.motm.interview?.qa, 1, 4).length ? __srvCtx.normalizeQaList(m.motm.interview?.qa, 1, 4) : (m.interviews.motm?.qa || []),
      tacticsComment: "",
      mood: m.motm.interview?.mood || m.motm.mood || "blunt"
    };
  }
  if (!isRecovery) await __srvCtx.putMatchNow(id, m);
  f.status = "done";
  if (Array.isArray(m.events) && m.events.length > 0) {
    let htH = 0, htA = 0;
    const hasHtMarker = m.events.some((ev: any) => ev.type === "halftime");
    const firstBreakMin = finishMf.breakMinutes?.[0] ?? finishMf.totalMinutes;
    for (const ev of m.events) {
      if (ev.type === "halftime") break;
      if (!hasHtMarker && Number(ev.min || 0) > firstBreakMin) break;
      if (ev.type === "goal" || ev.type === "own_goal") {
        if (ev.team === "home") htH++;
        else if (ev.team === "away") htA++;
      }
    }
    f.ht = [htH, htA];
    const lateGoalCut = Math.round((finishMf.totalMinutes || 90) * 0.83);
    f.lateGoal75 = m.events.some((ev: any) => (ev.type === "goal" || ev.type === "own_goal") && Number(ev.min || 0) >= lateGoalCut);
  }
  let settledStadium: any = null;
  const runSafe = (label: string, fn: () => any) => {
    try {
      return fn();
    } catch (err: any) {
      console.error(`finish(${id}) ${label}:`, err?.message || err);
      return null;
    }
  };
  runSafe("predictions", () => settlePredictionsForFixture(__srvCtx.getAdsCtx(), f));
  runSafe("refereeStats", () => __srvCtx.updateRefereeStats(f, m.events, m));
  runSafe("finesAndFairPlay", () => processMatchFinesAndFairPlay(__srvCtx.getFinesCtx(), f, m));
  runSafe("matchBonuses", () => settleMatchBonuses(__srvCtx.getBonusesCtx(), f, m));
  settledStadium = runSafe("stadium", () => settleMatchdayStadium(__srvCtx.getStadiumActCtx(), f, m));
  runSafe("morale", () => updateMoraleAfterMatch(__srvCtx.getMoraleCtx(), f, m));
  if (f.comp === "cup") runSafe("advanceCup", () => __srvCtx.advanceCup());
  if (String(f.comp || "").startsWith("tournament_")) runSafe("advanceTournament", () => advanceSeasonalTournament(__srvCtx.getCampsCtx(), f.comp));
  const isFriendlyMatch = f.comp === __srvCtx.FRIENDLY_COMP;
  const isNationalMatch = f.comp === "national" || f.comp === "national_u21";
  const skipClubDisc = isFriendlyMatch || isNationalMatch;
  const linkedNt = __srvCtx.findLinkedNationalMatchByFixture(f);
  if (linkedNt) {
    linkedNt.m.status = "done";
    linkedNt.m.hg = f.hg;
    linkedNt.m.ag = f.ag;
    linkedNt.m.pen = f.pen || null;
    linkedNt.m.fixtureId = f.id;
  }
  const matchComp = __srvCtx.normDiscComp(f.comp);
  const isTrnMatch = __srvCtx.isTournamentCompId(matchComp);
  if (!skipClubDisc && matchComp) {
    const servedPids = new Set<string>();
    const servePlayerBan = (p: any) => {
      if (!p || servedPids.has(p.id)) return;
      servedPids.add(p.id);
      if (p.banByComp?.[matchComp]?.left > 0) {
        p.banByComp[matchComp].left--;
        if (p.banByComp[matchComp].left <= 0) delete p.banByComp[matchComp];
      }
      if (!isTrnMatch && (p.banLeft || 0) > 0) {
        p.banLeft--;
        if (p.banLeft <= 0 && !(p.banUntil && p.banUntil >= f.date)) {
          p.banReason = "";
          p.banLabel = "";
        }
      }
    };
    for (const s of ["home", "away"]) {
      for (const pid of Object.keys(m.ctx?.names || {})) {
        if (m.ctx.pidSide[pid] !== s) continue;
        const p = __srvCtx.player(pid);
        if (p && !m.ctx.lineup[s].starters.includes(pid) && !m.ctx.lineup[s].bench.includes(pid)) {
          servePlayerBan(p);
        }
      }
      for (const p of __srvCtx.squadOf(f[s])) {
        if (!f.st.players[p.id]) servePlayerBan(p);
      }
      for (const d of Object.values(__srvCtx.db.staffDiscipline || {}) as any[]) {
        if (d.tid !== f[s]) continue;
        if (d.byComp?.[matchComp]?.banLeft > 0) {
          d.byComp[matchComp].banLeft--;
          if (d.byComp[matchComp].banLeft <= 0) {
            d.byComp[matchComp].banLeft = 0;
            d.byComp[matchComp].reason = "";
          }
        }
        if (!isTrnMatch && (d.banLeft || 0) > 0) {
          d.banLeft--;
          if (d.banLeft <= 0) d.reason = "";
        }
      }
    }
  }
  for (const e of m.events || []) {
    if (e.person && (e.type === "yellow" || e.type === "red")) {
      if (skipClubDisc || !matchComp) continue;
      const tid = f[e.team];
      if (!tid) continue;
      const d = __srvCtx.getDisc(tid, e.person);
      const dc = d.byComp[matchComp] ||= { yc: 0, banLeft: 0, reason: "" };
      if (e.type === "yellow") {
        dc.yc = (dc.yc || 0) + 1;
        if (dc.yc % 4 === 0) {
          dc.banLeft = Math.max(dc.banLeft || 0, 1);
          dc.reason = "перебор жёлтых карточек";
        }
      } else {
        dc.banLeft = Math.max(dc.banLeft || 0, e.ban_matches || 1);
        dc.reason = String(e.text || "удаление").slice(0, 100);
      }
      continue;
    }
    const p = __srvCtx.player(e.pids?.[0]);
    if (!p) continue;
    if (e.type === "injury" && (e.out_days === void 0 || e.out_days > 0)) {
      const days = e.out_days || 14;
      p.out = { until: __srvCtx.addDays(f.date, days), days, label: __srvCtx.daysLabel(days), reason: e.text.slice(0, 120) };
    }
    if (skipClubDisc || !matchComp) continue;
    if (e.type === "red") {
      if (!isTrnMatch && e.ban_days) {
        p.banUntil = __srvCtx.addDays(f.date, e.ban_days);
        p.banLabel = __srvCtx.daysLabel(e.ban_days);
        p.banReason = "прямая красная карточка";
      } else if (!isTrnMatch && e.ban_all) {
        p.banLeft = Math.max(p.banLeft || 0, e.ban_matches || 1);
        p.banReason = "прямая красная карточка (все турниры)";
        p.banLabel = `${p.banLeft} ${__srvCtx.ruPlural(p.banLeft, "матч", "матча", "матчей")}`;
      } else {
        p.banByComp ||= {};
        const cur = p.banByComp[matchComp] || { left: 0, reason: "", label: "" };
        const bm = e.ban_matches || 1;
        cur.left = Math.max(cur.left || 0, bm);
        cur.reason = /вторая\s+ж[её]лтая|2-я\s+ж[её]лтая|две\s+ж[её]лтые/i.test(String(e.text || ""))
          ? "удаление (две жёлтые карточки)"
          : "прямая красная карточка";
        cur.label = `${cur.left} ${__srvCtx.ruPlural(cur.left, "матч", "матча", "матчей")}`;
        p.banByComp[matchComp] = cur;
      }
    }
    if (e.type === "yellow") {
      p.ycByComp ||= {};
      p.ycByComp[matchComp] = (p.ycByComp[matchComp] || 0) + 1;
      if (p.ycByComp[matchComp] % 4 === 0) {
        p.banByComp ||= {};
        const cur = p.banByComp[matchComp] || { left: 0, reason: "", label: "" };
        cur.left = Math.max(cur.left || 0, 1);
        if (!cur.reason) cur.reason = "перебор жёлтых карточек";
        cur.label = `${cur.left} ${__srvCtx.ruPlural(cur.left, "матч", "матча", "матчей")}`;
        p.banByComp[matchComp] = cur;
      }
    }
  }
  if (!isRecovery) runSafe("pruneLineups", () => __srvCtx.pruneUnavailableFromSavedLineups());
  __srvCtx.invalidateAgg();
  runSafe("advanceCup2", () => __srvCtx.advanceCup());
  if (__srvCtx.pgActive) {
    const fxPos = (__srvCtx.db.fixtures || []).indexOf(f);
    await __srvCtx.pgWriteFixtureNow(id, f, fxPos >= 0 ? fxPos : 0);
  }
  if (!isRecovery) {
    __srvCtx.saveNow(true);
    if (__srvCtx.pgActive) await __srvCtx.pgFlush(() => __srvCtx.db);
  }
  if (!isRecovery && !skipClubDisc) __srvCtx.checkForeignInterestAfterMatch(__srvCtx.db, m, f).then((newOffers) => {
    __srvCtx.save();
    if (newOffers && newOffers.length > 0) {
      for (const o of newOffers) {
        const oKindLabel = o.type === "loan" ? "аренду" : "полноценный трансфер";
        __srvCtx.tgComp(f?.comp || "rpl", `🌍 <b>Трансферный интерес из-за рубежа!</b>
Клуб «${__srvCtx.esc(o.buyerClub)}» (${__srvCtx.esc(o.buyerCountry)}) предлагает ${oKindLabel} по игроку <b>${__srvCtx.esc(o.playerName)}</b> («${__srvCtx.esc(o.clubName)}») на сумму <b>${__srvCtx.esc(o.fee)}</b>!
<i>«${__srvCtx.esc(o.scoutReport)}»</i>`, { ruleKey: "transfersAndNews", kind: "foreign_offer", onlyMatchTv: true });
      }
    }
  }).catch((err) => console.error("Ошибка проверки скаутов:", err));
  const st = f.st;
  if (!isRecovery && !hadPenBefore && f.pen?.kicks?.length) {
    __srvCtx.tgShootout(f);
  }
  let lightHighlights = "";
  if (m.light && Array.isArray(m.events) && m.events.length > 0) {
    const keyEvs = m.events.filter((ev: any) => ["goal", "own_goal", "red", "second_yellow", "penalty_miss"].includes(ev.type));
    if (keyEvs.length) {
      lightHighlights = "\n" + keyEvs.map((ev: any) => `${__srvCtx.TGI[ev.type] || "•"} ${ev.min}' ${__srvCtx.esc(ev.text || ev.players?.[0] || "")}`).join("\n");
    }
  }
  const motEnd = __srvCtx.getMatchOfTheTourInfo(f);
  const motEndLine = motEnd.isMatchOfTheTour ? `⭐ <b>МАТЧ ТУРА${motEnd.reason ? ` · ${__srvCtx.esc(motEnd.reason)}` : ""}</b>\n` : "";
  const closedEndLine = __srvCtx.isClosedFriendly(f) ? `🔒 <i>Закрытый формат (только в боте команд)</i>\n` : "";
  const attRec = f.attendance || settledStadium;
  const attLine = attRec && (attRec.total || attRec.totalAttendance)
    ? `\n👥 <b>Посещаемость:</b> ${Number(attRec.total ?? attRec.totalAttendance).toLocaleString("ru-RU")} / ${Number(attRec.capacity || 0).toLocaleString("ru-RU")} зрит. (${attRec.pct ?? attRec.fillPct ?? 0}%) · 🚌 <b>Гостевых болельщиков:</b> ${Number(attRec.awayFans || 0).toLocaleString("ru-RU")}${attRec.showHighlights ? `\n🎭 <b>Шоу на стадионе:</b> ${__srvCtx.esc(attRec.showHighlights)}` : ""}`
    : "";
  if (!isRecovery) {
    __srvCtx.tgMatchBroadcast(f, f?.comp || "rpl", `${closedEndLine}${motEndLine}🏁 <b>Итог: ${__srvCtx.esc(HName)} ${f.hg}:${f.ag} ${__srvCtx.esc(AName)}</b>${f.pen ? ` (пен. ${f.pen.hg}:${f.pen.ag})` : ""}
Владение ${st.poss[0]}–${st.poss[1]}, удары ${st.teams.home.sh}–${st.teams.away.sh}, xG ${st.teams.home.xg}–${st.teams.away.xg}${attLine}${lightHighlights}${__srvCtx.db.settings.siteUrl ? `
${__srvCtx.esc(__srvCtx.db.settings.siteUrl)}/#/match/${id}` : ""}`, { ruleKey: "liveMatchEvents", kind: "match_final" });
    if (__srvCtx.tgSendMatchInterviews(f, m, "postMatch")) {
      __srvCtx.save();
    }
    pushLive(id, { type: "end" });
    delete timers[id];
    void __srvCtx.maybeSendRoundAwardsToTg(f);
  }
  __srvCtx.maybeAutoStartSeasonBreak();
  } finally {
    finishingMatches.delete(id);
  }
}

function shootout(f, m: any = null, opts?: { kicksPerSide?: number }) {
  const r = __srvCtx.rng(`${f.id}_${f.hg ?? 0}_${f.ag ?? 0}_pen`);
  const matchObj = m || __srvCtx.getMatch(f.id) || null;
  const hPart = __srvCtx.getShootoutParticipants(f, matchObj, "home", r);
  const aPart = __srvCtx.getShootoutParticipants(f, matchObj, "away", r);
  const hName = __srvCtx.tn(f.home), aName = __srvCtx.tn(f.away);
  const kicksPerSide = __srvCtx.clamp(Math.round(Number(opts?.kicksPerSide) || __srvCtx.resolveMatchTieBreakerRule(f).shootoutKicks || 5), 1, 10);
  let h = 0, a = 0;
  let hTaken = 0, aTaken = 0;
  const kicks: any[] = [];
  const pick = <T,>(arr: T[]): T => arr[Math.floor(r() * arr.length)];
  const executeKick = (side: "home" | "away", roundNum: number) => {
    const isHome = side === "home";
    const takers = isHome ? hPart.takers : aPart.takers;
    const oppGk = isHome ? aPart.gk : hPart.gk;
    const idx = isHome ? hTaken++ : aTaken++;
    const taker = takers[idx % takers.length] || { id: null, name: isHome ? `Игрок «${hName}»` : `Игрок «${aName}»`, pos: "ЦФ" };
    const tName = taker.name || "Игрок";
    const gkName = oppGk?.name || "вратарь";
    const teamName = isHome ? hName : aName;
    const takerPerf = Number(taker.avgRating || (Number(taker.rating) > 0 && Number(taker.rating) <= 10.5 ? taker.rating : 0));
    const gkPerf = Number(oppGk?.avgRating || (Number(oppGk?.rating) > 0 && Number(oppGk?.rating) <= 10.5 ? oppGk.rating : 0));
    const formBonus = (takerPerf > 0 ? (takerPerf - 6.7) * 0.025 : 0) - (gkPerf > 0 ? (gkPerf - 6.7) * 0.02 : 0) + Math.min(0.03, (Number(taker.goals) || 0) * 0.004);
    const posBonus = taker.pos === "ЦФ" || taker.pos === "АП" ? 0.04 : taker.pos === "ЦЗ" || taker.pos === "ВР" ? -0.05 : 0;
    const scoreProb = __srvCtx.clamp(0.76 + formBonus + posBonus, 0.64, 0.85);
    const roll = r();
    let outcome: "goal" | "saved" | "post" | "miss" = "goal";
    let scored = false;
    if (roll < scoreProb) {
      scored = true;
      outcome = "goal";
      if (isHome) h++;
      else a++;
    } else {
      const missRoll = r();
      if (missRoll < 0.62) outcome = "saved";
      else if (missRoll < 0.82) outcome = "post";
      else outcome = "miss";
    }
    const scoreAfter: [number, number] = [h, a];
    let text = "";
    if (outcome === "goal") {
      text = pick([
        `${tName} хладнокровно разводит мяч и ${gkName} по разным углам — точный удар низом в левый угол!`,
        `${tName} мощно пробивает под перекладину — ${gkName} угадал направление, но дотянуться шансов не было!`,
        `${tName} уверенно реализует 11-метровый, отправляя мяч в правую девятку ворот ${gkName}!`,
        `Пауза перед ударом — и ${tName} мягко отправляет мяч в угол, пока ${gkName} валится в противоположную сторону!`,
        `${tName} бьёт впритирку со штангой — ${gkName} кончиками пальцев касается мяча, но тот всё равно в сетке!`
      ]);
    } else if (outcome === "saved") {
      text = pick([
        `${gkName} вытягивается в струнку и тащит сложнейший удар ${tName} из нижнего угла! Сейв!`,
        `${tName} пробил в правый угол, но ${gkName} заранее прочитал замысел и намертво отразил мяч!`,
        `Сейв! ${gkName} реагирует ногами на удар ${tName} почти по центру ворот и спасает свою команду!`,
        `${gkName} выигрывает дуэль нервов у ${tName}, в эффектном прыжке переводя мяч мимо штанги!`
      ]);
    } else if (outcome === "post") {
      text = pick([
        `Каркас ворот! ${tName} отправляет ${gkName} в другой угол, но мяч со звоном сотрясает штангу и отскакивает в поле!`,
        `Перекладина! ${tName} целил в самую девятку, но взял чуть выше — мяч отскакивает от каркаса!`
      ]);
    } else {
      text = pick([
        `Мимо! ${tName} пытается пробить на силу, но мяч уходит значительно выше перекладины!`,
        `Неточно! ${tName} не попадает в створ — мяч прокатывается в сантиметрах от левой штанги!`
      ]);
    }
    kicks.push({
      kickNum: kicks.length + 1,
      round: roundNum,
      side,
      teamId: f[side],
      teamName,
      takerPid: taker.id || null,
      takerName: tName,
      gkPid: oppGk?.id || null,
      gkName,
      scored,
      outcome,
      scoreAfter,
      text
    });
  };
  for (let roundNum = 1; roundNum <= kicksPerSide; roundNum++) {
    executeKick("home", roundNum);
    const homeRemAfterH = kicksPerSide - hTaken;
    const awayRemAfterH = kicksPerSide - aTaken;
    if (h - a > awayRemAfterH || a - h > homeRemAfterH) break;
    executeKick("away", roundNum);
    const homeRemAfterA = kicksPerSide - hTaken;
    const awayRemAfterA = kicksPerSide - aTaken;
    if (h - a > awayRemAfterA || a - h > homeRemAfterA) break;
  }
  let sdRound = kicksPerSide + 1;
  while (h === a && sdRound <= kicksPerSide + 15) {
    executeKick("home", sdRound);
    executeKick("away", sdRound);
    sdRound++;
  }
  if (h === a) {
    executeKick("home", sdRound);
    if (h === a) {
      const last = kicks[kicks.length - 1];
      h++;
      if (last) {
        last.scored = true;
        last.outcome = "goal";
        last.scoreAfter = [h, a];
        last.text = `${last.takerName} точным ударом под перекладину приносит победу своей команде в затянувшейся серии!`;
      }
    }
  }
  return { hg: h, ag: a, winner: h > a ? "home" : "away", kicks };
}

function appendShootoutEventsToMatch(f: any, m: any, emitLive = false) {
  if (!m || !Array.isArray(m.events) || !f?.pen?.kicks?.length) return;
  if (m.events.some((ev: any) => String(ev.type || "").startsWith("pen_shootout"))) return;
  const hScore = f.hg ?? 0;
  const aScore = f.ag ?? 0;
  const ftEv = [...m.events].reverse().find((ev: any) => ev.type === "fulltime");
  const schedMin = __srvCtx.resolveMatchFormat(f).totalMinutes || 90;
  const baseMin = ftEv ? Math.max(schedMin, Number(ftEv.min) || schedMin) : schedMin;
  const playedEt = !!(m?.ctx?.playedExtraTime || (__srvCtx.resolveMatchTieBreakerRule(f).hasExtraTime && baseMin > schedMin));
  const phaseLabel = playedEt ? "Дополнительное время" : "Основное время";
  const introText = hScore === aScore
    ? `${phaseLabel} завершилось вничью (${hScore}:${aScore}). Победитель определится в серии послематчевых пенальти!`
    : `Матч завершён со счётом ${hScore}:${aScore}, но по регламенту встречи проводится послематчевая серия пенальти!`;
  let idx = m.events.length;
  const startEv = {
    i: idx++,
    min: baseMin,
    sec: 59,
    team: "none",
    type: "pen_shootout_start",
    players: [],
    pids: [],
    score: [hScore, aScore],
    penKickLabel: "Серия",
    text: introText
  };
  m.events.push(startEv);
  if (emitLive) pushLive(f.id, { type: "event", e: startEv });
  for (const k of f.pen.kicks) {
    const evType = k.scored ? "pen_shootout_goal" : k.outcome === "saved" ? "pen_shootout_save" : "pen_shootout_miss";
    const statusLabel = k.scored ? "ГОЛ" : k.outcome === "saved" ? "СЕЙВ" : "ПРОМАХ";
    const ev = {
      i: idx++,
      min: baseMin,
      sec: 59,
      team: k.side,
      type: evType,
      players: [k.takerName, k.gkName].filter(Boolean),
      pids: [k.takerPid, k.gkPid].filter(Boolean),
      score: [hScore, aScore],
      penScore: k.scoreAfter,
      penKickLabel: `Пен. ${k.round}`,
      text: `Удар ${k.round} (${k.teamName}) · ${statusLabel}! ${k.text} (Счёт серии: ${k.scoreAfter[0]}:${k.scoreAfter[1]})`
    };
    m.events.push(ev);
    if (emitLive) pushLive(f.id, { type: "event", e: ev });
  }
  f.pos = m.events.length;
}

function resumeLive() {
  let touched = false;
  for (const f of __srvCtx.db.fixtures) {
    if (!["live", "generating", "queued"].includes(f.status)) continue;
    if (isOwnedByOtherInstance(f)) continue;
    if (f.status === "live" && __srvCtx.getMatch(f.id)) {
      f._ownerId = __srvCtx.INSTANCE_ID;
      f._ownerAt = Date.now();
      __srvCtx.pgRefreshOwner(f.id, __srvCtx.INSTANCE_ID);
      startLive(f.id);
      touched = true;
    } else if (f.status === "generating" && f.hold && __srvCtx.getMatch(f.id)?.events?.length) {
      const fid = f.id;
      const waitMs = Math.max(0, f.hold - Date.now());
      if (waitMs > 2147483647) {
        f.status = "scheduled";
        f.hold = null;
        f._ownerId = null;
        f._ownerAt = 0;
        touched = true;
      } else {
        f._ownerId = __srvCtx.INSTANCE_ID;
        f._ownerAt = Date.now();
        __srvCtx.pgRefreshOwner(f.id, __srvCtx.INSTANCE_ID);
        if (timers[fid]) clearTimeout(timers[fid]);
        timers[fid] = setTimeout(() => beginLive(fid), waitMs);
        touched = true;
      }
    } else {
      f.status = "scheduled";
      f.hold = null;
      f._genToken = null;
      f._ownerId = null;
      f._ownerAt = 0;
      touched = true;
    }
  }
  if (touched) __srvCtx.save();
}
}
