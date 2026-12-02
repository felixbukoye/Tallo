# Tallo Design System — Wallet & Payments UI

A mobile-first fintech design system: design philosophy, tokens, foundations and a reusable component library, documented in one page.

## Run the prototype

```bash
cd design-system
npm start          # Node.js server, no dependencies
```

Then open:
- http://localhost:8080/play — the welcome screen (start here)
- http://localhost:8080/docs — the design system documentation (sections 01–18)

Set `PORT` to change the port (`PORT=3000 npm start`).

## What's here

| Path | Purpose |
| --- | --- |
| `tokens/tokens.json` | **Source of truth** for colour, gradient, spacing, radius, shadow, size, layout, icon, motion, z-index and type tokens. |
| `styles/tokens.css` | Generated CSS custom properties and `.ds-type-*` text-style classes. Do not edit by hand. |
| `styles/components.css` | Component library (`.ds-*` classes). Uses tokens only, never raw values. |
| `styles/docs.css` | Documentation chrome only. |
| `icons/sprite.svg` | Lucide icon sprite (ISC). Generated. |
| `fonts/` | Self-hosted Inter variable font (OFL). |
| `js/docs.js` | Renders token specimens and the live contrast audit; wires interactive demos. |
| `index.html` | The design system documentation (sections 01–18). |
| `scripts/` | `build-tokens.mjs` (JSON → CSS) and `build-icons.mjs` (Lucide → sprite). |

## Using the tokens

```css
.my-card {
  background: var(--color-surface-default);
  border: 1px solid var(--color-border-default);
  border-radius: var(--radius-lg);
  padding: var(--space-card-pad);
  box-shadow: var(--shadow-sm);
}
```

Naming: `--color-<role or ramp>-<step>`, `--space-<px>` or a semantic alias, `--radius-<scale>`, `--shadow-<level>`, `--size-<element>`, `--type-<style>-<size|line|weight|tracking>`.

Text styles can be applied directly: `class="ds-type-body"`, `class="ds-type-amount-md ds-tabular"`.

## Building

```bash
cd design-system
npm install          # installs lucide-static for the icon build
npm run build        # regenerates styles/tokens.css and icons/sprite.svg
```

After changing `tokens/tokens.json`, run `npm run build:tokens`. Icons are listed in `scripts/build-icons.mjs`.

## Components

Each component is a class with variants and states:

- Buttons: `.ds-btn` with `--primary`, `--gradient`, `--secondary`, `--ghost`, `--destructive`, `--icon`, `--sm`, `--lg`, `--cta`, `--block`. States: `:hover`/`:active`/`:focus-visible`/`:disabled`, `.is-loading` (or `aria-busy`). Forced state classes (`.is-hover`, `.is-pressed`, `.is-focus`) exist for documentation.
- Form controls: `.ds-field`, `.ds-control` (+ `.is-focus`, `.is-filled`, `.is-error`, `.is-success`, `.is-disabled`), `.ds-input`, `.ds-search`, `.ds-amount`, `.ds-select`, `.ds-menu`, `.ds-check`, `.ds-radio`, `.ds-switch`, `.ds-pin`, `.ds-rules`.
- Cards: `.ds-card` (+ `--elevated`, `--outlined`, `--highlight`, `--interactive`, `--financial`, `--compact`), `.ds-payment`, `.ds-bankcard` (+ `--dark`, `--light`), `.ds-summary`.
- Financial: `.ds-balance`, `.ds-money` (+ `--positive`, `--negative`, `--muted`), `.ds-card-number` (+ `--masked`), `.ds-account`, `.ds-metric`.
- Transactions: `.ds-txn` (+ `--action`, `--chev`, `--pending`), `.ds-txn__avatar`, `.ds-txn-group`.
- Badges: `.ds-badge` (`--success`, `--pending`, `--failed`, `--info`, `--category`, `--category-pink`, `--solid`, `--sm`), `.ds-count`, `.ds-dot-indicator`, `.ds-status`.
- Navigation: `.ds-tabbar` (+ `--floating`), `.ds-topbar` (+ `--large`), `.ds-tabs`, `.ds-segmented`, `.ds-back`.
- Overlays: `.ds-sheet`, `.ds-modal` (+ `--confirm`), `.ds-popover`, `.ds-tooltip`, `.ds-toast` (`--success`, `--error`, `--info`, `--warning`, `--dark`), `.ds-scrim`.
- Feedback: `.ds-alert`, `.ds-state`, `.ds-skeleton`, `.ds-progress`, `.ds-steps`, `.ds-ring`, `.ds-spinner`, `.ds-loading`, `.ds-confirm-inline`.

Interactive demos (segmented control, tabs, select, password toggle, amount input, PIN, payment picker) are wired in `js/docs.js` as reference behaviour. Production apps should implement equivalent behaviour in their own framework.

## Accessibility decisions

The brand palette is kept as specified. Where a brand value fails WCAG for the role it was given, a text-safe variant is defined beside it. The live audit in section 02 measures each pairing.

- **Text** on white and tints is ≥ 4.5:1 using the `*-600` shades (for example success text `#15803D` 5.02:1 instead of `#16A34A` 3.15:1).
- **Brand orange** `#FF784E` gives white 2.61:1, so it is never used as a text background. The three-stop brand gradient is decorative only.
- **Gradient CTA** (`#D90D72 → #F2375B`) carries white labels at 20 px / 700. The coral end measures 3.84:1, which passes the large-text threshold.
- **Decorative grey** `#9CA3AF` (2.54:1 on white) is for icons and dividers. Text uses `--color-text-tertiary` (`#6C7381`, 4.77:1).
- **Input borders** use `--color-border-control` (`#868D9B`, 3.33:1) so controls are identifiable. `--color-border-default` (`#E5E7EB`) is decorative only.
- Inputs use 16 px text to prevent zoom on iOS. Touch targets are at least 44 px.
- Motion respects `prefers-reduced-motion`.

## Not included

- Dark mode (not in the brief).
- A Figma library. The system is delivered as tokens, CSS and HTML documentation.
- Live banking, email/SMS delivery or production authentication integrations; account and transaction records in this prototype are mock data.
- Framework bindings (React, Vue, etc.). The CSS classes are framework-agnostic.

## Screens: phone registration and OTP verification

- `screens/sign-in/`: returning customers enter a phone number or email to start passwordless sign-in. The form validates the identifier and returns to the same value if the user edits it.
- `screens/phone-registration/`: enter a phone number (country code sheet, inline validation).
- `screens/otp-verification/`: enter the six-digit code. Prototype rules: **`123456` verifies**; any other code is rejected; the code expires after 5 minutes; resend opens after 30 seconds. With `?mode=signin`, successful verification opens Home; the sign-up route continues to identity verification.
- Design-review states on the OTP screen: append `?state=incomplete`, `?state=incorrect`, `?state=expired`, `?state=success` or `?state=countdown` to the URL.
- `screens/identity-verification/`: choose BVN or NIN, enter the 11-digit number, then verify. Prototype rules: the **last digit** decides the outcome: ending in `0` shows pending, ending in `9` shows failed, any other digit verifies. Preview states: append `?state=selected`, `invalid`, `loading`, `pending`, `failed` or `success`.
- `screens/privacy/`: placeholder for privacy information.
- Sign-up flow: welcome → phone registration (step 1 of 4) → OTP verification → identity verification (step 3 of 4) → PIN setup. Returning sign-in: welcome → identifier → OTP → Home.

## Screens: home and Send Money

- `screens/home/`: dashboard with greeting, balance (hide/show, copy with toast), quick actions, Tali insight, Ask Tali, recent activity, and bottom navigation. Recent rows open transaction details; the Insights and Activity tabs open their complete screens. Design-review states: `?state=loading`, `?state=empty`, `?state=offline`, `?state=hidden`. Completing a transfer returns here with a success toast.
- `screens/send/recipient/`: choose a bank (searchable sheet), enter an account number checked against the bank's length, and continue. Mock name resolution: an account ending in `0` is not found, one ending in `9` is temporarily unavailable.
- `screens/send/confirm/`: verified recipient card. Continue goes to amount. Edit details returns to recipient selection.
- `screens/send/amount/`: keypad in US dollars, quick chips, optional narration, and balance validation (amount plus fee).
- `screens/send/review/`: summary with amount, fee, and total debit. Confirm transfer opens a mock transaction-PIN sheet. Any 4 digits work except `0000`, which shows an error.
- `screens/shared/`: mock data and helpers (`tallo.js`), spending aggregations (`analytics.js`) and the shared app shell (`app.css`). The transfer draft is kept in `sessionStorage` for the tab.
- `screens/placeholder/`: stands in for destinations that are not designed yet, such as settings.

## Screens: spending insights and activity

- `screens/insights/`: spending overview with a month sheet, labelled recorded-spend-by-date bars, category shares, top merchants, a recurring-pattern summary and contextual Ask Tali. It uses only the five transactions from the original mock ledger (Nov 26–Dec 2, 2026); those dates are not complete reporting months.
- `screens/insights/category/`: recorded category totals, share of recorded spend, transaction count, largest available purchases and merchant mix. Previous-month comparisons and trend charts show an insufficient-history state rather than implying that missing activity was zero.
- `screens/insights/merchants/`: rankings, transaction counts and share of recorded spending for the selected month. The screen identifies its data as a partial sample. Preview the skeleton state with `?state=loading`.
- `screens/insights/recurring/`: recurring charges require repeated, dated subscription or bill transactions across three consecutive months. The original sample cannot support a recurring estimate or next date, so it shows an explanatory empty state. Preview the detection skeleton with `?state=loading`; Tallo does not cancel subscriptions.
- `screens/insights/trends/`: period selector with a clear insufficient-history state for full-month incoming, outgoing, net cash-flow and category comparisons. A contextual Tali entry remains available. Preview the empty state with `?state=empty`.
- `screens/activity/`: searchable, date-grouped transaction history with date, category and money-in/out filters. Loading skeleton preview: `?state=loading`.
- `screens/activity/transaction/`: receipt-style transaction detail, copy reference, share sheet and contextual Ask Tali. Account/card labels are shown generically; no full account number is exposed.
- Spending, category and merchant figures describe only recorded mock activity, not a complete monthly total. Incoming amounts are labelled and green; outgoing amounts stay neutral/dark. Posted purchases and bills count as spending; transfers are excluded.

## Screens: transfer authorization, processing and receipt

Flow: review → **authorize** → **processing** → **receipt**. Nothing bypasses authorization. Processing only starts from a one-time grant that the authorize screen issues, and a direct visit to processing without one sends the user back to review.

- `screens/send/authorize/`: "Confirm it’s you." Shows the amount and total, a 4-digit PIN, and optional biometrics. The PIN is shown only as dots, never as digits, and is held in memory only. Mock rules: **PIN `1234` is correct**. A wrong PIN shows "Incorrect PIN. N attempts left." After two wrong PINs a security warning appears. After three, authorization is paused for the session and the keypad and biometrics are disabled. Biometrics use a mock device prompt that always succeeds unless cancelled.
- `screens/send/processing/`: "Sending your money." An indeterminate ring, not a percentage or countdown. The mock transfer runs once. Reloading resumes the same transfer and reference, and never starts another.
- `screens/send/result/`: one receipt layout with three variants. Success shows a drawn checkmark, the fee and total debit, and Share receipt and Back to home actions. Pending shows an amber clock, says not to send again before checking status, and offers Check status. Failed shows a red icon and the mock error, with Try again (returns to review, keeping the draft) and Back to home. Preview with `?state=success`, `?state=pending` or `?state=failed`.
- Mock outcome rule on the whole-dollar amount: ends in **7** → pending, ends in **9** → failed, anything else → success. Failed transfers are retryable. Pending transfers are never retried automatically.
- Share receipt opens a native-style sheet. Copy details copies the receipt text. The other options are not connected in this prototype.
- `screens/shared/secure.css`: styles for authorization, processing and receipt.

## Deploying to Vercel

- The app is static. It needs no build step, and `design-system/` is the site root. The repo-root `vercel.json` sets `outputDirectory` to `design-system`, and `design-system/vercel.json` holds the same redirects for projects whose root directory is set to `design-system`.
- Pages use root-relative asset paths (`/styles/…`, `/screens/…`, `/icons/…`), so the site must be served from `design-system/`. Open `/screens/home/index.html` or `/play`, not `/design-system/…`.
- Redirects match `server.mjs`: `/` and `/play` go to the welcome screen, and `/docs` goes to the design-system docs.
