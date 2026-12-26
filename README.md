# Hospital Bill 501(r) Shield

**Website:** https://peterkuo.github.io/us-medbill-shield/
**Public Directory:** https://peterkuo.github.io/webApps/

A 100% local, zero-upload static Web App for **United States** hospital bills (`US`-only, `(A)` class region-specific). Checks **ACA §501(r)** nonprofit hospital Charity Care eligibility against official **2026 & 2025 HHS Federal Poverty Level (FPL)** guidelines, calculates **120-day ECA moratorium** and **240-day FAP application** deadlines, and drafts formal **CPT itemized bill**, **§501(r) Charity Care**, and **No Surprises Act** dispute letters in your browser.

> **Disclaimer:** For local estimation and informational drafting only — not formal legal, medical billing, or tax advice. Individual nonprofit hospital Financial Assistance Policies (FAPs) and state charity care laws vary.

## Features

- **2026 & 2025 HHS FPL Calculator:** Supports 48 Contiguous States & D.C., Alaska, and Hawaii for households of 1 to 20.
- **ACA §501(r) Statutory Deadlines:** Computes the 120-day Extraordinary Collection Actions (ECA) moratorium and 240-day Financial Assistance Policy (FAP) application window from your first post-discharge billing statement date.
- **Three Ready-to-Send Letters:**
  1. **CPT Itemized Bill + §501(r) Hold Request** (requests CPT/HCPCS/UB-04 codes, AGB methodology, and billing hold).
  2. **§501(r) Charity Care Application Cover Letter** (states calculated FPL % and requests AGB-capped relief).
  3. **No Surprises Act Dispute** (supports both Out-of-Network Balance Billing under 45 CFR §149.410/.420 and Uninsured/Self-Pay Good Faith Estimate ≥ $400 Overcharge under 45 CFR §149.620).
- **100% Local & Offline:** No accounts, no uploads, no runtime CDNs. Copy, download `.txt`, print cleanly, or save the standalone `offline.html` file.

## Page views

On the official site, [GoatCounter](https://www.goatcounter.com/help/privacy) counts online page visits under the fixed path `/us-medbill-shield/`. The request uses a fixed title and a random cache buster. It excludes URL parameters, fragments, user input, and patient details. Local previews, offline launches, and downloaded files skip counting.

## Updates and offline use

Browser tabs check for a new release each time you open or reload the page. An installed app keeps a separate copy; use **? → Check for updates and install** to upgrade it.

With the page focused, use `Ctrl+S`, `⌘S`, or **? → Download offline HTML** to save a standalone single-file HTML copy.

For iPhone and iPad, use Safari’s **Share → Add to Home Screen**. For Android phones and tablets, open Chrome’s menu and choose **Install** or **Add to Home screen**.

## Development

Use Node.js 22.15+ or 24+ and Git. Run from the project root.

```sh
node tools/prepare-preview.mjs
node --test tools/verify.mjs
node tools/preview.mjs
```

## Author and license

I write under the pen name TaiOne, which sounds like Taiwan. If these little tools make your day a bit easier, I hope they’ll bring Taiwan a little closer to your heart.

[MIT License](LICENSE) · [Handoff](docs/HANDOFF.md)
