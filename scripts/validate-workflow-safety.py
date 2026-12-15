#!/usr/bin/env python3
import pathlib
import re

ROOT = pathlib.Path(__file__).resolve().parents[1]
WORKFLOWS = ROOT / ".github" / "workflows"

errors = []
known_action_commits = {
    "actions/checkout": {
        "11d5960a326750d5838078e36cf38b85af677262",
        "fbc6f3992d24b796d5a048ff273f7fcc4a7b6c09",
        "3d3c42e5aac5ba805825da76410c181273ba90b1",
    },
    "actions/setup-node": {"49933ea5288caeca8642d1e84afbd3f7d6820020"},
    "actions/setup-java": {"cf277c60eb25467037889841efdb72551f06f6c3"},
    "android-actions/setup-android": {"9fc6c4e9069bf8d3d10b2204b1fb8f6ef7065407", "035682743ab223ec9c6169af09811dff8247e520"},
    "gradle/actions/setup-gradle": {"ed408507eac070d1f99cc633dbcf757c94c7933a"},
    "gitleaks/gitleaks-action": {"e0c47f4f8be36e29cdc102c57e68cb5cbf0e8d1e"},
    "zizmorcore/zizmor-action": {"45d7276c9ca790aabd705e31ca99c6185c3e76dd"},
    "aquasecurity/trivy-action": {"a9c7b0f06e461e9d4b4d1711f154ee024b8d7ab8"},
    "github/codeql-action/upload-sarif": {"1fc58d04a4d4374f921bdac573c3811c240f9c26"},
    "google/osv-scanner-action/.github/workflows/osv-scanner-reusable.yml": {"b1d267aea5211fa648d9d442fa64b90dbdcbdd36"},
    "ossf/scorecard-action": {"2d1146689b8cda280b9bc96326124645441f03bc"},
    "actions/setup-python": {"82c7e631bb3cdc910f68e0081d67478d79c6982d"},
    "supabase/setup-cli": {"45a513f8c64c0bc8e0e3dfe572b5c95be85f6359"},
    "actions/attest-build-provenance": {"4d101475d8b20a2381f78447822ac1eab6504dd8"},
    "denoland/setup-deno": {"22d081ff2d3a40755e97629de92e3bcbfa7cf2ed"},
    "actions/configure-pages": {"983d7736d9b0ae728b81ab479565c72886d7745b"},
    "actions/upload-pages-artifact": {"56afc609e74202658d3ffba0e8f6dda462b719fa"},
    "actions/upload-artifact": {"ea165f8d65b6e75b540449e92b4886f43607fa02"},
    "actions/deploy-pages": {"d6db90164ac5ed86f2b6aed7e0febac5b3c0c03e"},
    "softprops/action-gh-release": {"3bb12739c298aeb8a4eeaf626c5b8d85266b0e65"},
    "github/codeql-action/init": {"6f2ac81f5cd81fe351a197ba0b00d91d03cd2aee"},
    "github/codeql-action/analyze": {"6f2ac81f5cd81fe351a197ba0b00d91d03cd2aee"},
}
for path in sorted(WORKFLOWS.glob("*.yml")):
    text = path.read_text(encoding="utf-8")
    for line_number, line in enumerate(text.splitlines(), 1):
        if line.lstrip().startswith("#"):
            continue
        match = re.search(r"\buses:\s*([^@\s]+)@([^\s#]+)", line)
        if match and not re.fullmatch(r"[0-9a-f]{40}", match.group(2)):
            errors.append(
                f"{path.relative_to(ROOT)}:{line_number}: action {match.group(1)} is not pinned to a commit SHA"
            )
        elif match and match.group(2) not in known_action_commits.get(match.group(1), set()):
            errors.append(
                f"{path.relative_to(ROOT)}:{line_number}: action {match.group(1)} uses an unverified or mismatched commit"
            )

canonical = WORKFLOWS / "stagepulse-ci.yml"
if not canonical.exists():
    errors.append("Canonical Stagepulse CI workflow is missing")
else:
    ci = canonical.read_text(encoding="utf-8")
    if not re.search(r"apply_missing:\s*\n\s*description:.*\n\s*required:\s*true\s*\n\s*default:\s*false\b", ci):
        errors.append("Supabase migration apply must default to false in canonical CI")
    if "environment: production" not in ci:
        errors.append("Production Supabase operations must retain environment protection")
    if "Manual Supabase Migration Audit" not in ci:
        errors.append("Canonical CI must retain the migration audit gate")

license_apk = WORKFLOWS / "license-app-build.yml"
if not license_apk.is_file():
    errors.append("Ses Merkezi license APK workflow is missing")
else:
    license = license_apk.read_text(encoding="utf-8")
    if "gradle :license-app:assembleDebug --no-daemon" not in license:
        errors.append("Ses Merkezi license workflow must build only the retained license-app APK")
    if "android/license-app/build/outputs/apk/debug/license-app-debug.apk" not in license:
        errors.append("Ses Merkezi license APK artifact path is missing")

trigger_block = release.split("permissions:", 1)[0]
if not re.search(r"(?m)^on:\s*\n\s+workflow_dispatch:\s*$", trigger_block):
    errors.append("Android release must remain manually triggered")
if re.search(r"(?m)^\s+(push|pull_request|schedule):", trigger_block):
    errors.append("Android release must not publish automatically on code pushes or schedules")
if re.search(r"(?m)^\s+publish:", release) or "PUBLISH_RELEASE" in release:
    errors.append("Android release must not require a separate publish toggle")
if not re.search(r"(?m)^permissions:\s*\n\s+contents:\s*write\s*$", release):
    errors.append("Android release must declare contents: write")
if "environment: production" not in release:
    errors.append("Android release must retain production environment protection")
if "test \"$cert\" = \"$EXPECTED_CERT_SHA256\"" not in release or "apksigner" not in release:
    errors.append("Android release must verify signing certificate and APK signature before upload")
if "draft: false" not in release or "prerelease: true" not in release:
    errors.append("Android assets must first be published as a non-latest prerelease")

for step in (
    "Upload verified assets to a non-latest prerelease",
    "Publish verified manifest",
    "Sync verified release metadata and notifications",
    "Promote verified prerelease to latest release",
):
    if not re.search(r"- name: " + re.escape(step) + r"\n(?!\s+if:)", release):
        errors.append(f"Android publishing step is missing or conditionally gated: {step}")

ordered_steps = (
    "Upload verified assets to a non-latest prerelease",
    "Verify release downloads before publishing manifest",
    "Preflight Supabase metadata access",
    "Sync verified release metadata and notifications",
    "Publish verified manifest",
    "Promote verified prerelease to latest release",
)
positions = [release.find(f"- name: {step}") for step in ordered_steps]
if -1 in positions or positions != sorted(positions):
    errors.append("Android release must preflight and sync production metadata before publishing its public manifest")
if 'select 1 as stagepulse_release_preflight' not in release or 'http_status' not in release:
    errors.append("Android release must verify Supabase SQL API access before production mutation")

if errors:
    raise SystemExit("\n".join(errors))
print("Workflow action pins and destructive-operation defaults are safe")
