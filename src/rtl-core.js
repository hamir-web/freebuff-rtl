/**
 * Freebuff Persian RTL — text direction classifier
 *
 * Decides whether a piece of text should be laid out right-to-left or left-to-right.
 * Rule: Persian/Arabic wins when its letter count is greater than or equal to the
 * Latin letter count, so an English word at the start of a Persian sentence can
 * never flip the direction.
 *
 * Developer : Hadi Mirdamadi
 * Date      : 2026-12-28
 * Version   : 1.0.0
 * Website   : hamirweb.ir
 */

(function (root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.FreebuffRtlCore = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const RTL_LETTERS =
    /[\u0590-\u05FF\u0600-\u06FF\u0700-\u074F\u0750-\u077F\u0780-\u07BF\u08A0-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]/g;
  const LATIN_LETTERS = /[A-Za-z]/g;

  const count = (text, pattern) => (text.match(pattern) || []).length;

  /**
   * Returns one of:
   *   "rtl"     Persian/Arabic dominates → align right
   *   "ltr"     Latin dominates → align left
   *   "neutral" no Persian/Arabic letters → leave the element untouched
   */
  function classify(input) {
    if (input === null || input === undefined) return "neutral";

    const text = String(input);
    if (!text) return "neutral";

    const rtlCount = count(text, RTL_LETTERS);
    if (rtlCount === 0) return "neutral";

    const latinCount = count(text, LATIN_LETTERS);
    return rtlCount >= latinCount ? "rtl" : "ltr";
  }

  function isRtl(input) {
    return classify(input) === "rtl";
  }

  return { classify, isRtl };
});
