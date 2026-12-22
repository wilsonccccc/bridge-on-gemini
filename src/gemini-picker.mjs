// Send / stop are looked up inside the input area only: sidebar buttons carry chat titles
// ("이메일 전송 실패 원인 옵션 더보기"), so a page-wide label match can hit one of those instead.
export const INPUT_AREA = `(document.querySelector("input-area-v2") || document)`;
export const STOP_BUTTON = `[...${INPUT_AREA}.querySelectorAll("button:has(mat-icon[fonticon='stop']), button[aria-label*='중지'], button[aria-label*='Stop'], button.stop-button, button.send-button.stop")].find((b) => b.getBoundingClientRect().width > 0)`;

// Runs inside Gemini's own model menu. Limit reads to picker labels and selected/disabled state.
// Keep this function self-contained so it can run unchanged in a local HTML fixture.
export async function modelMenu({ action, label, levelNames }) {
  const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
  const visible = el => el && el.getBoundingClientRect().width > 0;
  const all = (selector, root = document) => [...root.querySelectorAll(selector)].filter(visible);
  const title = el => (el?.innerText || el?.getAttribute("aria-label") || "").trim().replace(/\s+/g, " ");
  const checked = el => el.matches('[aria-checked="true"], [aria-pressed="true"], [aria-selected="true"], :checked, .selected, .is-selected') ||
    Boolean(el.querySelector('mat-icon[fonticon="check"], [data-test-id="selected-icon"], input:checked'));
  const locked = el => Boolean(el.disabled || el.matches('[aria-disabled="true"], [disabled]') ||
    el.querySelector('mat-icon[fonticon^="lock"], [data-test-id*="locked"], [aria-label="잠김"], [aria-label="Locked"]'));
  const modal = ".cdk-overlay-container";
  const rootSelector = "[data-test-id='gem-mode-menu']";
  const trigger = () => all("[data-test-id='bard-mode-menu-button'], bard-mode-switcher button")[0];
  const expanded = () => all(rootSelector + ", " + modal + " [role=menu], " + modal + " gem-menu");
  const close = async () => {
    for (let i = 0; i < 3 && expanded().length; i++) {
      (document.activeElement || document.body).dispatchEvent(new KeyboardEvent("keydown", {
        key: "Escape", code: "Escape", keyCode: 27, bubbles: true,
      }));
      await sleep(170);
    }
    if (expanded().length) throw new Error("Gemini 모델 메뉴를 닫지 못했습니다.");
  };
  if (action === "close") return close();
  const level = el => {
    // Only take a dedicated label, never a word in a model description ("high performance").
    const names = [(el.innerText || "").split("\n")[0], el.getAttribute("aria-label"), el.value];
    for (const name of names) {
      const key = String(name || "").trim().toLowerCase().replace(/^(?:thinking(?: level)?|사고 수준|추론 수준)\s*[:：]?\s*/u, "");
      if (Object.hasOwn(levelNames, key)) return levelNames[key];
    }
    return null;
  };
  const levelControls = () => {
    const roots = [...expanded(), ...all("bard-mode-switcher, [data-test-id*='thinking-level'], [data-test-id*='thinking-mode']")];
    const controls = roots.flatMap(root => [root, ...all("button, [role=radio], [role^=menuitem], [role=option], [role=tab], input[type=radio]", root)]);
    return [...new Set(controls)].filter(el => level(el) && (el.matches("button, input, [role]") || checked(el)));
  };
  const modelRows = () => {
    const nodes = all(rootSelector + " [role=menuitemradio], " + rootSelector + " [role=radio]");
    return nodes.filter(el => !level(el) && title(el));
  };
  if (!expanded().length && !(action === "level" && levelControls().some(el => level(el) === label))) {
    for (let i = 0; i < 40 && !trigger(); i++) await sleep(250);
    const opener = trigger();
    if (!opener || locked(opener)) throw new Error("Gemini 모델 메뉴 버튼을 찾지 못했습니다.");
    opener.click();
    for (let i = 0; i < 20 && !modelRows().length; i++) await sleep(150);
  }
  const models = modelRows();
  const selected = models.find(checked);
  let levels = levelControls();
  if (!levels.length && action !== "model") {
    const more = [...expanded(), ...all("bard-mode-switcher")].flatMap(root => all("button, [aria-haspopup=menu], [aria-haspopup=true]", root))
      .find(el => !models.includes(el) && el !== trigger() && !locked(el) &&
        /thinking level|사고 수준|추론 수준/i.test(title(el) + " " + (el.getAttribute("aria-label") || "")));
    if (more) {
      more.click();
      for (let i = 0; i < 10 && !(levels = levelControls()).length; i++) await sleep(120);
    }
  }
  if (action === "model" || action === "level") {
    const item = action === "model" ? models.find(el => title(el) === label)
      : levels.find(el => level(el) === label && !locked(el));
    if (!item || locked(item)) throw new Error("선택할 수 없거나 잠긴 Gemini 항목입니다: " + label);
    if (!checked(item)) item.click();
    await sleep(300);
    return true;
  }
  const active = levels.find(checked);
  return {
    models: models.map(el => ({ label: title(el), locked: locked(el) })),
    current: selected ? title(selected) : null,
    levels: [...new Set(levels.filter(el => !locked(el)).map(level))],
    currentLevel: active ? level(active) : null,
  };
}
