/* BATTLE OF NAMES — 16:9 wide layout controller (v3)
   game.js が描画した DOM に後付けで適用し、16:9 画面での視認性と演出・操作性を最適化する。 */
(() => {
  const root = document.documentElement;
  const $ = (id) => document.getElementById(id);
  const DESIGN_W = 1920;
  const DESIGN_H = 1080;
  const KEY = "bon-ui-layout"; // "wide" | "classic" | null(=自動)
  if (!document.querySelector(".game-shell")) return;

  let pref = null;
  try { pref = localStorage.getItem(KEY); } catch {}

  // ---- 追加 UI ---------------------------------------------------------
  // 体力レール中央にフェーズ・ターン表示（HPバー内に名前や称号は置かず、1P/2P完全同長に）
  const rail = document.querySelector(".life-rail");
  const vitals = rail ? [...rail.querySelectorAll(".vitals")] : [];
  let center = null;
  if (vitals.length === 2) {
    center = document.createElement("div");
    center.className = "rail-center";
    center.setAttribute("aria-hidden", "true");
    center.innerHTML = "<b>VS</b><small></small>";
    vitals[0].after(center);
  }

  // レイアウト切替ボタン
  const toolbar = document.querySelector(".masthead .toolbar");
  const toggle = document.createElement("button");
  toggle.id = "layout-toggle";
  toggle.type = "button";
  toggle.title = "16:9 ワイド表示と標準表示を切り替え（L）";
  toolbar?.insertBefore(toggle, $("fullscreen"));

  // キーヒント
  const addKey = (el, key) => {
    if (!el || el.querySelector(".ui169-key")) return;
    const k = document.createElement("kbd");
    k.className = "ui169-key";
    k.textContent = key;
    el.append(k);
  };
  addKey($("fullscreen"), "F");
  addKey($("start"), "Enter");

  const legend = document.createElement("div");
  legend.className = "key-legend";
  legend.setAttribute("aria-hidden", "true");
  legend.innerHTML =
    "<span><kbd>← ↑ → ↓</kbd>作戦</span><span><kbd>Enter</kbd>開戦・再戦</span>" +
    "<span><kbd>Space</kbd>一時停止</span><span><kbd>F</kbd>全画面</span><span><kbd>L</kbd>表示切替</span>";
  document.querySelector(".game-shell").append(legend);

  // ---- フェーズ・HP被弾/回復リアクション・結界グロー・魔法剣バッジ同期 ----
  function syncPhase() {
    if (!center) return;
    const text = $("phase")?.textContent.trim() ?? "";
    const m = text.match(/^TURN\s*(\d+)/);
    center.querySelector("b").textContent = m ? "T" + m[1] : text === "決着" ? "K.O." : "VS";
    center.querySelector("small").textContent = m ? text.replace(/^TURN\s*\d+\s*／?\s*/, "") || "TURN" : text;
  }

  const prevHp = [null, null];
  function syncHpFx(side) {
    const hpEl = $("hp-" + side);
    const vEl = vitals[side];
    if (!hpEl || !vEl) return;
    const b = hpEl.querySelector("b");
    const val = b ? Number(b.textContent) : null;
    if (val === null || Number.isNaN(val)) {
      prevHp[side] = null;
      return;
    }
    if (prevHp[side] !== null && document.body.classList.contains("is-battling")) {
      if (val < prevHp[side]) {
        vEl.classList.remove("is-hit", "is-heal");
        void vEl.offsetWidth;
        vEl.classList.add("is-hit");
      } else if (val > prevHp[side]) {
        vEl.classList.remove("is-hit", "is-heal");
        void vEl.offsetWidth;
        vEl.classList.add("is-heal");
      }
    }
    prevHp[side] = val;
  }

  const fieldWrap = document.querySelector(".field-wrap");
  const domainTag = $("domain-tag");
  let hadDomain = false;
  function syncDomainFx() {
    if (!fieldWrap || !domainTag) return;
    const active = !domainTag.hidden && domainTag.textContent.trim().length > 0;
    if (active) {
      fieldWrap.dataset.domain = "active";
      if (domainTag.style.color) {
        fieldWrap.style.setProperty("--domain-color", domainTag.style.color);
      }
    } else {
      delete fieldWrap.dataset.domain;
      fieldWrap.style.removeProperty("--domain-color");
      if (hadDomain && document.body.classList.contains("is-battling")) {
        fieldWrap.classList.remove("is-shatter");
        void fieldWrap.offsetWidth;
        fieldWrap.classList.add("is-shatter");
      }
    }
    hadDomain = active;
  }

  function syncStanceFx(side) {
    const el = $("stance-" + side);
    if (!el) return;
    const txt = el.textContent || "";
    if (txt.includes("ファイアソード")) el.dataset.blade = "fire";
    else if (txt.includes("アイスソード")) el.dataset.blade = "ice";
    else if (txt.includes("サンダーソード")) el.dataset.blade = "thunder";
    else delete el.dataset.blade;
  }

  // 16:9 戦闘中は職技・武器・共鳴の詳細を自動展開、終了時は自動で閉じて入力欄をすっきり保つ
  let wasBattling = false;
  function syncBattleDetails() {
    if (!root.classList.contains("ui169")) return;
    const battling = document.body.classList.contains("is-battling");
    if (battling && !wasBattling) {
      document.querySelectorAll(".loadout-details").forEach((d) => {
        if (!d.open) d.open = true;
      });
    } else if (!battling && wasBattling) {
      document.querySelectorAll(".loadout-details").forEach((d) => {
        if (d.open) d.open = false;
      });
    }
    wasBattling = battling;
  }

  const watch = (el, fn, opts = { childList: true, characterData: true, subtree: true }) =>
    el && new MutationObserver(fn).observe(el, opts);

  [0, 1].forEach((r) => {
    watch($("hp-" + r), () => syncHpFx(r));
    watch($("stance-" + r), () => syncStanceFx(r));
  });
  watch($("phase"), syncPhase);
  watch(domainTag, syncDomainFx, { attributes: true, attributeFilter: ["hidden", "style"], childList: true, subtree: true });
  watch(document.body, syncBattleDetails, { attributes: true, attributeFilter: ["class"] });

  // ---- 戦いの記録をワイド時は常時展開 ---------------------------------
  const history = $("history");
  const keepOpen = () => {
    if (root.classList.contains("ui169") && history && !history.open) history.open = true;
  };
  if (history) {
    new MutationObserver(keepOpen).observe(history, { attributes: true, attributeFilter: ["open"] });
    history.querySelector("summary")?.addEventListener("click", (e) => {
      if (root.classList.contains("ui169")) e.preventDefault();
    });
  }

  // ---- レイアウト適用 --------------------------------------------------
  const autoWide = () => innerWidth >= 900 && innerHeight >= 480;
  function apply() {
    const wide = pref === "wide" ? true : pref === "classic" ? false : autoWide();
    root.classList.toggle("ui169", wide);
    if (wide) {
      const s = Math.min(innerWidth / DESIGN_W, innerHeight / DESIGN_H);
      root.style.setProperty("--ui-scale", String(Math.max(0.3, s)));
    } else {
      root.style.removeProperty("--ui-scale");
      if (history && history.open) history.open = false;
    }
    toggle.textContent = wide ? "▣ 16:9" : "▤ 標準";
    toggle.setAttribute("aria-pressed", String(wide));
    addKey(toggle, "L");
    keepOpen();
    syncBattleDetails();
  }
  let raf = 0;
  addEventListener("resize", () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(apply); });
  document.addEventListener("fullscreenchange", apply);

  toggle.addEventListener("click", () => {
    const wide = root.classList.contains("ui169");
    pref = wide ? "classic" : "wide";
    if ((pref === "wide") === autoWide()) pref = null;
    try { pref ? localStorage.setItem(KEY, pref) : localStorage.removeItem(KEY); } catch {}
    apply();
  });

  // ---- 追加ショートカット ---------------------------------------------
  addEventListener("keydown", (e) => {
    if (e.isComposing || e.altKey || e.ctrlKey || e.metaKey || e.repeat) return;
    const tag = e.target.tagName;
    if (["INPUT", "SELECT", "TEXTAREA", "BUTTON", "SUMMARY"].includes(tag)) return;
    if (e.key === "Enter") {
      const start = $("result")?.hidden === false ? $("rematch") : $("start");
      if (start && !start.disabled) { e.preventDefault(); start.click(); }
    } else if (e.key === "f" || e.key === "F") {
      e.preventDefault();
      $("fullscreen")?.click();
    } else if (e.key === "l" || e.key === "L") {
      e.preventDefault();
      toggle.click();
    }
  });

  syncPhase();
  syncDomainFx();
  apply();
})();
