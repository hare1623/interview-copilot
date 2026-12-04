# Interview Copilot Frontend

Interview Copilot is an Angular app for practicing technical interviews. Upload a PDF résumé to generate a skills-based interview, draft answers, and evaluate them for scores, strengths, and improvements. History lets you continue an active interview or review saved answers and feedback after completion.

## Run locally

Use Node.js 22.12 or later in the Node 22 series, or Node.js 24 and later. From the frontend directory, run:

```bash
npm ci
npm start
```

Open [Interview Copilot](http://localhost:4200). The development server reloads as you edit source files.

Choose **View Demo** for a read-only sample interview with two questions, sample answers, and feedback. Uploads, scoring, and history use the [FastAPI backend](../backend/README.md) at `http://127.0.0.1:8000`.

## Interview workflow

1. Upload a PDF résumé and choose **Analyze Resume**. The backend extracts skills and generates a session.
2. Draft answers in the interview workspace. Drafts are autosaved, and **Evaluate** requests feedback on the submitted answer.
3. Move between questions or leave and resume from **History**. **Finish** saves the final draft before marking the interview completed.
4. Open **Review** from History to see saved questions, answers, and feedback.

## Tests and coverage

The Angular suite uses Vitest and Angular TestBed. It covers upload cancellation, route navigation, the leave confirmation, history loading, draft recovery, and session persistence.

```bash
npm test -- --watch=false
npm test -- --watch=false --coverage "--coverage-include=src/app/**/*.ts" --coverage-reporters=text --coverage-reporters=html --coverage-reporters=json-summary
```

Open `coverage/frontend/index.html` after running coverage. Machine-readable totals are in `coverage/frontend/coverage-summary.json`. Both commands run with simulated HTTP responses and do not require a running backend.

## Build

```bash
npm run build
```

Angular writes the build to `dist/frontend/`. For a hosted frontend, configure the static server to serve the app entry point for routes such as `/history` and `/interview/demo`. Update the API base URLs in the upload and evaluation services when deploying the backend, and add the frontend origin to the backend’s `FRONTEND_ORIGINS`.
