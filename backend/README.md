# Interview Copilot Backend

Interview Copilot helps candidates practice technical interviews based on their résumé. This FastAPI service extracts a profile from a PDF, builds an interview around the candidate’s skills, and evaluates practice answers with an Ollama model. PostgreSQL stores profiles, session questions, drafts, progress, and evaluation feedback so candidates can resume or review an interview.

The [Angular frontend](../frontend/README.md) provides the upload flow, interview workspace, and history. Its local demo also runs without this API.

## Run locally

You’ll need Python 3.11, a running PostgreSQL instance with a database for this project, and a running Ollama instance with a model installed.

From the backend directory, create a virtual environment and install the dependencies.

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
```

On macOS or Linux, activate the environment with `source .venv/bin/activate` instead.

Create a `.env` file in the backend directory using these example values. Replace the database credentials and set `OLLAMA_MODEL` to an installed model. Run `ollama list` to check the model name.

```dotenv
DATABASE_URL=postgresql+psycopg2://interview_user:local_password@127.0.0.1:5432/interview_copilot
OLLAMA_URL=http://127.0.0.1:11434/api/generate
OLLAMA_MODEL=llama3.2
FRONTEND_ORIGINS=http://localhost:4200,http://127.0.0.1:4200
```

`FRONTEND_ORIGINS` is a comma-separated list of browser origins. It defaults to local Angular development origins when omitted.

```powershell
python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

Open [Swagger UI](http://127.0.0.1:8000/docs) or use `GET /` to check that the API is running. Startup creates missing tables and upgrades existing session and candidate tables in place.

## Questions and data

- After the API has initialized the database, run `python seed_questions.py` once to load the optional curated Angular questions. The seed script inserts rows on each run.
- Run `python seed_vectors.py` if you want to build the Chroma index for semantic search. The first use of the embedding model may download `all-MiniLM-L6-v2`.
- The interview generator can use curated questions when generated results fall short. It stores a snapshot of the selected questions so a resumed session keeps its original question order.
- Uploaded résumés live in `uploads/` and the local vector index lives in `chroma_db/`. These directories and the local environment file are ignored by Git.

## Main API routes

| Method and path | Purpose |
|---|---|
| `POST /analyze/resume` | Upload a PDF as multipart field `file` and extract a candidate profile |
| `GET /interview/start/{candidate_id}` | Generate questions and create an interview |
| `PUT /interview/answer` | Save an answer draft |
| `POST /interview/evaluate` | Evaluate an answer and save its feedback |
| `PUT /interview/progress` | Save the current question index |
| `GET /interview/sessions` | List interview history |
| `GET /interview/session/{session_id}` | Load saved questions, answers, and feedback |
| `POST /interview/session/{session_id}/complete` | Mark an interview completed |

## Checks and deployment

With Ollama running, `python test_ollama.py` checks model connectivity. The `test_*.py` files are development smoke scripts. Some require a seeded database, the embedding model, or a local sample PDF.

The API is designed for local practice. A shared deployment needs authentication and per-user session access controls. Set `FRONTEND_ORIGINS` to the deployed frontend origin and update the frontend’s API URLs when the backend is hosted.
