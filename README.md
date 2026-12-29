# SpeakMate AI – English Speaking & Interview Coach

Practise spoken English and mock interviews with a male or female AI interviewer, then get a report that shows exactly which sentences to fix.

An independent educational project. It does not use any branding or code from other interview platforms.

## What it does
- Voice conversation: the interviewer speaks, you answer by microphone, and the next question follows from your answer.
- 8 practice categories, 3 difficulty levels, 5–20 minute sessions.
- After each interview: corrections (original → corrected → rule → stronger words → alternative), scores, measured speaking stats, strengths, weaknesses and practice tasks.
- Progress dashboard, interview history, an English Improvement Centre built from your own mistakes, profile and settings.

## Honest limits
- **Grammar, vocabulary, fluency and relevance scores are AI estimates** from the transcript, and the report says so.
- **Speaking pace, filler words and repeated words are measured** from your real timings and transcript.
- **There is no pronunciation score.** Browser speech recognition gives no reliable audio-level analysis.
- Pauses aren't measured separately; pace includes thinking time.
- Interviewer voices: Arjun uses a male neural voice and Meera a female one, produced by the free `edge-tts` package. It depends on Microsoft's online voice service, which is unofficial and could change, so the app falls back to browser voices if it fails (set `TTS_ENGINE=off` to skip it). Speech recognition always comes from your browser. Use **Chrome or Edge**. Voice quality depends on the voices installed on the device. Typing answers works everywhere.
- The avatar's mouth moves while the interviewer speaks. It is not true lip-sync.

## Chrome on Windows
- Open the app at `http://localhost:5173` (or HTTPS). Click **Allow** when Chrome asks for the microphone.
- If it stays blocked: lock icon next to the address bar → Microphone → Allow. Then check Windows Settings → Privacy & security → Microphone → "Let desktop apps access your microphone" is On.
- Chrome's speech recognition sends audio to Google's servers, so it needs an internet connection.
- Fallback device voices: David/Mark (male) and Zira (female) come with Windows. For Indian-English voices, add them under Windows Settings → Time & language → Speech → Add voices.

## Stack
React + Vite + Tailwind + Framer Motion + Lucide + Recharts · FastAPI + SQLAlchemy + JWT · SQLite (dev) / PostgreSQL (prod).

## Cost
| Part | Cost |
|---|---|
| Speech-to-text | Free (browser) |
| Text-to-speech | Free: server neural voices (`edge-tts`), with browser voices as fallback |
| LLM | Free tier: Groq (default) or Google Gemini |
| Hosting | Your choice. Free tiers exist but may sleep when idle |

Nothing in the code requires a paid service. Free tiers have rate limits; if you hit them, the app shows a clear "interviewer unavailable" message.

## Run locally
```bash
# 1. Backend
cd backend
python -m venv .venv && source .venv/bin/activate     # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env        # add a free GROQ_API_KEY (console.groq.com) or GEMINI_API_KEY (aistudio.google.com)
uvicorn app.main:app --reload

# 2. Frontend (new terminal)
cd frontend
npm install
npm run dev                 # http://localhost:5173
```
Check `http://127.0.0.1:8000/api/health`: `llm_key_configured` should be `true`.

## Tests
```bash
cd backend && pytest            # 31 tests: auth, interview, analysis, progress, security
cd frontend && npm run lint && npm run build
```

## Security
- API keys live only in backend environment variables; the browser never sees them.
- Passwords are hashed with bcrypt. Tokens expire after 12 hours.
- Failed logins lock an account/IP pair for 5 minutes after 5 tries; sign-ups and interview calls are rate limited.
- Inputs are length-validated; request bodies over 200 KB are rejected; users can only read or delete their own data.
- No audio is uploaded or stored: speech is transcribed in your browser and only text is sent.
- Security headers are set on every API response, and API docs are disabled in production.
- With `ENV=production` the server **refuses to start** if `SECRET_KEY` is weak or CORS still points to localhost.
- Rate limits are in memory, so they reset on restart and aren't shared across multiple server processes.
- The login token is kept in `localStorage`, which is simple but readable by any script on the page. Move to httpOnly cookies if you add third-party scripts.

## Deploying
1. **Database:** create a PostgreSQL database and set `DATABASE_URL` (a `postgres://…` URL is accepted).
2. **Backend:** set `ENV=production`, a random `SECRET_KEY` (`python -c "import secrets;print(secrets.token_urlsafe(48))"`), `CORS_ORIGINS=https://your-frontend`, and your LLM key. Run `uvicorn app.main:app --host 0.0.0.0 --port $PORT`.
3. **Frontend:** `npm run build`, host `dist/` on any static host, and route `/api` to the backend (or serve both from one domain). It must be served over **HTTPS**, since browsers only allow the microphone on secure origins. If you set a `Permissions-Policy` header, allow `microphone=(self)`.
4. Tables are created automatically on first start. Add Alembic migrations before changing the schema on a live database.

## Project layout
```
backend/app   config · auth · interview (live turns) · analysis (reports) · metrics · progress · llm · prompts · ratelimit
frontend/src  pages (Landing, Auth, Dashboard, InterviewSetup, LiveInterview, Results, History, Improve, Account)
              lib (speech hooks, API client, setup state)  components (Avatar, ReportView, UI kit)
```
