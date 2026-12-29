@echo off
cd /d "%~dp0backend"
if not exist .venv ( py -m venv .venv )
call .venv\Scripts\activate
pip install -r requirements.txt
if not exist .env (
  copy .env.example .env >nul
  echo.
  echo Add your free GROQ_API_KEY in the file that opens, save it, then close Notepad.
  notepad .env
)
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
