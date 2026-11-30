# Mindful Spending — Requirements Document

## 1. Part A — Web App (✅ Built & Live)

**Live URL:** https://shivani1234567.github.io/mindful-spending/
**Source:** https://github.com/shivani1234567/mindful-spending
**Stack:** Static HTML/CSS/JS, no build step, data in browser `localStorage` (per-device, no login, no sync).

### 1.1 Income & Month Tracking
- Enter net income once per month.
- Month navigation (◀ / ▶ / dropdown) — each month's data stored independently.

### 1.2 Fixed Expenses
Categories (editable via "⚙ Edit Categories"):
| Category | Target | Items |
|---|---|---|
| Household | ₹21,000 | Room Rent, Wifi, Maid, Cook, Fridge, Washing Machine, Electricity |
| SIP | ₹55,000 | SIP Investment |
| Parents | ₹10,000 | Send to Parents |
| Savings | ₹12,000 | Move to Savings |

- Each line item has a Paid/Pending toggle (green when paid).
- "✓ Mark All Paid" / "↺ Unmark All" — one-click toggle for an entire category.
- Reminders banner at the top flags every unpaid item by name and amount.

### 1.3 Discretionary Spending
- Budget = Income − sum of fixed category targets.
- Split by editable percentage across categories (current defaults):
  | Category | % |
  |---|---|
  | Groceries | 12% |
  | Fruits & Vegetables | 13% |
  | Office Cafeteria | 20% |
  | Eating Out / Party | 10% |
  | Travel | 20% |
  | Shopping | 15% |
  | Miscellaneous | 10% |
- Each category shows: amount spent / budget, a progress bar, and a status (✅ ok / ⚠️ near limit / 🛑 over budget with exact overage).
- Reminders banner also surfaces per-category over/near-limit warnings.
- One-click quick-add buttons (`+50`, `+100`, `+200`, `+500`) plus a custom-amount field, directly on each category card — no dropdown needed for common amounts.
- "⚙ Edit Budget Split" — add/remove/rename categories, adjust %, with a live total-percent indicator.

### 1.4 SIP Lumpsum Suggestion
- Shows unspent discretionary balance for the month.
- One-click "Log ₹X to SIP" — records a lumpsum entry with date, keeps running history/total.

### 1.5 Engagement
- 🔥 Daily streak badge — increments once per calendar day you take any real action (toggle paid, log an expense, etc.).
- No-guilt design: missing a day doesn't warn or shame you, it just quietly resets to day 1 on your next action.

### 1.6 Known Limitation
- Data lives only in the browser/device where it was entered. No cross-device sync. Clearing browser data erases it.

---

## 2. Part B — Bigger Project: Automated Bank-SMS Expense Tracker (🚧 Planned, not started)

### 2.1 Goal
Detect bank debit transactions automatically (via SMS) and let the user categorize them with minimal friction — ideally without opening any app.

### 2.2 Confirmed Decisions
| Decision | Choice |
|---|---|
| Platform | Native Android (Kotlin). iOS cannot read SMS — not supported. |
| Data storage | Local on-device DB (Room/SQLite). No login, no cloud backend for v1. |
| Distribution | Sideloaded debug APK (no Play Store submission for now). |
| Categorization UX | Android notification with inline action buttons (top 3 likely categories) + "Other…" fallback that opens a small, instant category-picker popup (not the full app). |
| WhatsApp automation (unofficial libraries) | **Rejected** — violates WhatsApp ToS, risks permanent number ban. |
| WhatsApp automation (official Business Cloud API) | Technically valid (same method Amazon/RentoMojo use for Interactive List Messages), but **requires new infrastructure**: Meta Developer + WhatsApp Business Account, a dedicated phone number, a 24/7 backend webhook server, and Firebase Cloud Messaging to relay the chosen category back to the phone. This **breaks the "local-only, no cloud" decision** above. Status: not started, pending user's choice to proceed and set up Meta accounts. |

### 2.3 Architecture (if WhatsApp path is chosen)
```mermaid
sequenceDiagram
    participant Phone as Android Phone
    participant Server as Backend Server
    participant Meta as WhatsApp Cloud API
    participant You as WhatsApp (You)

    Phone->>Server: "₹X debited" (SMS detected)
    Server->>Meta: Send Interactive List Message
    Meta->>You: Notification with category list
    You->>Meta: Tap a category
    Meta->>Server: Webhook: category chosen
    Server->>Phone: Push (Firebase) "save category, ₹X"
    Phone->>Phone: Saves to local database
```

### 2.4 Outstanding / Blocking Items
1. **Need a real (redacted) bank debit SMS sample** from the user's bank to build an accurate regex parser (format varies by bank).
2. **Decision needed:** build the simpler notification-only version first (no servers, works today), or go straight for the WhatsApp version (3 moving pieces: app + backend + Meta).
3. If WhatsApp path chosen:
   - User must create a free Meta Developer account + WhatsApp Business product.
   - User must verify their own phone number as a test recipient (free tier supports up to 5 numbers).
   - Need to choose free hosting for the backend webhook server (e.g. Render/Railway).
4. Scaling beyond personal use ("everyone can use it") would additionally require Meta Business verification and pre-approved message templates — a longer process, not started.

### 2.5 Environment Notes (this dev machine)
- Java 1.8 present; Gradle, Android SDK, and `adb` are **not** installed yet.
- Network access to Google's SDK/Maven repos (`dl.google.com`, `maven.google.com`) is reachable from this machine.
- No physical Android device or emulator attached here — any built APK must be sideloaded onto the user's own phone to actually test.

### 2.6 Competitive Landscape (market check, done 2026-11-30)
- Auto SMS-based expense categorization already exists in multiple mature apps: **axio (formerly Walnut), PennyWise, Spendzie, TrakFi, AuraSpend, Fold, MoneySync**. This part of the idea is **not novel**.
- No existing product found that specifically delivers the categorization prompt via **WhatsApp Interactive List Messages** tied to auto-detected bank SMS. This is the one potentially differentiating piece, at the cost of extra infrastructure (see §2.2/2.3).
