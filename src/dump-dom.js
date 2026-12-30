/**
 * Freebuff Persian RTL — DOM diagnostic helper
 *
 * Runs inside the app window when `dump.flag` exists and reports which
 * elements received a direction mark plus the DOM chain around important
 * labels. Useful when a new Capy release changes its markup.
 *
 * Developer : Hadi Mirdamadi
 * Date      : 2026-12-28
 * Version   : 1.0.0
 * Website   : hamirweb.ir
 */

(() => {
  const out = { url: location.href, marks: [], targets: [] };

  const marked = document.querySelectorAll("[data-freebuff-rtl]");
  out.markCount = marked.length;
  out.marks = Array.from(marked)
    .slice(0, 60)
    .map((el) => ({
      tag: el.tagName,
      dir: el.getAttribute("dir"),
      cls: (el.getAttribute("class") || "").slice(0, 120),
      text: (el.textContent || "").trim().slice(0, 50),
    }));

  const describe = (el) => {
    const attributes = {};
    for (const attr of Array.from(el.attributes || [])) {
      if (attr.name === "class") continue;
      attributes[attr.name] = attr.value.slice(0, 100);
    }

    let display = "";
    let fontFamily = "";
    try {
      const style = getComputedStyle(el);
      display = style.display;
      fontFamily = style.fontFamily;
    } catch {}

    return {
      tag: el.tagName,
      dir: el.getAttribute("dir"),
      rtl: el.getAttribute("data-freebuff-rtl"),
      display,
      fontFamily: fontFamily.slice(0, 80),
      cls: (el.getAttribute("class") || "").slice(0, 260),
      attributes,
    };
  };

  // Samples of the areas that matter for the layout: sidebar rows, composer, messages.
  const samples = [
    ".group/thread",
    ".group/captain",
    "[data-slot='sidebar-thread-row']",
    "[contenteditable='true']",
    "textarea",
    "main",
  ];

  for (const selector of samples) {
    let el = null;
    try {
      el = document.querySelector(selector);
    } catch {}
    if (!el) continue;

    const chain = [];
    let current = el;
    for (let depth = 0; current && depth < 6; depth++, current = current.parentElement) {
      chain.push(describe(current));
    }
    out.targets.push({ selector, chain });
  }

  return JSON.stringify(out, null, 2);
})();
