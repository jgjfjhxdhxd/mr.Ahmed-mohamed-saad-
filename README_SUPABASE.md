# Supabase notes

The portal connects to the existing project `rdratiuwajcuyubeyrwj` with a publishable key only.

Database migrations applied:
- Hide demo seed courses outside preparatory grade 3 by setting them to draft.
- Limit course purchase to the authenticated student's exact stage, grade, and track.
- Protect profile role/academic placement from client-side edits (students can update their display name only).
- Record wallet test purchases as `wallet_test`, not as Fawry transactions.
- Add a pending Fawry request flow and teacher-only manual confirmation RPC.
- Add a unique student/course enrollment index.
- Create public `course-media` and private `lesson-videos` storage buckets with teacher/student policies.

New students get a zero-balance wallet from the existing Auth trigger. The 50,000 EGP test balance is assigned only by the admin-only SQL setup block to the exact demo account email.
