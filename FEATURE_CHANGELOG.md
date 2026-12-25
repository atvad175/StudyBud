# StudyBud feature changelog

## Friction removed (Stage 1)

- **Skip setup:** The 4-step onboarding now has a “Skip for now” button. It saves
  safe defaults (name from the account, school student) and opens the app at once.
  Every answer can still be changed later in Settings.
- **Simpler sidebar:** The sidebar now shows five plain buttons first: Home,
  Make a study pack, Flashcards, Focus timer and Streaks. All other pages sit
  under “More tools” and open as groups, collapsed until needed. Labels use plain
  words (for example “Brain dump”, “Practice tests”, “Explain it back”).
- **Forgiving streaks:** Streak counting now allows one rest day. A single missed
  day does not break the streak. Two missed days in a row do. Today is still open
  until the day ends. The Streak Board says this in plain words.
- **No blank canvas on first visit:** The dashboard has a “Plan my session” card
  that makes 2 or 3 small 25-minute blocks from just a subject and an optional
  test date. Missed blocks move forward instead of looking like failures.
- **No dead ends on AI:** If StudyBud AI is busy or not reachable, the study pack
  and clues fall back to safe local versions made from the student's own notes.
- **Quick search on phones:** The mobile top bar has a search button for the
  quick bar, and the sidebar has an “Ask or jump to…” button.

## Shipped features

### 1. Study pack maker (`/study/pack`)
- One box for messy notes or a topic name. One click.
- Output: 5 key takeaways, quick terms, 5 flashcards, and a 5-question quiz
  (multiple choice and short answer).
- “Save cards to my flashcards” creates a real deck in `flashcard_decks` and
  saves the cards in `flashcards` so they show up in Flashcards and What's Next.
- Server endpoint: `POST /api/study-pack` (`api/study-pack.js`), with validation
  in `api/studyPackLogic.js`. Sign-in, env-var checks, body limit, timeout and
  per-user rate limit live in `api/geminiShared.js`.

### 2. “Give me a clue” Socratic hints
- In the Study Pack quiz and in Flashcards study mode.
- Up to 3 clues per question. Clue 1 points to the main idea, clue 2 narrows it,
  clue 3 gives a fill-in-the-blank scaffold. The full answer is never revealed.
- Server endpoint: `POST /api/socratic-hint` (`api/socratic-hint.js`), with prompt
  and leak checks in `api/hintLogic.js`. A hint that leaks the answer is retried
  once and never returned.
- Local fallback clues in `src/modules/Study/hintFallback.js` never spoil the answer.

### 3. Plan my session (auto-scheduler)
- Logic in `src/modules/Focus/studyPlan.js` (pure functions, tested).
- 2 or 3 blocks of 25 minutes. With a test date, the last block lands the day
  before the test. Missed blocks move forward (at most 2 per day), with no guilt.
- Shown on the dashboard (`src/modules/Dashboard/components/StudyPlanner.jsx`).
  “Start” begins a real focus session with that subject and length.

### 4. Universal quick bar (`Cmd/Ctrl+K` or `/`)
- `src/components/command/QuickBar.jsx`, mounted in `MainLayout`.
- Plain-English router in `src/modules/command/intentRouter.js`, no AI needed:
  - “Quiz me on Photosynthesis” → opens the study pack maker and starts it.
  - “Start 25m Maths focus” → starts a real 25-minute focus session.
  - “Turn my notes into flashcards” → opens the study pack maker.
  - “Plan my session for Maths on Friday” → saves a plan and shows it on Home.
  - “Open brain dump” / “flashcards” → goes to that page.
  - Anything else → opens Bud, the AI helper, with the question ready to send.
- `FocusContext.startSession` now takes optional `{ minutes, category, mode }` so
  one-click actions start the right session without extra steps.

## Focus continuity and full-screen timer

- **Music keeps playing:** One Spotify player now sits at the app level instead of
  inside the Beats page. Changing pages, minimising the floating panel, or
  switching browser tabs does not stop playback. The Beats page has simple
  playlist cards plus a Now Playing bar with play, pause and stop.
- **Timer keeps running:** Timer and stopwatch sessions run on deadline time in
  `FocusContext`, so they keep counting across features and browser tabs. When
  the tab becomes visible again, the clock syncs at once. A small floating panel
  shows the live time on any page, with pause, Focus view, and separate music
  controls.
- **Full-screen focus view (`/focus/active`):** Shows the live time over a
  moody backdrop (city skyline, running track, misty mountains, or two calm
  gradients), with a short motivational line that matches the scene. It has a
  native full-screen button, a background switcher, and a “Keep running” button
  that returns to the app without stopping the timer.
- **Simpler Time module:** Removed unused energy-matching and chronotype code
  from `TimeContext`. The task list is now the only Time workflow.

## Stack note

This repository is Vite + React + JavaScript with React Context and Vercel
serverless functions in `/api`. It does not use Next.js, TypeScript or Zustand.
The features above use the existing stack, so verification runs `npm run lint`,
`npm test` and `npm run build` instead of `tsc`/`next build`.

## Checks

- `npm run lint`
- `npm test` (existing tests plus `tests/studyBrain.test.js`)
- `npm run build`
