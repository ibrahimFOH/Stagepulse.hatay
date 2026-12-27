#!/usr/bin/env node
import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const read = path => readFileSync(resolve(root, path), 'utf8');
const failures = [];
const requireMatch = (condition, message) => {
  if (!condition) failures.push(message);
};

const teklif = read('teklif.html');
const publicScript = read('script.js');
const controller = read('script-controller.js');
const serviceWorker = read('sw.js');
const consentScript = read('consent.js');
const conversionScript = read('conversion.js');
const rootHeaders = read('_headers');
const adminHeaders = read('admin/_headers');
const adminHtml = read('admin/index.html');
const adminRuntime = read('admin/admin-runtime.js');
const adminJs = read('admin/admin.js');
const quoteView = read('teklif-view.html');
const quoteAclMigration = read('supabase/migrations/20261101074347_public_quote_rpc_anon_only_acl.sql');
const searchPathMigration = read('supabase/migrations/20261101074641_pin_search_path_public_security_definers.sql');
const productionOsMigration = read('supabase/migrations/20261101075342_stagepulse_production_os_schema.sql');
const productionOsTimestampMigration = read('supabase/migrations/20261101075503_production_os_created_at_columns.sql');
const productionOsAccessMigration = read('supabase/migrations/20261101114500_stagepulse_production_os_access_hardening.sql');
const productionOsFunction = read('supabase/functions/production-os/index.ts');
const notificationRecipientMigration = read('supabase/migrations/20261101125721_restore_notification_recipient_scoping_and_fcm_targeting.sql');
const notificationSchema = read('supabase/schema.sql');
const licenseDenyMigration = read('supabase/migrations/20261101075844_explicit_deny_client_license_core_tables.sql');
const licenseCoreFunction = read('supabase/functions/license-core/index.ts');
const licenseAdminFunction = read('supabase/functions/license-admin/index.ts');
const sesMerkeziFunction = read('supabase/functions/ses-merkezi-desktop/index.ts');
const sesmEducationFunction = read('supabase/functions/sesm-education-admin/index.ts');
const sharedSecurity = read('supabase/functions/_shared/security.ts');
const licenseAdminOriginMatch = licenseAdminFunction.match(/new Set\(\[([^\]]+)\]\)\.has\(req\.headers\.get\("origin"\)/);
const licenseAdminOrigins = licenseAdminOriginMatch
  ? [...licenseAdminOriginMatch[1].matchAll(/"([^"]+)"/g)].map(match => match[1])
  : [];
const readinessHandler = productionOsFunction.split("if(body.action==='readiness'){")[1]?.split("  return json({error:'Unsupported action'}")[0] || '';
const supabaseSri = 'sha384-yiVMs0R/Jyz7OhoXa/DsEMUSBLjEhr/QJta2ONO+zB6I8/GmNg/7AUFrZmAJV7KV';

const edgeManifest = JSON.parse(read('supabase/functions-manifest.json'));
const edgeConfig = read('supabase/config.toml');
const expectedEdgeFunctions = new Map([
  ['admin-data', true], ['admin-login', false], ['admin-password-reset', false], ['license-admin', false],
  ['license-core', true], ['org-admin-control', true], ['portal-login', true],
  ['production-os', false], ['register-android-device', true],
  ['self-password-change', true], ['send-fcm-notification', true],
  ['ses-merkezi-desktop', false], ['sesm-education-admin', false], ['staff-manage', true],
]);
const manifestEntries = Array.isArray(edgeManifest.functions) ? edgeManifest.functions : [];
const manifestNames = manifestEntries.map(item => item.name);
requireMatch(manifestEntries.length === expectedEdgeFunctions.size, 'Edge function manifest must contain every canonical function exactly once.');
requireMatch(new Set(manifestNames).size === manifestNames.length, 'Edge function manifest must not contain duplicate names.');
for (const [name, verifyJwt] of expectedEdgeFunctions) {
  const entry = manifestEntries.find(item => item.name === name);
  requireMatch(!!entry && entry.verifyJwt === verifyJwt, `Function manifest must declare ${name} with verifyJwt=${verifyJwt}.`);
  requireMatch(edgeConfig.includes(`[functions.${name}]\nverify_jwt = ${verifyJwt}`), `Supabase config must declare ${name} with verify_jwt=${verifyJwt}.`);
  requireMatch(read(`supabase/functions/${name}/index.ts`).length > 0, `Canonical Edge Function source is missing: ${name}.`);
}
requireMatch(!manifestNames.includes('staff-login') && !manifestNames.includes('staff-session'), 'Retired staff login endpoints must not be deployed.');
for (const name of ['portal-login','register-android-device','send-fcm-notification','staff-manage']) {
  requireMatch(read(`supabase/functions/${name}/index.ts`).includes('status: 410'), `${name} must remain a disabled 410 endpoint.`);
}
requireMatch(sesmEducationFunction.includes('if(req.method==="OPTIONS")') && sesmEducationFunction.indexOf('if(req.method==="OPTIONS")') < sesmEducationFunction.indexOf('const user=await caller(req);') && sesmEducationFunction.includes('supabase.auth.getUser(token)') && sesmEducationFunction.includes('if(adminActions.has(action)&&!(await owner(user.id)))'), 'Education admin may bypass gateway JWT only because CORS preflight is handled first and every non-preflight request validates the user token and owner role internally.');
requireMatch(licenseCoreFunction.includes('const ALLOWED_ORIGINS = new Set([') && licenseCoreFunction.includes('if (ALLOWED_ORIGINS.has(origin)) headers["Access-Control-Allow-Origin"] = origin;') && !licenseCoreFunction.includes('Access-Control-Allow-Origin": "*"'), 'Unified license Edge Function must use the Stagepulse CORS origin allowlist.');
const sesmAdminCreateGuard = licenseCoreFunction.indexOf('if (appId === "ses-merkezi" || appId === "ses-merkezi-android")');
const sesmAdminCreateCore = licenseCoreFunction.indexOf('const app = await appFor(appId);', sesmAdminCreateGuard);
requireMatch(sesmAdminCreateGuard >= 0 && sesmAdminCreateCore > sesmAdminCreateGuard
  && licenseCoreFunction.includes('BANK_TRANSFER_APPROVAL_REQUIRED'),
  'Ses Merkezi licenses must only be created through the owner-approved purchase review flow.');
requireMatch(!licenseAdminFunction.includes('Access-Control-Allow-Origin": "*"') && JSON.stringify(licenseAdminOrigins) === JSON.stringify(['https://stagepulse.com.tr','https://www.stagepulse.com.tr','https://appassets.androidplatform.net','http://localhost:5173','http://127.0.0.1:5173']), 'License admin Edge Function must validate CORS with an exact origin allowlist.');
requireMatch(sharedSecurity.includes('"https://appassets.androidplatform.net"') && sharedSecurity.includes('if (ALLOWED_ORIGINS.has(origin)) headers["Access-Control-Allow-Origin"] = origin;') && !sharedSecurity.includes('const allowOrigin = ALLOWED_ORIGINS.has(origin) ? origin : "https://stagepulse.com.tr";'), 'Shared admin authentication CORS must allow Android WebView and never substitute another origin.');
requireMatch(!sesMerkeziFunction.includes('Access-Control-Allow-Origin": "*"') && sesMerkeziFunction.includes('const ALLOWED_ORIGINS = new Set([') && sesMerkeziFunction.includes('content-type, x-client-info') && sesMerkeziFunction.includes('https://appassets.androidplatform.net'), 'Ses Merkezi Edge Function must use the Stagepulse CORS origin allowlist.');
const publicSignupStart = sesMerkeziFunction.indexOf('if (action === "student_signup")');
const authenticatedActionGate = sesMerkeziFunction.indexOf('const { user, token } = await requireUser(req);');
requireMatch(publicSignupStart >= 0 && authenticatedActionGate > publicSignupStart
  && sesMerkeziFunction.includes('p_max: 5')
  && sesMerkeziFunction.includes('admin.auth.admin.createUser')
  && sesMerkeziFunction.includes('password.length < 8')
  && sesMerkeziFunction.includes('if (!token) throw new Error("UNAUTHENTICATED");'),
  'Public student signup must be IP-rate-limited, validate input, and authenticate all later actions manually.');
requireMatch(productionOsMigration.includes('create table if not exists public.sp_event_readiness') && productionOsMigration.includes("'sp_event_readiness'") && productionOsMigration.includes('enable row level security') && productionOsMigration.includes('alter view public.sp_production_readiness set (security_invoker = true)'), 'Production OS schema must include the RLS-protected readiness table and security-invoker view.');
requireMatch(productionOsMigration.includes('create policy sp_timesheet_admin_insert') && productionOsMigration.includes('create policy sp_timesheet_admin_update') && productionOsMigration.includes('create policy sp_timesheet_admin_delete') && productionOsMigration.includes('create policy sp_timesheet_select') && !productionOsMigration.includes('create policy sp_timesheet_access on public.sp_staff_timesheets for all'), 'Production OS must prevent staff from inserting or approving their own timesheets.');
requireMatch(productionOsAccessMigration.includes('create policy sp_timesheet_admin_update') && productionOsAccessMigration.includes('with check (public.is_admin())') && productionOsAccessMigration.includes('using (public.is_admin() or user_id = auth.uid())'), 'Live Production OS access hardening must remove the existing staff-wide timesheet write policy.');
requireMatch(productionOsFunction.includes('staffActions.has(body.action)') && productionOsFunction.includes("userClient.rpc('is_staff')") && productionOsFunction.includes("userClient.rpc('is_admin')"), 'Production OS service-role writes must require an active staff or admin account.');
requireMatch(readinessHandler.includes("userClient.rpc('is_admin')") && readinessHandler.includes("isAdmin!==true") && readinessHandler.toLowerCase().includes('admin capability required'), 'Production readiness reads must require an administrator before using service-role access.');
requireMatch(notificationSchema.includes('recipient_user_id uuid references auth.users(id) on delete cascade') && notificationSchema.includes('create policy notifications_recipient_select') && notificationSchema.includes('create policy notifications_recipient_update') && notificationSchema.includes('recipient_user_id, kind, title, body, offer_id') && notificationSchema.includes('membership.user_id') && notificationSchema.includes('membership.active = true') && notificationSchema.includes("grant_row.capability_key = 'offers.view'"), 'Canonical notification schema must create recipient-addressed quote notifications for active administrators.');
requireMatch(notificationSchema.includes("returns trigger\nlanguage plpgsql\nsecurity definer\nset search_path = ''\nas $notify$\nbegin") && notificationSchema.includes('membership.user_id') && notificationSchema.includes("grant_row.capability_key = 'offers.view'") && notificationSchema.includes("end;\n$notify$;"), 'Canonical notify_new_quote function must use a valid dollar-quoted SQL body and route to active admins and offers.view recipients.');
requireMatch(notificationRecipientMigration.includes('add column if not exists recipient_user_id uuid') && notificationRecipientMigration.includes('notifications_recipient_user_id_fkey') && notificationRecipientMigration.includes('create index if not exists notifications_recipient_created_idx'), 'Notification migration must restore recipient ownership, user foreign key, and recipient timeline index.');
requireMatch(notificationRecipientMigration.includes('revoke all privileges on table public.notifications from authenticated') && notificationRecipientMigration.includes('grant update (read_at) on table public.notifications to authenticated'), 'Authenticated clients must be able to update only the read marker, not notification content or FCM state.');
requireMatch(notificationRecipientMigration.includes('create policy notifications_recipient_select') && notificationRecipientMigration.includes('create policy notifications_recipient_update') && notificationRecipientMigration.includes('create policy notifications_recipient_delete') && (notificationRecipientMigration.split('recipient_user_id = (select auth.uid())').length - 1) === 4 && !notificationRecipientMigration.includes("staff_has_perm('notifications.view')"), 'Notification recipient policies must enforce recipient ownership without blocking explicitly authorized offers.view recipients.');
requireMatch(notificationRecipientMigration.includes('role.is_admin_role = true') && notificationRecipientMigration.includes("grant_row.capability_key = 'offers.view'") && notificationRecipientMigration.includes('recipient_user_id, kind, title, body, offer_id') && notificationRecipientMigration.includes('revoke all on function public.notify_new_quote() from public, anon, authenticated'), 'New quote notifications must be created per active administrator or offers.view recipient, and the trigger function must not be directly callable.');
requireMatch(notificationRecipientMigration.includes('n.recipient_user_id is not null') && notificationRecipientMigration.includes('where n.recipient_user_id is not null'), 'FCM dispatch and retry must ignore notifications without an explicit recipient.');
requireMatch(['sp_equipment_scans','sp_event_readiness','sp_field_proofs'].every(name => productionOsTimestampMigration.includes(`alter table public.${name} add column if not exists created_at`)), 'Production OS list tables must expose the created_at sort column used by the admin UI.');
const normalizedLicenseDenyMigration = licenseDenyMigration.replaceAll('\n', ' ').replaceAll('  ', ' ').replaceAll('  ', ' ').toLowerCase();
requireMatch(['license_core','license_core_audit','license_core_devices','license_entitlements','license_product_entitlements','license_products'].every(name => normalizedLicenseDenyMigration.includes(`on public.${name} for all to anon, authenticated using (false) with check (false)`)), 'License core tables must have explicit deny policies for direct anon/authenticated access.');
for (const signature of ['can_manage_org_member(uuid)', 'check_login_rate_limit(text, integer)', 'enforce_public_quote_rate_limit()', 'is_org_owner()', 'set_offer_public_code()', 'set_quote_defaults()', 'stagepulse_activate_license_device(uuid, text)']) {
  requireMatch(searchPathMigration.includes(`alter function public.${signature} set search_path = '';`), `SECURITY DEFINER search_path hardening is missing for ${signature}.`);
}


requireMatch(/name=["']phone["']/.test(teklif), 'teklif.html must expose the phone field by name.');
requireMatch(publicScript.includes('/script-controller.js'), 'script.js must load the local public controller.');
requireMatch(!publicScript.includes('cdn.jsdelivr.net/gh/ibrahimFOH'), 'Public controller must not fall back to a remote repository.');
requireMatch(!controller.includes('/core.js'), 'script-controller.js must not load the retired duplicate core controller.');
const quoteEndpoint = 'https://itasctyjzyewcykozuex.supabase.co/rest/v1/teklifler';
const quotePayloadFields = [
  'const payload = {',
  'name,',
  'phone: phone || null,',
  'email: email || null,',
  'type,',
  'event_type: eventType,',
  'location,',
  'people: Number(people),',
  'event_date: date,',
  'message'
];
requireMatch(
  publicScript.includes('async function saveQuoteToCrm()')
    && publicScript.includes(quoteEndpoint)
    && publicScript.includes("method: 'POST'")
    && publicScript.includes("apikey: publishableKey")
    && publicScript.includes("'Content-Type': 'application/json'")
    && publicScript.includes("Prefer: 'return=minimal'")
    && publicScript.includes("const publishableKey = 'sb_publishable_")
    && quotePayloadFields.every(fragment => publicScript.includes(fragment)),
  'Public quote form must POST the expected quote fields using only the Supabase publishable key.'
);
requireMatch(
  !publicScript.toLowerCase().includes('authorization:')
    && !/SUPABASE_SERVICE_ROLE_KEY|service_role|sb_secret_/i.test(publicScript)
    && !publicScript.includes('supabase-js@')
    && !teklif.includes('cf-turnstile'),
  'Public quote form must not use service-role/secret credentials, bearer authorization, a Supabase client bundle, or Turnstile.'
);
requireMatch(
  publicScript.includes('form.dataset.submitting')
    && publicScript.includes('https://wa.me/905320683012')
    && publicScript.includes('WhatsApp mesajı taslaktır')
    && publicScript.includes('CRM kaydı başarısız'),
  'Quote form must separate the CRM insert from WhatsApp draft delivery and preserve a failure fallback.'
);
const quoteSchemaForPublicInsert = read('supabase/schema.sql');
requireMatch(
  quoteSchemaForPublicInsert.includes('create policy quotes_public_insert on public.teklifler for insert to anon,authenticated with check(true)')
    && quoteSchemaForPublicInsert.includes('grant insert on public.teklifler to anon, authenticated')
    && quoteSchemaForPublicInsert.includes('revoke all on public.public_quotes from anon, authenticated, public'),
  'Public quote intake must be restricted to anonymous INSERT; direct public quote reads must remain revoked.'
);
requireMatch(/submit\.type\s*=\s*['"]submit['"]/.test(conversionScript), 'Offer enhancement must preserve native form submission.');

requireMatch(/analytics_storage:\s*['"]denied['"]/.test(consentScript), 'Consent defaults must deny analytics storage.');
requireMatch(consentScript.includes("const CONSENT_VERSION = '3';") && consentScript.includes("typeof parsed.analytics === 'boolean'") && consentScript.includes("analytics_storage: enabled ? 'granted' : 'denied'") && consentScript.includes("saveChoice(!!(choice && choice.checked))") && !consentScript.includes("raw === 'accepted'"), 'Analytics must load only after a current-version, granular opt-in; legacy blanket choices must be discarded.');
requireMatch(consentScript.includes('cookie-preferences-reset'), 'Public consent UI must expose a preference reset control.');
requireMatch(consentScript.indexOf("global.gtag('consent', 'update'") < consentScript.indexOf("document.getElementById('sp-google-analytics')"), 'Re-consent must restore analytics permission even when the analytics script is already loaded.');
for (const name of readdirSync(root).filter(name => name.endsWith('.html'))) {
  const html = read(name);
  requireMatch(!html.includes('googletagmanager.com/gtag/js'), `${name} must not load Google Analytics before consent.`);
  if (!['googlefb8642d0acf511e5.html', 'yandex_769a8a96e62608d1.html'].includes(name)) {
    requireMatch(html.includes('consent.js'), `${name} must load the shared consent manager.`);
  }
}


const authenticatedPathsMatch = serviceWorker.match(/const\s+AUTHENTICATED_PATHS\s*=\s*\[([^\]]+)\]/);
const authenticatedPaths = authenticatedPathsMatch
  ? [...authenticatedPathsMatch[1].matchAll(/['"]([^'"]+)['"]/g)].map(match => match[1])
  : [];
requireMatch(authenticatedPaths.includes('/admin') && !authenticatedPaths.includes('/portal'), 'Service worker must protect the sole CRM admin root and must not contain a personnel portal route.');
requireMatch(/function isOfflineShellAsset\(request,url\)\s*\{[\s\S]*?request\.method!=='GET'[\s\S]*?return \['script','style','image','font'\]/.test(serviceWorker), 'Only GET navigation and static app-shell assets may be cached for authenticated screens.');
requireMatch(/if\s*\(isAuthenticatedPath\(url\.pathname\)\)\s*\{[\s\S]*?if\s*\(isOfflineShellAsset\(request,url\)\)[\s\S]*?else\s*\{\s*event\.respondWith\(fetch\(request,\s*\{\s*cache:\s*'no-store'\s*\}\)\)\s*;\s*\}\s*return;/.test(serviceWorker), 'Authenticated API and data requests must remain network-only; only static shell resources may use offline cache.');
requireMatch(serviceWorker.includes("'/index.html'") && serviceWorker.includes('Promise.allSettled'), 'Service worker install must build a resilient offline shell.');
requireMatch(/status\s*:\s*503/.test(serviceWorker), 'Service worker must return an explicit offline failure response when no shell exists.');

for (const city of ['adana', 'gaziantep', 'hatay', 'mersin', 'sanliurfa']) {
  const html = read(`${city}/index.html`);
  requireMatch(html.includes('property="og:title"') && html.includes('"@type":"Service"'), `${city} regional page must include supported OG and Service metadata.`);
}

const regionsPage = read('bolgeler.html');
requireMatch(regionsPage.includes('Hatay · Adana · Gaziantep · Şanlıurfa · Mersin'), 'Public regions page must list only active service regions.');
requireMatch(!regionsPage.includes('href="antalya/"'), 'Public regions page must not link to Antalya as a service region.');
requireMatch(regionsPage.includes('Antalya aktif hizmet bölgesi değildir'), 'Public regions page must explicitly distinguish Antalya from active service regions.');
const sitemap = read('sitemap.xml');
requireMatch(!sitemap.includes('stagepulse.com.tr/antalya/'), 'Sitemap must not advertise Antalya as a service region.');

for (const [path, headers] of [['_headers', rootHeaders], ['admin/_headers', adminHeaders]]) {
  for (const header of ['Content-Security-Policy:', 'X-Frame-Options: DENY', 'X-Content-Type-Options: nosniff', 'Referrer-Policy:', 'Permissions-Policy:']) {
    requireMatch(headers.includes(header), `${path} must set ${header}`);
  }
  requireMatch(headers.includes("frame-ancestors 'none'"), `${path} CSP must deny framing.`);
}

for (const [path, html] of [['admin/index.html', adminHtml]]) {
  const hasStaticSri = html.includes(`integrity="${supabaseSri}"`) && html.includes('crossorigin="anonymous"');
  const hasDynamicPinnedFallback = path === 'admin/index.html' && html.includes('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.112.4') && html.includes('https://fastly.jsdelivr.net/npm/@supabase/supabase-js@2.112.4');
  requireMatch(hasStaticSri || hasDynamicPinnedFallback, `${path} must pin the Supabase JS version and use an approved loading strategy.`);
  requireMatch(!/<input[^>]+(?:id=["']login(?:Username|Password|User|Pass)["'])[^>]+name=/i.test(html), `${path} login credentials must not be successful controls during an unhandled native submit.`);
}
requireMatch(
  !publicScript.includes('supabase-js@')
    && publicScript.includes('sb_publishable_')
    && !/SUPABASE_SERVICE_ROLE_KEY|service_role|sb_secret_/i.test(publicScript)
    && !/Authorization\\s*:/i.test(publicScript),
  'Public quote form may use a publishable key for RLS-protected INSERT only; secret credentials and bearer tokens are forbidden.'
);
requireMatch(quoteView.includes('supabase-js@2.112.4') && quoteView.includes(`integrity="${supabaseSri}"`), 'Public quote view must pin the verified Supabase asset and enforce SRI.');
requireMatch(!publicScript.includes("supabase-js@2\'"), "Public quote form must not include a floating Supabase client CDN URL.");
requireMatch(!quoteView.includes('supabase-js@2"'), 'Public quote view must not use a floating major-version CDN URL.');
requireMatch(quoteAclMigration.includes('revoke execute on function public.get_public_quote(text) from public, authenticated;') && quoteAclMigration.includes('revoke execute on function public.respond_to_quote(text, text) from public, authenticated;') && quoteAclMigration.includes('grant execute on function public.get_public_quote(text) to anon;') && quoteAclMigration.includes('grant execute on function public.respond_to_quote(text, text) to anon;'), 'Customer quote RPCs must remain token-accessible to anon but not executable by authenticated users.');
requireMatch(quoteView.includes('persistSession: false') && quoteView.includes('autoRefreshToken: false') && quoteView.includes('detectSessionInUrl: false'), 'Public quote view must use an isolated anonymous Supabase client.');
requireMatch(!/loginForm\.(?:method|action)\s*=/.test(adminRuntime), 'Admin runtime must not add a credential POST fallback.');

requireMatch(/app\.src\s*=\s*['"]admin\.js\?/.test(adminHtml) && !adminHtml.includes('admin-bundle.js'), 'Admin page must load the active admin.js entrypoint.');
requireMatch(adminJs.includes('detectSessionInUrl: false') && adminJs.includes('storage: window.sessionStorage') && adminJs.includes("storageKey: 'stagepulse-admin-auth-v2'"), 'Admin client must use the canonical session-only auth storage.');
requireMatch(adminRuntime.includes('navigator.onLine') && adminRuntime.includes('adminBootRetry') && /aria-live=["']assertive["']|role=["']alert["']/.test(adminRuntime), 'Admin boot failure must distinguish offline state and expose an accessible retry.');

const adminJsFiles = readdirSync(resolve(root, 'admin')).filter(name => name.endsWith('.js')).map(name => `admin/${name}`);
for (const path of adminJsFiles) {
  if (path === 'admin/admin.js') {
    const adminEntry = read(path);
    requireMatch(adminEntry.includes("storageKey: 'stagepulse-admin-auth-v2'") && adminEntry.includes('storage: window.sessionStorage') && adminEntry.includes('detectSessionInUrl: false'), 'admin.js must create the canonical session-only admin client.');
  } else if (path !== 'admin/admin-runtime.js') {
    requireMatch(!read(path).includes('createClient(') && !read(path).includes('createClient?.('), `${path} must use the canonical admin client instead of creating a fallback.`);
  }
}

if (failures.length) {
  console.error(failures.map(message => `FAIL: ${message}`).join('\n'));
  process.exit(1);
}
console.log('Web security validation passed.');