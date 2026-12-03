# Tallo Design System — Wallet & Payments UI

A mobile-first fintech design system: design philosophy, tokens, foundations and a reusable component library, documented in one page.

## Run the prototype

```bash
cd design-system
npm start          # Node.js server, no dependencies
```

Then open:
- http://localhost:8080/play — the welcome screen (start here)
- http://localhost:8080/docs — the design system documentation (sections 01–19)
- http://localhost:8080/screens/motion/index.html — the motion language, with live examples

Set `PORT` to change the port (`PORT=3000 npm start`).

## What's here

| Path | Purpose |
| --- | --- |
| `tokens/tokens.json` | **Source of truth** for colour, gradient, spacing, radius, shadow, size, layout, icon, motion, z-index and type tokens. |
| `styles/tokens.css` | Generated CSS custom properties and `.ds-type-*` text-style classes. Do not edit by hand. |
| `styles/components.css` | Component library (`.ds-*` classes). Uses tokens only, never raw values. |
| `styles/motion.css` | Shared motion primitives: press feedback, screen transitions, stagger, collapse, chart reveal, reduced-motion rules. |
| `screens/shared/motion.js` | Behavioural half of the motion system: navigation direction, press feedback, duplicate-submit guard, loading buttons, toast exits. |
| `screens/shared/system-states.js` | Reusable supporting states: network banner, expired-session lock screen, empty search, copy feedback, coming-soon sheet. |
| `screens/shared/nav-dir.js` | Sets the navigation direction before first paint so screen transitions slide the right way. |
| `screens/motion/` | Motion documentation page with live examples of every pattern. |
| `styles/docs.css` | Documentation chrome only. |
| `icons/sprite.svg` | Lucide icon sprite (ISC). Generated. |
| `icons/logos/` | Brand logos for recognised companies (Netflix, Spotify, MTN, Bolt, Jumia, Chicken Republic). Used in place of category icons where a real company mark exists; fictional demo companies keep their category icons. |
| `fonts/` | Self-hosted Inter variable font (OFL). |
| `js/docs.js` | Renders token specimens and the live contrast audit; wires interactive demos. |
| `index.html` | The design system documentation (sections 01–19). |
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

## Motion

The motion language is documented on the design system page (section 19) and at `screens/motion/index.html`, with live examples. Three rules keep it consistent:

- **Values come from tokens.** `duration-fast` 120 ms, `duration-base` 200 ms, `duration-screen` 280 ms, `duration-slow` 320 ms; `easing-standard`, `easing-decelerate`, `easing-accelerate`; `press-scale` 0.98 / 0.96; `distance-screen` and `distance-sheet` 24 px, `distance-rise` 8 px; `stagger-step` 40 ms. No screen hard-codes a duration.
- **Patterns are shared.** `.ds-press` adds press feedback, `.stg` with `--i` staggers an entrance, `.ds-collapse` folds a section open or closed, and `styles/motion.css` draws success, failure and chart reveals. `screens/shared/motion.js` sets navigation direction, guards against duplicate submits and supplies `TalloMotion.loading(button, on)`.
- **Reduced motion removes movement.** Under `prefers-reduced-motion: reduce`, screens swap instantly, sheets and dialogs appear without travel, bars render at their final width, and the success mark is already drawn. The processing ring slows rather than disappearing, and the pending halo stops.
- **Sheets dismiss by gesture.** Drag a sheet down by its grabber past 110 px to close it; the scrim dims as the gesture approaches dismissal, and releasing early springs back. All other overlays close on the scrim, Escape, or their named action.

Screen transitions use the View Transitions API where the browser supports it (forward slides from the right, back from the left, dashboard tabs cross-fade). Elsewhere the page swaps instantly and the shared 8 px entrance plays, so nothing delays access to content.

## Supporting states, overlays and dialogs

Every supporting state is reachable from the screen it belongs to. Nothing is an isolated specimen page.

| Surface | Opens from | Notes |
| --- | --- | --- |
| Add money sheet | Home quick action, Home empty state | Funding availability summary plus supported/unsupported methods. No funding rails exist. |
| Notifications panel | Home bell | Grouped list with read/unread, tone badges (completed, pending, failed, Tali insight), Mark all as read, and empty/error previews. |
| Coming soon sheet | Cards, Loans, Savings goals | One shared sheet with the fixed heading "Coming soon." and one sentence of copy. |
| Conversation history | Tali header (clock) | Reopen a saved chat or start a new one. Empty state included. |
| Privacy and insights | Tali header (shield), Settings | Both consent switches, plus a plain-language explanation of what Tali reads and never does. |
| Sign out | Settings → Sign out | Cancel / Sign out; returns to secure sign-in. |
| Clear Tali history | Tali trash action | Keep history / Clear history (destructive). |
| Cancel transfer | Send recipient, send review | Continue transfer / Cancel transfer (destructive); clears the draft. |
| Retry a failed result | Send, bill and airtime result screens | Shows recipient/amount/prior reference before creating a new local attempt. |

System states live in `screens/shared/system-states.js`:

- **Network banner** — compact strip placed under the screen's top bar, so it never covers a back button, field or footer action. Keeps entered values, offers Retry and dismiss. Booting `system-states.js` installs it on every screen (Home keeps its richer "last updated" wording); one banner at a time, never inside the style guides.
- **Expired session** — rendered in place over the current screen (background made inert), explains the lock, offers "Sign in again" and a route back to Welcome. Preview it from Settings → Device and session security → *Preview the expired-session screen*; a real idle timeout triggers the same screen.
- **Skeletons** — Home, transactions, Insights, notifications and Tali replies each have a shape-matched skeleton (`?state=loading` on those screens).
- **Generic error / retry** — one component (`UI.showError`) with the same loading-button contract as every other button.
- **Empty search** — Activity, the bank picker and the country picker echo the query, explain the sample limits and offer a clear action.
- **Empty history** — receipt icon plus friendly copy, visually distinct from a filtered empty result.
- **Copy feedback** — one toast wording for account numbers, references and receipts, with a clipboard-failure fallback.
- **Insights paused** — turning Financial insights off in Settings or the Tali privacy sheet swaps in a labelled explanation in place of the analysis. Recorded categories and merchants stay, because they are the user's own history.

Preview parameters for reviewing states: `home?state=notifications-empty`, `home?state=notifications-error`, `home?state=offline`, `activity?state=empty`, `insights?state=loading`, `tali-chat?state=loading`, `tali-chat?state=tali-unavailable` (a simulated failed reply with Retry), and `tali-chat?state=unavailable|insufficient|uncertain|fraud` (prefilled questions that show Tali's safety behaviour).

## Accessibility decisions

The brand palette is kept as specified. Where a brand value fails WCAG for the role it was given, a text-safe variant is defined beside it. The live audit in section 02 measures each pairing.

- **Text** on white and tints is ≥ 4.5:1 using the `*-600` shades (for example success text `#15803D` 5.02:1 instead of `#16A34A` 3.15:1).
- **Brand orange** `#FF784E` gives white 2.61:1, so it is never used as a text background. The three-stop brand gradient is decorative only.
- **Gradient CTA** (`#D90D72 → #F2375B`) carries white labels at 20 px / 700. The coral end measures 3.84:1, which passes the large-text threshold.
- **Decorative grey** `#9CA3AF` (2.54:1 on white) is for icons and dividers. Text uses `--color-text-tertiary` (`#6C7381`, 4.77:1).
- **Input borders** use `--color-border-control` (`#868D9B`, 3.33:1) so controls are identifiable. `--color-border-default` (`#E5E7EB`) is decorative only.
- Inputs use 16 px text to prevent zoom on iOS. Touch targets are at least 44 px.
- Motion respects `prefers-reduced-motion`: travel and drawing are removed, state changes remain. Animation is never the only signal for status or errors.

## Not included

- Dark mode (not in the brief).
- A Figma library. The system is delivered as tokens, CSS and HTML documentation.
- Live banking, email/SMS delivery or production authentication integrations; account and transaction records in this prototype are mock data.
- Framework bindings (React, Vue, etc.). The CSS classes are framework-agnostic.

## Screens: phone registration and OTP verification

- `screens/sign-in/`: returning-user sign-in is separate from registration. Enter a phone number, review the personalized greeting, then enter the **demo PIN `1234`** or use the optional simulated biometric sheet. No SMS/OTP is sent and the PIN is checked in memory only. Any other four digits show the inline error; after three incorrect attempts the PIN screen pauses until the phone step restarts the sample. Design-review previews: `?state=loading`, `?state=error` and `?state=success` (the last two bypass only the local screen state).
- `screens/phone-registration/`: new customers enter a phone number (country-code sheet, inline validation); registration continues through the separate OTP and identity-verification flow.
- `screens/otp-verification/`: sign-up demo code **`123456` verifies**; any other code is rejected; the code expires after 5 minutes and resend opens after 30 seconds. Registration does not share the returning-user PIN journey.
- Design-review states on the OTP screen: append `?state=incomplete`, `?state=incorrect`, `?state=expired`, `?state=success` or `?state=countdown` to the URL.
- `screens/identity-verification/`: choose BVN or NIN, enter the 11-digit number, then verify. Prototype rules: the **last digit** decides the outcome: ending in `0` shows pending, ending in `9` shows failed, any other digit verifies. Preview states: append `?state=selected`, `invalid`, `loading`, `pending`, `failed` or `success`.
- `screens/privacy/`: short privacy information covering what the prototype stores locally, how the BVN/NIN entry is used and masked, Tali's transaction-data consent, and how to clear stored data. Linked from the identity-verification step.
- Sign-up flow: welcome → phone registration (step 1 of 4) → OTP verification → identity verification (step 3 of 4) → PIN setup. The PIN you create is the same 4-digit demo PIN (`1234`) used for sign-in and transfer approval. Returning sign-in: welcome → phone number → personalized greeting → demo PIN / simulated biometrics → Home.

## Screens: home and Send Money

- `screens/home/`: dashboard with greeting, clearly labeled sample balance, quick actions, Tali insight, Ask Tali, the five most recent rows of the shared mock ledger, and bottom navigation. Recent rows open transaction details; Insights, Activity and Settings open their screens; bill and airtime actions are local simulations. Tali insight visibility follows the Settings preference. Design-review states: `?state=loading`, `?state=empty`, `?state=offline`, `?state=hidden`. Home balance and activity are mock data only; no real money moves. Anything paid or sent inside the demo flows (bills, airtime, transfers) is recorded into this sample ledger in this browser only, so recent activity, Insights spending and the sample balance all update as you use the app.
- `screens/send/recipient/`: choose a sample bank (searchable sheet), enter an account number checked against the sample bank's length, and continue. Mock name resolution: an account ending in `0` is not found, one ending in `9` is unavailable. No bank or account is contacted; the next screen labels this a fictional name check.
- `screens/send/confirm/`: fictional sample-recipient card. Continue goes to amount; edit details returns to recipient selection.
- `screens/send/amount/`: USD keypad, quick chips, optional narration and sample-balance validation (amount plus fee). The balance and transfer are mock data.
- `screens/send/review/`: amount, fee and demo total. Confirm transfer opens the mock authorization screen; cancel asks before clearing the draft. No payment service is connected.
- `screens/send/authorize/`: demo PIN `1234` or a simulated biometric prompt, which does not invoke a device sensor. Three incorrect demo PINs pause the local simulation; no real payment is approved.
- `screens/send/processing/`: fixed-delay local simulation that cannot send money. Reloading resumes the same demo attempt and reference; it never starts another.
- `screens/send/result/`: explicitly labeled local demo success, pending or failed result; no outcome is a bank confirmation. It shows demo amount, fee and total. Pending checks only update local demo text; failed retries require confirmation and return to review.
- `screens/shared/`: mock data and helpers (`tallo.js`), local preference storage (`preferences.js`), spending aggregations (`analytics.js`), shared confirmations and loading/empty UI (`ui.js`), the supporting system states (`system-states.js`), and the shared app shell (`app.css`). The transfer draft and idle-session timestamp are kept in `sessionStorage` for the tab; an idle timeout locks the current screen in place with a secure re-entry action.
- `screens/bills/`: bill-category chooser and popular Nigerian billers (IKEDC, Spectranet, DStv, GOtv, JAMB) shown with their brand logos, one category card per row, editable demo reference/amount form, review and simulated confirmation. No utility, internet or cable provider is contacted and no real money moves; completed demo payments are recorded into the local sample ledger, so recent activity, Insights spending and the sample balance update.
- `screens/airtime/`: numeric phone entry, network selection among the four Nigerian carriers (MTN, Glo, Airtel, 9mobile) shown with their brand logos, quick amounts, balance validation, review dialog and mock receipt. No carrier lookup or airtime delivery occurs; the receipt states this is a demo result, and completed top-ups are recorded into the local sample ledger (recent activity, Insights spending, sample balance).
- `screens/tali-chat/`: local sample replies require transaction-data consent; safety and unsupported-request responses are provided without claiming to validate activity or initiate payments. Tali answers a broad set of personal-finance questions from the shared mock ledger — spending, income, categories, merchants, subscriptions, bills, upcoming payments, month comparisons, budgets and saving — with expressive replies that always end by asking what to do next through follow-up chips. Tali greets Felix with an automatic message the moment the assistant opens (and again after clearing history), and the quick questions appear directly on that greeting message; they hide once a question is sent, so suggestions never disturb a reply and there is no toggle to reopen them. The send button is a pink circle with a white icon, dimmed while the input is empty and lighting up as sendable once a message is typed. Every reply is a light grey card with a formatted layout and accented figures, with copy always available; a download/export control appears only on replies that carry a downloadable artifact (spending summaries, receipts, recurring lists) and saves the answer as a text file. The page scrolls as one with the composer pinned to the bottom. Asking Tali to send money or pay someone returns a prepared-draft action that opens `screens/tali-action/`; Tali never sends by itself. Conversations are saved only in this browser (`localStorage`, up to 40 chats / 80 messages each); reopen from Past chats or confirm before clearing all. No external AI service is connected. `?state=loading`, `fraud`, `uncertain`, `unavailable` and `insufficient` preview the corresponding sample states.
- `screens/tali-action/`: a prepared transfer draft (recipient, masked account, amount) that hands off to the standard Send Money flow for review, authorization and approval. Cancel returns to the conversation.
- `screens/tali-answer/` and `screens/tali-evidence/`: the saved "Where did my money go?" answer and its evidence. Every figure is computed from the shared sample ledger through `analytics.js`, so it matches Insights and Activity, and transaction rows open their transaction record. Follow-up chips continue in Tali chat with the question prefilled.
- `screens/support/`: static safety guidance for suspected fraud and uncertain payments. It is not a live support channel; use independently verified official contact details, and never share PINs, passwords or one-time codes.
- `screens/settings/`: account summary and grouped account, security, preference and app settings. Profile details and preferences are sample data stored in this browser; Tali transaction-data consent gates account-history replies, biometrics show their saved demo state, and idle sessions return to secure sign-in. Sign out is a local prototype action.

## Screens: spending insights and activity

- `screens/insights/`: spending overview with a month sheet, labelled recorded-spend-by-date bars, category shares, top merchants and a recurring-pattern summary. It reads the shared 20-transaction mock ledger (Aug 26–Dec 2, 2026); those are recorded months, not complete reporting periods.
- `screens/insights/category/`: recorded category totals, share of recorded spend, transaction count, largest available purchases and merchant mix. Previous-month comparisons and trend charts compute where the recorded history supports them, and show an insufficient-history state otherwise rather than implying that missing activity was zero.
- `screens/insights/merchants/`: rankings, transaction counts and share of recorded spending for the selected month. The screen identifies its data as a partial sample. Preview the skeleton state with `?state=loading`.
- `screens/insights/recurring/`: recurring charges require repeated, dated subscription or bill transactions across three consecutive months. The mock ledger now supports the detection: Netflix, Spotify and IKEDC are confirmed recurring with a typical amount, and later months show a next expected date. Months without repeated history show an explanatory empty state. Preview the detection skeleton with `?state=loading`; Tallo does not cancel subscriptions.
- `screens/insights/trends/`: period selector comparing recorded incoming, outgoing, net cash-flow and category totals across the ledger's months; months without recorded activity show a clear insufficient-history state instead of implying zero. A contextual Tali entry remains available. Preview the empty state with `?state=empty`.
- `screens/activity/`: searchable, date-grouped transaction history with date, category and money-in/out filters. Loading skeleton preview: `?state=loading`.
- `screens/activity/transaction/`: receipt-style transaction detail, copy reference, share sheet and contextual Ask Tali. Account/card labels are shown generically; no full account number is exposed.
- Spending, category and merchant figures describe only recorded mock activity, not a complete monthly total. Incoming amounts are labelled and green; outgoing amounts stay neutral/dark. Posted purchases and bills count as spending; transfers are excluded. The IKEDC electricity bill is pending, so it is labelled pending everywhere (Home, Activity, transaction details, notifications) and is not counted in spending until it posts. Transaction rows use the real brand logo for recognised companies (via `T.merchantMark` in `shared/tallo.js`), on a plain white tile; fictional demo companies keep their category icons.

## Screens: transfer authorization, processing and receipt

Flow: review → **demo authorization** → **local processing** → **demo result**. Nothing bypasses authorization. Processing starts only from a one-time local grant; visiting it directly without that grant returns to review. This is not a banking/payment flow and no real money moves. Completed transfers are recorded into the local sample ledger, so recent activity and the sample balance update; transfers stay excluded from spending totals.

- `screens/send/authorize/`: explicitly labels the amount and PIN as demo-only. PIN `1234` continues the simulation; it is held in memory only and displayed as dots. Three incorrect demo PINs pause the local session. Optional biometrics use a fake prompt and never access a sensor.
- `screens/send/processing/`: says it is simulating a transfer. The indeterminate ring indicates only that local work is running; no bank or payment service is called. Reloading resumes the same attempt and reference.
- `screens/send/result/`: `?state=success`, `?state=pending` and `?state=failed` preview labeled mock outcomes. Every state says the result is local and not a bank confirmation. Pending status checks only update local demo copy; failed demo retries require confirmation and return to review.
- Mock outcome rule on the whole-dollar amount: ends in **7** → pending, ends in **9** → failed, anything else → success. These labels describe only a local simulation.
- The share sheet can copy explicitly labeled demo details. Messages, email and file actions are not connected.
- `screens/shared/secure.css`: styles for demo authorization, processing and result screens.

## Installable app (PWA)

- The prototype installs as an app from desktop and mobile browsers. `manifest.webmanifest` names the app, starts at the welcome screen, pins the pink brand theme and offers quick actions (Tali, Insights, Send money) in the launcher.
- `icons/` holds the app icons generated from the welcome-screen brand mark: 192/512 rounded icons, a 512 maskable variant, an apple-touch icon and favicons.
- `sw.js` is a network-first service worker, registered on every page through `screens/shared/pwa.js`. It keeps pages fresh while online and falls back to a cached shell (welcome screen + core styles) offline, which also satisfies the browsers' installability requirements.
- Install from the browser's install prompt or Add to Home Screen. The app opens in standalone display with the Tallo icon.

## Deploying to Vercel

- The app is static. It needs no build step, and `design-system/` is the site root. The repo-root `vercel.json` sets `outputDirectory` to `design-system`, and `design-system/vercel.json` holds the same redirects for projects whose root directory is set to `design-system`.
- Pages use root-relative asset paths (`/styles/…`, `/screens/…`, `/icons/…`), so the site must be served from `design-system/`. Open `/screens/home/index.html` or `/play`, not `/design-system/…`.
- Redirects match `server.mjs`: `/` and `/play` go to the welcome screen, and `/docs` goes to the design-system docs.
