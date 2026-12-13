# SplitSnap 📸🧾

**Snap the receipt. Split the bill. Stay friends.**

**▶ Try it: https://zorze23.github.io/splitsnap/** (no sign-up, works on your phone)

SplitSnap is a bill-splitting web app. Take a photo of a receipt, and it reads the items right in your browser. Tap who had what, and it works out everyone's share, down to the penny, including a fair split of tax and tip. Send the link to the group chat and everyone sees who owes whom.

## Features

- **Receipt scanning in the browser:** Tesseract OCR compiled to WebAssembly reads the photo on your device, so nothing is uploaded. A custom parser pulls out the line items, tax, tip, subtotal and total, fixes common OCR mistakes (like `13.5O` → `13.50`), skips payment and SKU noise, and warns you when the numbers don't add up.
- **Tap who had what:** share an item between any number of people. Unclaimed items are split between everyone.
- **Fair tax and tip:** they're split in proportion to what each person ordered, not evenly.
- **Penny-exact money math:** everything is stored as integer cents. Splits use the largest-remainder method, so the parts always add up to the exact total and no cent is lost or invented. This is tested with randomized inputs.
- **Three ways to split simple expenses:** equally, by exact amounts, or by shares ("2 shares = pays double").
- **Fewest-payments settle-up:** debts are netted so a group of *n* people needs at most *n − 1* payments, and you can mark each one as paid.
- **Share by link, no backend:** the group is compressed with `CompressionStream` (deflate) and put in the URL, so whoever opens the link gets the group. There are no accounts or servers, and data otherwise stays in `localStorage`.
- **Mobile-first UI:** bottom-sheet dialogs, the native share sheet on phones, and friendly (occasionally sarcastic) copy.

## Tech

React 19 · TypeScript (strict) · Vite · Vitest · Tesseract.js · GitHub Actions CI · GitHub Pages

```
src/
├── lib/                 # pure logic, unit-tested, no React
│   ├── money.ts         # parsing, formatting, splitEvenly, allocate (largest remainder)
│   ├── balances.ts      # expense effects, receipt shares, balances, settle-up
│   ├── receipt.ts       # OCR text -> items / tax / tip / totals
│   ├── share.ts         # compress a group into a URL and back
│   ├── ocr.ts           # Tesseract in the browser + image preprocessing
│   └── storage.ts       # localStorage persistence
├── components/          # Home, GroupView, ExpenseForm, ReceiptFlow, ui
└── App.tsx
```

## Run it locally

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # unit tests
npm run typecheck
npm run build
```

Every push runs type-checking, the tests and a build in CI, and pushes to `main` deploy to GitHub Pages.

## Ideas for next steps

- Real-time shared groups (Supabase or Firebase) instead of snapshot links
- Multiple currencies with live exchange rates
- An LLM fallback for receipts that OCR struggles with
- Export a group's history as CSV
