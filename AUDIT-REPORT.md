# Stagepulse Repository Audit

Date: 2026-12-27
Scope: review of the canonical main baseline and proposed changes on repair/web-quote-intake-2026-12-27.

## CI and production smoke snapshot

The latest GitHub Actions results inspected on 2026-12-27 showed:
- Stagepulse CI: passed.
- Stagepulse Production Smoke: passed.
- Regional sitemap and media index checks had previously been corrected in the canonical branch.

These CI results establish automated checks only. They do not prove authenticated admin, end-to-end quote acceptance, notification delivery to a real account, or data-subject request acceptance.

## Fixed on the repair branch

- Replaced the misleading Formspree setup instructions with the actual Supabase CRM intake implementation.
- Connected the public offer form to POST /rest/v1/teklifler using only the existing publishable API key in the apikey header.
- Added a narrow Gitleaks allowlist for that exact public publishable key in `script.js`; default secret rules remain enabled, and service-role/secret keys or any other key values remain detectable.
- Kept the database as the source of truth: the existing anonymous INSERT grant and quotes_public_insert RLS policy are used; the browser is not granted anonymous SELECT access.
- Kept the existing database-side input validation and IP-based rate limit. The quote INSERT triggers also link/create a customer record, calculate internal estimate fields, and create an admin notification for eligible recipients.
- Separated CRM persistence from WhatsApp delivery. A successful form submission records the quote and opens a WhatsApp draft; the user must still press Send in WhatsApp. When CRM persistence fails, form entries remain available for retry.
- Updated the offer page, Turkish/English labels, success/failure feedback, KVKK notice, privacy text, and this report so they describe the implemented data flow.
- Kept the existing no-SELECT public quote boundary. The public quote view remains inaccessible directly to anonymous users.

## Live Supabase read-only verification (2026-12-27)

The connected `Stagepulse-core` project was checked read-only:
- Project status: `ACTIVE_HEALTHY`, region `eu-west-3`.
- `public.teklifler` has RLS policies `quotes_admin` (authenticated admin only, via `private._api_is_admin()`) and `quotes_public_insert` (anon/authenticated INSERT only).
- Live grants show anon has INSERT only on `public.teklifler`; no anon SELECT grant was found.
- No anon/authenticated table grants were found for `public.public_quotes`.
- Five enabled non-internal quote triggers exist: input validation, IP rate limit, notification, quote defaults, and insert enrichment/customer handling.
- Security Advisor confirms **Leaked Password Protection Disabled**. This remains a Dashboard-level correction and is not changed by the website code patch.

These database checks confirm the existing public INSERT contract. They do not replace a real HTTP form submission, admin notification acceptance test, or legal review of retention/cross-border-transfer requirements.

## Remaining manual and production checks

- Supabase Setup documentation reports that Leaked Password Protection is disabled in the live project. This is a Dashboard-level Authentication setting; it has not been changed by this repository patch.
- The current Content Security Policy still includes unsafe-inline for scripts and styles. Removing it without first migrating all inline page scripts/styles would break existing pages; nonce/hash-based CSP is a separate hardening task.
- Test a real quote submission against the production Supabase project, confirm it appears in /admin/, confirm the expected admin notification is created, and verify WhatsApp remains a draft until the user sends it.
- Run a real browser POST through the new form, verify the created quote in `/admin/`, and confirm the admin notification path. The live RLS policies, INSERT/SELECT grants, and five quote triggers were checked read-only; request-level rate-limit behavior still needs acceptance testing.
- Review the current data retention periods, Supabase DPA/sub-processors, and KVKK cross-border transfer mechanism with the responsible service owner.
- Repeat authenticated admin, customer quote, data-subject request, and browser/device acceptance tests after the patch is deployed.

## No educational PDF changes

This patch repairs the web intake flow and its privacy disclosures. It does not change the Stagepulse educational PDF library. The uploaded MEB course material was not copied into the repository or redistributed.
