// The model and thinking level are separate choices in Gemini, even when named together.
const LEVELS = new Map([
  ["low", "low"], ["낮음", "low"], ["낮게", "low"],
  ["medium", "medium"], ["중간", "medium"], ["보통", "medium"], ["매체", "medium"],
  ["high", "high"], ["높음", "high"], ["높게", "high"],
]);

export const LEVEL_NAMES = Object.fromEntries(LEVELS);

export function thinkingLevelOf(value) {
  const label = String(value ?? "").trim().toLowerCase()
    .replace(/^(?:thinking(?: level)?|사고 수준|추론 수준)\s*[:：]?\s*/u, "");
  return LEVELS.get(label) ?? null;
}

export function geminiOptions({ model, thinkingLevel, tool, deepResearch, checkOnly, background } = {}) {
  model = model?.trim() || null;
  tool = tool?.trim() || null;
  const level = thinkingLevelOf(thinkingLevel);
  if (thinkingLevel != null && !level) {
    throw new Error("사고 수준은 low, medium, high 중 하나로 지정해 주세요.");
  }
  const suffix = model?.match(/^(.+?)[\s(/:·-]+([a-z가-힣]+)\)?$/iu);
  const combined = thinkingLevelOf(suffix?.[2]);
  if (combined) model = suffix[1].trim();
  if (combined && level && combined !== level) {
    throw new Error("모델 이름과 별도 옵션의 사고 수준이 다릅니다. 하나만 지정해 주세요.");
  }
  thinkingLevel = level || combined;
  if (thinkingLevel && (!model || /^(?:auto(?:matic)?|자동)(?:\s*모드)?$/i.test(model))) {
    throw new Error("사고 수준을 쓰려면 모델도 직접 지정해 주세요. 예: --model Neon --thinking high");
  }
  if (/^(?:deep\s*research|딥\s*리서치|심층\s*(?:연구|리서치))$/iu.test(tool)) {
    deepResearch = true;
    tool = null;
  }
  if (deepResearch && tool) throw new Error("Deep Research와 다른 도구는 동시에 지정할 수 없습니다.");
  if (checkOnly && (tool || background)) throw new Error("선택 확인은 모델·사고 수준·Deep Research에만 사용할 수 있습니다.");
  if (background && !deepResearch) throw new Error("백그라운드 실행은 Deep Research에만 사용할 수 있습니다.");
  return { model, thinkingLevel, tool, deepResearch: !!deepResearch, checkOnly: !!checkOnly, background: !!background };
}
