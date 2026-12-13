import type { Cents } from './types';

export interface ParsedItem {
  name: string;
  price: Cents;
}

export interface ParsedReceipt {
  items: ParsedItem[];
  subtotal: Cents | null;
  tax: Cents;
  tip: Cents;
  total: Cents | null;
  /** Things the user should double-check. */
  warnings: string[];
}

// A price at the end of a line: "12.99", "$12.99", "12,99", "-2.00", optionally followed by a tax flag like "H" or "GST".
// OCR often reads 0 as O and 1 as l/I, so those are allowed and cleaned up below.
const PRICE_AT_END = /(-?\$?\s?[0-9OolIS]{1,5}[.,][0-9OolIS]{2})\s*[A-Z*]{0,3}\s*$/;

const SKIP = /\b(change|cash|visa|master ?card|mc|amex|debit|credit|card|tender(ed)?|auth|approval|approved|balance|account|acct|ref|terminal|trans(action)?|invoice|server|table|guests?|thank|welcome|phone|tel|www|order #|chk|check #|points|savings|you saved|loyalty)\b/i;
const TAX = /\b(tax|hst|gst|pst|qst|tvq|tps|vat)\b/i;
const TIP = /\b(tip|gratuity|service charge)\b/i;
const SUBTOTAL = /\b(sub[\s-]?total|subtl|sous[\s-]?total)\b/i;
const TOTAL = /\b(total|amount due|balance due|grand total|to pay)\b/i;

function toCents(token: string): Cents | null {
  const cleaned = token
    .replace(/[$\s]/g, '')
    .replace(/[Oo]/g, '0')
    .replace(/[lI]/g, '1')
    .replace(/S/g, '5')
    .replace(',', '.');
  const m = /^(-?)(\d+)\.(\d{2})$/.exec(cleaned);
  if (!m) return null;
  const cents = Number(m[2]) * 100 + Number(m[3]);
  return m[1] ? -cents : cents;
}

function cleanName(raw: string): string {
  return raw
    .replace(/^\s*\d+\s*[x@]\s*/i, (q) => q.trim().replace(/\s+/g, '') + ' ') // keep "2x" but tidy it
    .replace(/^[\s\d]{4,}\s+/, '') // leading SKU / item codes
    .replace(/[|_~*#=]+/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .replace(/[\s.:-]+$/, '')
    .trim();
}

/** Best-effort extraction of line items, tax, tip and totals from OCR text of a receipt. */
export function parseReceiptText(text: string): ParsedReceipt {
  const items: ParsedItem[] = [];
  let subtotal: Cents | null = null;
  let total: Cents | null = null;
  let tax = 0;
  let tip = 0;

  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;
    const m = PRICE_AT_END.exec(line);
    if (!m) continue;
    const price = toCents(m[1]);
    if (price === null) continue;
    const label = line.slice(0, m.index).trim();

    if (SUBTOTAL.test(label)) {
      subtotal = price;
    } else if (TIP.test(label)) {
      tip += price;
    } else if (TAX.test(label)) {
      tax += price;
    } else if (TOTAL.test(label)) {
      // Keep the first "total" (later ones are usually payment / change lines).
      if (total === null) total = price;
    } else if (!SKIP.test(label)) {
      const name = cleanName(label);
      if ((name.match(/[a-z]/gi) ?? []).length >= 2) items.push({ name, price });
    }
  }

  const warnings: string[] = [];
  const itemsSum = items.reduce((s, it) => s + it.price, 0);
  if (items.length === 0) warnings.push('No items found. Try a sharper, flatter photo, or type them in.');
  if (subtotal !== null && subtotal !== itemsSum)
    warnings.push(`Items add up to ${(itemsSum / 100).toFixed(2)} but the receipt says subtotal ${(subtotal / 100).toFixed(2)}.`);
  if (total !== null && total !== itemsSum + tax + tip)
    warnings.push(`Everything adds up to ${((itemsSum + tax + tip) / 100).toFixed(2)} but the receipt total is ${(total / 100).toFixed(2)}.`);

  return { items, subtotal, tax, tip, total, warnings };
}
