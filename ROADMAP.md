# Roadmap

Future features and improvements for OpenQuizzer. Completed work is in `CHANGELOG.md`.

## Future (v3.0: File Import/Export & Advanced Features)

- [ ] **Download/upload progress** — Download progress as a `.json` file. Upload to import on another device or after clearing browser data. Merge with existing localStorage data.
- [ ] **Partial credit scoring** — Ordering: credit for items in correct relative position. Multi-select: credit for each correct toggle minus incorrect
- [ ] **Review mode** — Review missed questions at end of session. Bookmark problems for later review
- [ ] **Fill-in-the-blank** — Show a sentence with a blank, user types the missing word/phrase. Exact match or accept multiple valid answers
- [ ] **Matching / Connect pairs** — Two columns, user draws connections between items. Mobile UX: tap one from each column to pair them
- [ ] **Adaptive difficulty** — Use Elo proficiency scores (v2.9) to drive problem selection: target weak areas, avoid over-drilling mastered topics
- [ ] **Offline support** — Service worker for full offline functionality
- [ ] **Streak tracking** — Daily practice streaks with visual indicator

## Requested by Instances

- [ ] **Interview case mode (linked prompts)** — Support a single evolving case with 4-8 linked prompts where new constraints appear mid-session (e.g., "traffic spike", "compliance requirement"). Preserve context across prompts and score both correctness and adaptation quality.
- [ ] **Confidence capture + calibration metrics** — Optional confidence input per answer (e.g., low/medium/high) and report confidence vs correctness to expose overconfidence and guide review priority.
- [ ] **Blueprint coverage planner** — Allow instances to define target coverage weights (tags/units/chapters) and report under-practiced areas directly in the dashboard.

## Exploring

- [ ] **Image-based questions** — Display an image as part of the question (diagrams, charts, maps). Answer types: MC, numeric, or hotspot
- [ ] **Visual element picker** — Click regions on an image (e.g., "identify the load balancer")
- [ ] **Trade-off sliders** — Multi-axis input for balancing constraints
- [ ] **Sequence/path builder** — Non-linear ordering for flow diagrams
- [ ] **LLM grading mode** — Optional API integration for free-text answers
- [ ] **Multiplayer** — Real-time head-to-head quizzing

## Won't Do (Out of Scope)

- Build systems or transpilation — stays zero-dependency
- Native mobile apps — PWA is sufficient

---

_Completed items go in CHANGELOG.md. Update when flagging features for future work._

## UPSC EDGE application roadmap

- [x] Phase 1 — Personal light-theme dashboard and navigation foundation.
- [x] Phase 2 frontend — PDF intake form, document pairing, metadata capture and basic PDF validation.
- [x] Phase 2 backend foundation — Supabase migration, private bucket definition, metadata table and owner-scoped RLS policies.
- [x] Phase 2 integration code — Add Supabase email/password auth, private paired-PDF uploads, metadata persistence, signed downloads, document listing and deletion. Live browser testing and deployment remain pending.
- [x] Phase 3 backend foundation — Secure Supabase Edge Function validates the signed-in owner, reads paired private PDFs, calls the configured AI model and persists structured extraction JSON.\n- [x] Phase 3 basic review workspace — Extract action and editable JSON review surface; corrections save without marking questions approved.\n- [ ] Phase 3 live deployment — Apply migration 002, configure OPENAI_API_KEY as a Supabase secret, deploy the Edge Function and test real PDFs.\n- [ ] Phase 3 hardening — Add per-question visual editor, OCR fallback, confidence/traceability fields and deletion of temporary provider file objects.
- [ ] Phase 4 — Full manual question review, correction and explicit approval; uncertain or unmatched answers must be flagged, never silently guessed.
- [ ] Phase 5 — Test generation and configurable exam settings; record each submitted response and preserve the attempt.
- [ ] Phase 6 — Post-test result and detailed analysis:
  - [ ] Result summary: correct, incorrect, unattempted, score, attempted count and accuracy.
  - [ ] Subject-wise breakdown: total questions, attempted, correct, incorrect, marks and percentage.
  - [ ] Every-question review in four content sections: (1) question + subject, (2) correct answer + difficulty + question nature, (3) user's answer + marks/status, and (4) explanation from the uploaded solution PDF.
  - [ ] Clear visual status for correct, incorrect and unattempted questions; allow filtering by status and subject.
  - [ ] Scoring rules configurable by exam/test. For UPSC-style GS mocks, support +2 for correct, -2/3 for incorrect and 0 for unattempted when selected by the user.
  - [ ] Save reports to attempt history so the user can revisit performance across devices.

The solution PDF is the primary source for the answer key and explanations. If it is missing, ambiguous or inconsistent with an extracted question, mark that item for manual verification. AI-generated interpretation must be distinguishable from text actually present in the PDF.

The cloud backend is a deliberate dependency: never place service-role credentials or private AI API keys in the static GitHub Pages frontend.
