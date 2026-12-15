# Stagepulse Production Acceptance Test Plan

Bu plan CI'nin yerine geçmez; CI'nin doğrulayamadığı gerçek kullanıcı ve cihaz davranışını kapsar.

## Test hesabı

Use the single authorized owner/admin account. For destructive CRUD tests, use a separate disposable environment; never use production customer data as test data.

Required credentials, when automated testing is enabled, are supplied only through GitHub environment secrets. Never place them in HTML, JavaScript, workflow files, logs, or repository files.

## Single-admin acceptance

- Login with username and password
- Invalid credentials return a generic error
- Refresh preserves the session
- Logout invalidates the session
- Non-admin receives 403 from admin-only API
- Customer create/edit/read
- Offer create/edit/status transition
- Job/event linkage
- Staff assignment
- Equipment assignment
- Finance read/write authorization
- Approval request and decision authorization
- Notification visibility by user
- Activity log insertion

- Admin → Üretim Merkezi: CRM lead, vardiya, ekipman tarama, depo işi, saha kanıtı, olay, bakım, satın alma ve etkinlik hazırlık listeleri yüklenir.
- Üretim Merkezi tablolarında RLS etkin; yetkisiz kullanıcı başka kullanıcının personel/operasyon kayıtlarını okuyamaz veya değiştiremez.

## Public web acceptance

Automated by `production-smoke.yml`:

- home
- services
- engineering
- gallery
- documents
- quote page
- robots.txt
- sitemap.xml
- web manifest
- admin shell
- security response headers

## Pass criteria

A release is accepted only when:

1. Static/security CI is successful.
2. Production smoke is successful.
4. Authenticated acceptance tests pass for changed areas.
6. No known P0/P1 regression remains.

## Evidence

Record the release version, commit SHA, test date, device model/Android version, account role, and pass/fail result. Do not record passwords, access tokens, refresh tokens, or private customer data.
