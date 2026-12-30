/**
 * Freebuff Persian RTL — DOM direction applier
 *
 * Walks the rendered chat and sets `dir` on Persian text elements. Direction is
 * always applied to the text element itself, never to layout containers, so
 * English headers, rows and the message column keep their original layout.
 *
 * Developer : Hadi Mirdamadi
 * Date      : 2026-12-28
 * Version   : 1.0.0
 * Website   : hamirweb.ir
 */

(() => {
  "use strict";

  const core = globalThis.FreebuffRtlCore;
  if (!core || globalThis.__freebuffRtlInstalled) return;
  globalThis.__freebuffRtlInstalled = true;

  const RTL_ATTR = "data-freebuff-rtl";
  const OWNED_ATTR = "data-freebuff-rtl-owned";

  const PROSE_SELECTOR =
    "p, li, h1, h2, h3, h4, h5, h6, blockquote, dt, dd, figcaption, td, th, summary, caption";
  const LIST_SELECTOR = "ul, ol, table, blockquote";
  const SKIP_SELECTOR =
    "pre, code, kbd, samp, textarea, script, style, svg, math, .katex, .monaco-editor, .cm-editor, .ace_editor";
  const EDITOR_SELECTOR = ".monaco-editor, .cm-editor, .ace_editor";
  const EDITABLE_SELECTOR =
    "textarea, input[type='text'], input[type='search'], input:not([type]), [contenteditable='true'], [contenteditable='']";
  const MAX_TEXT_LENGTH = 4000;
  const FLUSH_DELAY = 80;

  /** Elements inside code editors, code blocks and similar must stay untouched. */
  function isEligible(el) {
    return Boolean(el) && el.nodeType === 1 && !(el.closest && el.closest(SKIP_SELECTOR));
  }

  /**
   * Visible prose of an element, without code, formulas and spans the app has
   * already isolated as LTR (file names, chips). Counting those Latin tokens
   * would make a Persian list look English-dominant.
   */
  function directionText(el) {
    let text = "";

    const visit = (node) => {
      if (text.length > MAX_TEXT_LENGTH) return;

      if (node.nodeType === 3) {
        text += node.nodeValue || "";
        return;
      }
      if (node.nodeType !== 1) return;

      const tag = node.tagName;
      if (tag === "CODE" || tag === "PRE" || tag === "KBD" || tag === "SAMP" || tag === "SVG" || tag === "MATH") {
        return;
      }
      if (node.classList && node.classList.contains("katex")) return;
      if (node !== el && node.getAttribute("dir") === "ltr") return;

      for (const child of node.childNodes) visit(child);
    };

    visit(el);
    return text.slice(0, MAX_TEXT_LENGTH);
  }

  /** Direction of an element, based on its own prose. */
  function directionOf(el) {
    return core.classify(directionText(el));
  }

  /**
   * Stores the direction on the element. A "neutral" result removes a mark we
   * made earlier and restores the original `dir` attribute.
   */
  function setDirection(el, direction) {
    const current = el.getAttribute(RTL_ATTR);

    if (direction === "neutral") {
      if (current === null) return;
      el.removeAttribute(RTL_ATTR);
      if (el.getAttribute(OWNED_ATTR) === "1") {
        el.removeAttribute("dir");
        el.removeAttribute(OWNED_ATTR);
      }
      return;
    }

    // Never move an element to LTR unless we were the ones who made it RTL.
    if (direction === "ltr" && current === null) return;

    if (!el.hasAttribute("dir")) el.setAttribute(OWNED_ATTR, "1");
    if (current !== direction) el.setAttribute(RTL_ATTR, direction);
    if (el.getAttribute("dir") !== direction) el.setAttribute("dir", direction);
  }

  /** Nearest ancestor that is a real box (skips purely inline wrappers). */
  function blockHost(el) {
    let current = el;
    let depth = 0;

    while (current && current.parentElement && depth < 6) {
      let display = "";
      try {
        display = window.getComputedStyle(current).display;
      } catch {}
      if (display && display !== "inline" && display !== "contents") break;
      current = current.parentElement;
      depth++;
    }

    return current;
  }

  /** Paragraphs, headings, list items, table cells, quotes and table/list wrappers. */
  function processBlock(el) {
    if (!isEligible(el) || el.isContentEditable) return;
    setDirection(el, directionOf(el));
  }

  /** Any other interface text: a sidebar label, a caption, a button title. */
  function processElement(el) {
    if (!el || el.nodeType !== 1) return;
    if (el === document.body || el === document.documentElement) return;
    if (!isEligible(el) || el.isContentEditable) return;
    if (el.matches && el.matches(EDITABLE_SELECTOR)) return;
    setDirection(el, directionOf(el));
  }

  /** Resolves the block that owns a text node and sets its direction. */
  function processText(node) {
    if (!node || node.nodeType !== 3) return;

    const text = node.nodeValue || "";
    if (!text.trim()) return;

    const parent = node.parentElement;
    if (!parent) return;
    if (parent.closest && parent.closest(SKIP_SELECTOR)) return;

    const host = blockHost(parent);
    if (!host || host === document.body || host === document.documentElement) return;
    if (host.isContentEditable) return;
    if (host.closest && host.closest(SKIP_SELECTOR)) return;

    // A neutral text node only matters when it can clear an earlier Persian mark.
    const neutral = core.classify(text) === "neutral";
    if (neutral && !host.hasAttribute(RTL_ATTR) && !parent.hasAttribute(RTL_ATTR)) return;

    processElement(host);
  }

  /** Applies text direction to every text node of a subtree. */
  function scanText(root) {
    if (!root || root.nodeType !== 1) return;

    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) processText(node);
  }

  /** Text areas, search fields and the composer take direction from their content. */
  function processEditable(el) {
    if (!el || el.nodeType !== 1) return;
    if (el.closest && el.closest(EDITOR_SELECTOR)) return;

    const type = (el.getAttribute("type") || "").toLowerCase();
    if (["password", "email", "number", "url"].includes(type)) return;

    // A line that begins with a Latin word still belongs to the Persian
    // sentence when Persian letters are present, so `dir=auto` is not enough.
    const text = el.textContent || "";
    if (/[؀-ۿ]/.test(text)) {
      if (el.getAttribute("dir") !== "rtl") el.setAttribute("dir", "rtl");
      if (el.getAttribute(RTL_ATTR) !== "rtl") el.setAttribute(RTL_ATTR, "rtl");
    } else {
      if (el.getAttribute("dir") !== "auto") el.setAttribute("dir", "auto");
      if (el.hasAttribute(RTL_ATTR)) el.removeAttribute(RTL_ATTR);
    }
  }

  /** Processes a freshly added or changed subtree. */
  function processRoot(root) {
    if (!root) return;
    if (root.nodeType === 3) return processText(root);
    if (root.nodeType !== 1) return;
    if (root.closest && root.closest(SKIP_SELECTOR)) return;

    if (root.matches) {
      if (root.matches(EDITABLE_SELECTOR)) processEditable(root);
      if (root.matches(PROSE_SELECTOR + ", " + LIST_SELECTOR)) processBlock(root);
    }

    // Re-check an element that carried our mark, so it can return to LTR.
    if (root.hasAttribute && root.hasAttribute(RTL_ATTR)) processElement(root);

    // List bullets and table columns follow the direction of their container.
    let parent = root.parentElement;
    for (let depth = 0; parent && depth < 3; depth++, parent = parent.parentElement) {
      if (parent.matches && parent.matches(LIST_SELECTOR)) processBlock(parent);
    }

    if (root.querySelectorAll) {
      root.querySelectorAll(PROSE_SELECTOR + ", " + LIST_SELECTOR).forEach(processBlock);
      root.querySelectorAll(EDITABLE_SELECTOR).forEach(processEditable);
    }

    scanText(root);
  }

  /* ------------------------------------------------------------------ *
   * Mutation queue: streamed answers change the DOM many times a second,
   * so changes are batched and applied once per frame batch.
   * ------------------------------------------------------------------ */

  const pending = new Set();
  let flushTimer = 0;

  function schedule(node) {
    if (!node) return;

    const el = node.nodeType === 3 ? node.parentElement : node;
    if (!el || el.nodeType !== 1) return;

    pending.add(el);
    if (!flushTimer) flushTimer = setTimeout(flush, FLUSH_DELAY);
  }

  function flush() {
    flushTimer = 0;
    const roots = Array.from(pending);
    pending.clear();
    for (const root of roots) {
      processRoot(root);
      const editable = root.closest && root.closest(EDITABLE_SELECTOR);
      if (editable) processEditable(editable);
    }
  }

  function observe() {
    const observer = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        if (mutation.type === "childList") {
          mutation.addedNodes.forEach(schedule);
        } else if (mutation.type === "characterData") {
          schedule(mutation.target.parentElement);
        }
      }
    });

    observer.observe(document.documentElement, {
      childList: true,
      subtree: true,
      characterData: true,
    });
  }

  function refreshActiveEditable() {
    let el = document.activeElement;
    if (!el) return;
    if (el.matches && el.matches(EDITABLE_SELECTOR)) return processEditable(el);
    const editable = el.closest && el.closest(EDITABLE_SELECTOR);
    if (editable) processEditable(editable);
  }

  function start() {
    observe();
    // Undo/redo can reset a composer's dir attribute without a DOM mutation.
    document.addEventListener("keydown", (event) => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey) return;
      const key = (event.key || "").toLowerCase();
      if (key !== "z" && key !== "y") return;
      setTimeout(refreshActiveEditable, 0);
      setTimeout(refreshActiveEditable, 80);
    }, true);
    processRoot(document.body);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start, { once: true });
  } else {
    start();
  }
})();
