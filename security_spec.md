# Security Specification — EntreSinais RBAC & Activity Authorization

## 1. Data Invariants
1. **Privilege Separation (Gestor vs. Professor vs. Estudante)**:
   - Only a verified Gestor Escolar / Desenvolvedor (`gabrieljoseholanda19@gmail.com` or `brenaholanda99@gmail.com` bootstrapped admins, or an authorized user with `/users/{uid}.role == 'gestor'` and `status == 'autorizado'`) can create, update, or delete `/roleAssignments/{assignmentId}` or modify another user's `role` or `status`.
   - Self-registration of `/users/{uid}` by non-admin users CANNOT self-assign `role: 'gestor'` or `role: 'professor'` unless claiming an active, matching `/roleAssignments/{assignmentId}` whose verified email equals `request.auth.token.email`. Unassigned users may only create `/users/{uid}` with `role: 'pendente'` and `status: 'pendente'`.
2. **Preventing Early Student Access (`liberadaParaAlunos`)**:
   - Lesson plans in `/lessonPlans/{planId}` with `liberadaParaAlunos == false` are strictly inaccessible (`get` and `list`) to students (`estudante`) and pending/unauthenticated users.
   - Students may ONLY read `/lessonPlans/{planId}` when `resource.data.liberadaParaAlunos == true` AND `/users/{uid}.status == 'autorizado'` AND `/users/{uid}.role == 'estudante'`.
   - Global quiz and visual sign practice release flags in `/activityAccessConfig/global` can only be modified by authorized `professor` or `gestor` accounts.
3. **PII Isolation**:
   - `/users/{userId}` containing user emails can only be read by the account owner (`request.auth.uid == userId`) or an authorized `gestor`.
   - `/roleAssignments/{assignmentId}` can only be listed by a `gestor` or filtered strictly to `resource.data.email == request.auth.token.email`.
   - `/studentProgress/{studentId}` can only be created/updated by the student owner (`request.auth.uid == studentId` with `role == 'estudante'` and `status == 'autorizado'`), read by the owner or an authorized `professor`/`gestor`, and listed ONLY by an authorized `professor`/`gestor` (`limit(50)`).
4. **Input & Timestamp Integrity**:
   - All document IDs are checked with `isValidId()` (`^[a-zA-Z0-9_\-]+$`, `<= 128`).
   - All `createdAt` and `updatedAt` timestamps must equal `request.time`, and `createdAt` / `ownerId` / `uid` remain immutable after creation.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Self-Elevation on Sign-Up (`users/{uid}`)**: Student sends `{ uid: studentUid, role: 'gestor', status: 'autorizado', ... }` without a matching assignment -> `PERMISSION_DENIED`.
2. **Self-Elevation to Professor (`users/{uid}`)**: Unassigned user sends `{ uid: userUid, role: 'professor', status: 'autorizado', ... }` -> `PERMISSION_DENIED`.
3. **Profile Role Tampering (`users/{uid}` update)**: Student updates their own `/users/{studentUid}` with `{ role: 'professor' }` -> `PERMISSION_DENIED`.
4. **Ghost Field Injection (`users/{uid}`)**: User adds unexpected field `{ isAdmin: true }` on create or update -> `PERMISSION_DENIED`.
5. **Email Spoofing (`users/{uid}`)**: Token has `email: 'gabrieljoseholanda19@gmail.com'` with `email_verified: false` -> `PERMISSION_DENIED`.
6. **Unauthorized Assignment Claim (`users/{uid}`)**: Student claims someone else's `assignmentId` (`assign.email != request.auth.token.email`) -> `PERMISSION_DENIED`.
7. **Unauthorized Role Assignment Write (`roleAssignments/{id}`)**: Professor or Student tries to create a `/roleAssignments` doc granting themselves `gestor` -> `PERMISSION_DENIED`.
8. **Early Access List Scraping (`lessonPlans`)**: Student executes unfiltered `list` on `/lessonPlans` without `where('liberadaParaAlunos', '==', true)` -> `PERMISSION_DENIED`.
9. **Early Access Direct Get (`lessonPlans/{draftId}`)**: Student attempts `getDoc` on an unreleased lesson plan (`liberadaParaAlunos == false`) -> `PERMISSION_DENIED`.
10. **Student Tampering with Release Flag (`lessonPlans/{id}`)**: Student attempts to update `liberadaParaAlunos: true` -> `PERMISSION_DENIED`.
11. **Student Unlocking Quiz Config (`activityAccessConfig/global`)**: Student updates `quizLiberado: true` -> `PERMISSION_DENIED`.
12. **ID Poisoning & Timestamp Forgery (`lessonPlans/{1.5kb_id}`)**: Teacher sends oversized document ID or backdated `createdAt` timestamp != `request.time` -> `PERMISSION_DENIED`.
13. **Cross-Student Progress Read/Write (`studentProgress/{otherStudentUid}`)**: Student tries to read, list, or overwrite another student's `/studentProgress` document -> `PERMISSION_DENIED`.
