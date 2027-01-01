@echo off
echo Starting IronPulse Gym Management...
docker compose up -d --wait
if errorlevel 1 (
  echo Could not start the IronPulse database. Check Docker Desktop.
  pause
  exit /b 1
)
start "IronPulse back end" cmd /k "cd /d %~dp0gym-backend && call .venv\Scripts\activate && uvicorn main:app --reload"
start "IronPulse front end" cmd /k "cd /d %~dp0gym-frontend && npm run dev"
timeout /t 8 >nul
start http://localhost:5173
