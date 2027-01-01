# Validation report

Run: 2027-01-01T09:30:42.038Z  
Target: http://127.0.0.1:3000  
Result: **89/89 passed**

Legend: `[API]` through HTTP · `[DB]` direct SQL as the anon/authenticated role (bypasses all app code) · `[SRC]` source scan

## 1. Functional — teacher account

- [x] [API] Creating a teacher account works — `HTTP 201`
- [x] [DB] A 'free' subscription is created automatically — `{"plan":"free","status":"active"}`
- [x] [API] Wrong password is rejected
- [x] [API] Sign in works
- [x] [API] Sign out works
- [x] [API] Password recovery works end to end

## 2. Functional — students and the free-plan cap

- [x] [API] Adding students works — `5/5 created`
- [x] [API] The 6th student is refused on the free plan — `HTTP 409 PLAN_LIMIT_STUDENTS`
- [x] [DB] The cap holds against a direct SQL insert (not just the UI)
- [x] [API] Editing a student works
- [x] [API] Deleting a student works

## 3. Functional — schedule and sessions

- [x] [API] An online session generates a valid Jitsi link automatically — `https://meet.jit.si/ostadi-0349bb649d354a808c66beaee0540c4d`
- [x] [API] An in-person session carries no video link
- [x] [API] Editing/cancelling a session updates its status

## 4. Functional — attendance and payments

- [x] [API] Attendance is saved
- [x] [DB] Marking an absence queues the guardian alert (event placeholder) — `1 notification(s)`
- [x] [API] A past-due pending payment is computed as 'overdue' automatically — `overdue`
- [x] [API] A paid payment records paid_at
- [x] [API] The same student cannot be billed twice in one month
- [x] [DB] Dashboard figures match the database exactly — `api(4,4000,1) db(4,4000,1)`

## 5. Public search and browsing

- [x] [API] Search only returns verified + published teachers — `api 99 vs db 99`
- [x] [API] A pending profile never appears, even with is_public = true — `HTTP 404`
- [x] [API] Subject filter is correct
- [x] [API] Wilaya filter is correct
- [x] [API] Price range filter is correct
- [x] [API] Lesson-mode filter is correct
- [x] [API] Combined filters are correct

## 6. Booking and reviews

- [x] [API] A trial booking creates a correct 'scheduled' session
- [x] [DB] The teacher is notified of the booking
- [x] [API] A booking in the past is refused
- [x] [API] Online booking is refused for a plan without that feature — `BOOKING_UNAVAILABLE`
- [x] [API] Reviewing before the session is completed is refused — `REVIEW_SESSION_NOT_COMPLETED`
- [x] [API] A review is accepted once the session is completed
- [x] [API] The same session cannot be reviewed twice
- [x] [API] A review with a wrong token is refused

## 7. Security — isolation between teachers

- [x] [API] Teacher B does not see teacher A's students — `0 own rows`
- [x] [API] Teacher B cannot edit teacher A's student — `HTTP 404`
- [x] [DB] RLS: teacher B reading A's students directly — `returned 0 rows (RLS filtered)`
- [x] [DB] RLS: teacher B reading A's payments directly — `returned 0 rows (RLS filtered)`
- [x] [DB] RLS: teacher B reading A's sessions directly — `returned 0 rows (RLS filtered)`
- [x] [DB] RLS: anon reading the students table — `permission denied for table students`
- [x] [DB] RLS: anon reading guardian phone numbers — `permission denied for table students`
- [x] [DB] RLS: anon reading verification documents — `permission denied for table teachers`
- [x] [DB] RLS: anon reading the reports table — `permission denied for table reports`
- [x] [DB] A teacher cannot self-verify with a direct SQL update
- [x] [DB] Row Level Security is enabled on every sensitive table — `all enabled`

## 8. Security — private data never leaves through a public API

- [x] [API] The public profile response contains no private field — `checked raw JSON`
- [x] [API] The search response contains no private field — `checked raw JSON`
- [x] [API] The teacher's own phone number is not published

## 9. Security — backend validation and access control

- [x] [API] An invalid phone number is rejected by the backend — `HTTP 422`
- [x] [API] An out-of-range rating is rejected
- [x] [API] An absurd price is rejected
- [x] [API] A too-short report reason is rejected
- [x] [API] /api/students is unreachable without a session — `HTTP 401`
- [x] [API] /api/sessions is unreachable without a session — `HTTP 401`
- [x] [API] /api/payments is unreachable without a session — `HTTP 401`
- [x] [API] /api/offers is unreachable without a session — `HTTP 401`
- [x] [API] /api/stats is unreachable without a session — `HTTP 401`
- [x] [API] /api/profile is unreachable without a session — `HTTP 401`
- [x] [API] A non-admin cannot reach the admin API — `HTTP 403`

## 10. Trust & safety

- [x] [API] A visitor can file a report and it reaches the queue
- [x] [DB] A teacher cannot read reports filed against them — `returned 0 rows (RLS filtered)`
- [x] [DB] An administrator does see the reports — `3 report(s)`
- [x] [DB] No unverified profile can be listed
- [x] [API] The privacy policy and terms are published
- [x] [API] The privacy policy addresses minors' data explicitly
- [x] [API] The terms state the platform is an intermediary, not a guarantor
- [x] [SRC] There is no direct anonymous chat between teacher and student — `30 API routes, none messaging`

## 11. i18n

- [x] [API] The Arabic page sets dir="rtl"
- [x] [API] The French page sets dir="ltr"
- [x] [API] Both languages render their own content
- [x] [API] /fr/teachers renders without breaking — `HTTP 200`
- [x] [API] /fr/login renders without breaking — `HTTP 200`
- [x] [API] /fr/signup renders without breaking — `HTTP 200`
- [x] [API] /fr/privacy renders without breaking — `HTTP 200`
- [x] [API] /fr/terms renders without breaking — `HTTP 200`
- [x] [SRC] No hardcoded UI copy outside the dictionaries — `scanned src/app + src/components`

## 12. Performance

- [x] [API] Search stays fast with 223 teachers — `28 ms`
- [x] [API] The marketplace page is server-rendered and light enough for 3G — `126 KB of HTML, content visible without client JS`
- [x] [DB] The wilaya search uses an index (no sequential scan on teachers) — `index scan used`
- [x] [DB] Search columns (subject, level, wilaya, price) are indexed — `5/5 indexes`

## 13. Payment readiness (structure only)

- [x] [API] An admin can upgrade a plan manually
- [x] [API] The student cap lifts after the upgrade
- [x] [API] A public profile can be enabled on a paid plan
- [x] [DB] Downgrading unpublishes the profile automatically
- [x] [DB] Every plan change is written to the audit trail — `2 events`
- [x] [SRC] The future payment-gateway integration point is documented in code

## 14. Admin — verification flow

- [x] [API] An admin can approve a verification
- [x] [API] Rejecting also unpublishes the profile

## Not automatable — requires humans before launch

- [ ] Soft launch with 3–5 real teachers for at least one week
- [ ] Collect their feedback on adding a student, dashboard clarity, payment accuracy
- [ ] Confirm each teacher's phone number really reaches them
- [ ] Manually review the first 10 profiles before approving them for search
- [ ] Daily monitoring of signups and error logs during week one
- [ ] Treat every incoming report as top priority during week one
- [ ] Weekly check that no teacher exceeded their plan through a logic hole
- [ ] Legal review of the terms and privacy policy by an Algerian lawyer
