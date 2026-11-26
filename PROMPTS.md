# Frequent Flyer Portal: Project Prompts Log

This document records the exact prompts used during the planning, specification revisions, and implementation phases of the Frequent Flyer Portal project.

---

## 1. Initial Architecture & Planning Prompt

```text
You are a Senior Full-Stack MERN Engineer, Software Architect, and QA Engineer.

We are building a brand-new project called "Frequent Flyer Portal" from scratch.

TECH STACK
- Frontend: React.js with Vite
- Backend: Node.js with Express.js
- Database: MongoDB with Mongoose
- Testing: Vitest, React Testing Library, and Supertest
- Frontend and backend must be properly separated.

PROJECT OBJECTIVE
Build a professional, end-to-end Frequent Flyer Portal for airline floor staff. The existing manual paper and Excel-based workflow must be replaced with a reliable digital system.

PLANNED MVP FEATURES
1. Dashboard with member statistics and recent activity.
2. Member management: create, view, update, search, filter and deactivate members.
3. Member profiles containing membership ID, name, email, phone, tier, status and points balance.
4. Points management: staff can credit or debit points with a mandatory reason.
5. Points transaction history with transaction type, amount, reason, date and resulting balance.
6. Search by membership ID, member name and email.
7. Filters for membership tier and member status.

BUSINESS RULES
- Membership IDs must be unique.
- Email addresses must be validated and normalized.
- Points must be positive integers.
- A member cannot have a negative points balance.
- Every points operation must have a transaction record.
- Duplicate point operations must be prevented.
- Deactivated members must not be available for new points operations.
- Preserve historical transaction records.
- Do not permanently delete member records.
- Do not invent airline-specific earning, redemption or tier qualification rules.

NON-FUNCTIONAL REQUIREMENTS
- Friendly empty states.
- Visible loading indicators during asynchronous requests.
- Proper error handling for failed API requests.
- Network disconnection detection and retry functionality.
- Preserve form input when network requests fail.
- Prevent duplicate submissions.
- Validate forms and highlight invalid fields in red.
- Sanitize text inputs against XSS before storing them in application state and before database persistence.
- Keyboard-accessible interactive elements.
- Appropriate ARIA labels and semantic HTML.
- Target 100% Lighthouse accessibility.
- Target Lighthouse scores above 90.
- Simulated analytics console message after successful primary actions: [Analytics] User interacted with End-to-End Frequent Flyer Portal
- Monochromatic corporate design system.
- No arbitrary hex colors. Use centralized design tokens and consistent 16px/32px spacing.

SCOPE RESTRICTIONS
- No real airline API integration.
- No actual flight booking.
- No automatic miles calculation.
- No real rewards redemption.
- No unnecessary authentication, payment functionality or external services.

YOUR TASK
1. Understand all requirements.
2. Propose a detailed product specification.
3. Define every page and user workflow.
4. Design MongoDB collections and relationships.
5. Define REST API endpoints and request/response structures.
6. Recommend a scalable MERN folder structure.
7. Define frontend and backend testing strategy.
8. Map acceptance criteria to tests.
9. Identify edge cases and security risks.
10. Provide an implementation sequence following strict Test-Driven Development.

STRICT INSTRUCTIONS
Planning only. Do not create, edit or delete source code. Do not install packages. Do not start implementation. Do not skip requirements. Document undefined business rules. Return a structured technical implementation plan and wait for approval.
```

---

## 2. Architecture Plan Revision Prompt 1

```text
Your architecture plan is approved with the following corrections. Update the technical specification before implementation.

1. Email uniqueness was not explicitly required in the original TRD. Document it as an assumption and do not enforce a unique email constraint unless justified.
2. Ensure MongoDB atomic transactions work using a replica-set-compatible development and testing environment.
3. Use mongodb-memory-server replica set for integration tests involving transactions.
4. Ensure membership ID generation is collision-safe under concurrent registrations.
5. Initial points assigned during member registration must create a corresponding immutable ledger transaction.
6. Network resilience must detect both browser offline status and actual API/server failures. Do not rely only on navigator.onLine.
7. Preserve form data after failed requests and provide safe manual retry. Do not automatically repeat non-idempotent operations without an idempotency key.
8. Maintain server-side validation, safe output handling and React's built-in escaping alongside input sanitization.
9. Preserve member reactivation functionality.
10. Clarify that points transaction records are append-only and cannot be edited or deleted through the API.

Update the architecture, business rules, API contracts and test mapping accordingly.

Do not create or modify application source code. Do not install dependencies. Return only the revised decisions and unresolved questions. Wait for approval.
```

---

## 3. Architecture Plan Revision Prompt 2

```text
Make the following final corrections to the revised Frequent Flyer Portal technical specification.

1. **MongoDB Replica Set Requirement:**
   Remove the standalone MongoDB fallback for points operations. A replica-set-compatible MongoDB environment is mandatory for local development, production, and integration testing because member balance updates and immutable ledger entries must remain atomic. If replica-set transactions are unavailable, points operations must fail safely rather than use a non-atomic fallback.

2. **Initial Points Limit:**
   Make initialPoints optional during member registration. Set a configurable maximum of 100,000 points per registration as a documented business assumption. Accept only integers from 0 to 100,000. Reject decimals, negative values, invalid strings, and values above the limit.

3. **Member Registration Idempotency:**
   Define how duplicate member registration requests are prevented after network timeouts. Use a unique registration idempotency key and ensure safe retries do not create duplicate members. Clarify how this works when initial points are also assigned.

4. **Accessibility:**
   Set WCAG 2.2 AA as the required accessibility conformance target. Keep Lighthouse Accessibility score of 100 as the project target, but do not treat the Lighthouse score alone as proof of WCAG compliance.

5. **TDD Sequence:**
   Ensure every implementation phase follows this order: write tests, verify that relevant tests fail for the expected reason, implement the feature, and verify that tests pass. Do not implement features before their corresponding failing tests.

Update the relevant business rules, architecture, API contracts, acceptance criteria, and phase-wise implementation sequence.

Do not create or modify application source code. Do not install dependencies.

Return the final revised decisions and any remaining unresolved questions only. Wait for approval.
```

---

## 4. Final Technical Audit Prompt

```text
Perform the final technical audit and update the Frequent Flyer Portal specification with these last two corrections:

1. **Concurrent Idempotency Handling:**
   For both member registration and points transactions, handle simultaneous requests using the same idempotency key. Database unique constraints must prevent duplicate operations. If a duplicate-key conflict occurs, safely retrieve and return the already-committed result instead of returning an unhandled server error. Ensure this also works when the original request includes initial points.

2. **Idempotency Payload Verification:**
   Store a deterministic request payload hash/fingerprint alongside each idempotency key. If the same key is reused with a different request payload, return HTTP 409 Conflict. If the key and payload match, return the original successful result without repeating the operation. Apply this to registration and points adjustments.

3. **Membership ID Collision Retry:**
   If a membership ID collision aborts a MongoDB transaction, retry the complete registration transaction using a new session/transaction and a newly generated ID. Do not continue using an aborted transaction.

Update the relevant API contracts, database design, business rules, error handling and test mapping.

Do not create or modify application source code. Do not install dependencies.

Return the final updated specification and confirm that no unresolved questions remain. Wait for approval before implementation.
```

---

## 5. Implementation Phase 1 Prompt (Current)

```text
You are now implementing the approved Frequent Flyer Portal architecture.

First create the MERN project structure with separate frontend and backend folders.

Configure React + Vite, Express + Node.js, MongoDB + Mongoose, Vitest, React Testing Library, Supertest, ESLint and environment variable configuration.

IMPORTANT: WRITE TESTS BEFORE IMPLEMENTATION.

Create comprehensive frontend and backend tests for member CRUD, search and filtering, duplicate IDs, email validation, points credit/debit, insufficient points, invalid amounts, transaction history, duplicate operation prevention, empty states, loading states, API errors, network failures, retry functionality, input sanitization, form validation, keyboard navigation, accessibility and analytics logging.

Add isolated database testing using an appropriate test MongoDB setup. Never use production data or credentials.

Create root PROMPTS.md and document this exact prompt and the previous planning prompt.

STRICT RULE: Do not implement application business logic yet. Do not write placeholder implementations just to make tests pass.

Run tests and report which tests fail because implementation is not yet present. Summarize created files, dependencies and test results.
```


---

## 6. Backend Implementation Prompt

```text
Implement the Frequent Flyer Portal backend using the approved architecture and existing tests.

1. Build clean Express routes, controllers, services and middleware.
2. Create Mongoose Member and PointsTransaction models.
3. Implement member CRUD with soft deactivation.
4. Implement search, pagination and tier/status filters.
5. Implement points credit and debit with transaction history.
6. Ensure balance updates and transaction records are atomic using MongoDB transactions.
7. Implement idempotency to prevent duplicate points operations.
8. Validate all incoming request data on the server.
9. Sanitize text before database persistence.
10. Add centralized error handling and consistent API responses.
11. Add request validation, appropriate HTTP status codes and safe error messages.
12. Protect against invalid ObjectIds, duplicate records and malformed requests.
13. Use environment variables for secrets and database configuration.
14. Never expose database credentials or sensitive internal errors.
15. Add appropriate CORS and JSON payload limits.

Follow the existing test suite. Do not weaken, delete or skip tests to make the build pass. Run all backend tests and fix implementation issues until they pass. Do not modify unrelated frontend files. Append this exact prompt to root PROMPTS.md.
```


---

## 7. Frontend Implementation Prompt

```text
Implement the Frequent Flyer Portal frontend using React and Vite. Follow the approved product specification, design system and existing tests.

DESIGN: Create a clean, modern, monochromatic corporate dashboard with professional sidebar and header, 16px/32px spacing tokens, centralized CSS variables, no random hex colors, reusable React components, separate CSS files and responsive desktop/tablet/mobile layouts.

PAGES: Dashboard, Members listing, Add member form, Edit member form, Member profile and transaction history, Points management interface.

FUNCTIONAL REQUIREMENTS: Connect all pages to actual backend APIs. Implement working forms, buttons, search, filters and real database statistics. Add loading indicators, friendly empty states, success/error notifications, red validation errors, form preservation after failed requests, duplicate submission prevention, network status and retry functionality. Sanitize input before storing in React state. Use accessible labels, semantic HTML, keyboard navigation and appropriate ARIA attributes. Log the required analytics message after successful primary actions only.

Do not use fake statistics or hardcoded member records. Do not leave decorative buttons without functionality. Run frontend tests and fix failures without removing tests. Append this exact prompt to root PROMPTS.md.
```

---

## 8. Verification & Completion Prompt

```text
continue
```

---

## 9. Full-Stack Integration Review Prompt

```text
Perform a complete full-stack integration review of the Frequent Flyer Portal. Verify React frontend, Express backend and MongoDB work correctly together.

Test: create member and verify persistence, view, update, search, filter, deactivate, credit/debit points, transaction history, resulting balances, duplicate operation prevention and invalid operations without database modification.

CONNECTIVITY TESTING: Simulate slow API responses, request timeouts, offline browser state, failed API requests, unavailable server, reconnection and repeated clicks during pending requests.

Ensure loading indicators, friendly errors, working retry, preserved form values, duplicate transaction prevention and no application crashes. Never show false success messages. Verify XSS sanitization, server validation and safe API responses. Fix integration problems without changing approved business rules or removing tests. Append this exact prompt to root PROMPTS.md.
```

---

## 10. Senior QA & Accessibility Audit Prompt

```text
Act as a Senior QA Engineer and Accessibility Auditor.

Perform a complete quality audit of the Frequent Flyer Portal.

TESTING
- Run all frontend and backend automated tests.
- Run ESLint.
- Check for unused imports, warnings and runtime errors.
- Test every CRUD workflow.
- Test all edge cases from the TRD.
- Verify API and database error handling.
- Verify responsive layouts.
ACCESSIBILITY
- Target 100% Lighthouse accessibility.
- Check semantic HTML.
- Check ARIA labels.
- Check keyboard navigation.
- Check focus indicators.
- Check color contrast.
- Check form labels and error announcements.
- Check accessible dialogs and buttons.
LIGHTHOUSE
Run Lighthouse audits and target scores above 90 across Performance, Accessibility, Best Practices and SEO, with accessibility at 100.

DESIGN REVIEW
Verify the monochromatic corporate theme, consistent spacing, typography and responsive behaviour.

Fix all genuine issues found.

Do not hide, suppress or weaken warnings and tests to produce artificially high scores.

Provide a final audit report showing actual scores, test results, lint results and unresolved issues.

Append this exact prompt to root PROMPTS.md.
```



