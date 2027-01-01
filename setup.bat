@echo off
echo === IronPulse Gym Management: first-time setup ===
echo.
echo [1/3] Starting the database (Docker Desktop must be open)...
docker compose up -d --wait
if errorlevel 1 (
  echo.
  echo Docker failed. Open Docker Desktop, wait until it says it is running, then run this file again.
  pause
  exit /b 1
)
echo.
echo [2/3] Back end: creating the Python environment and installing packages...
cd /d "%~dp0gym-backend"
python -m venv .venv
call .venv\Scripts\activate
pip install -r requirements.txt
if not exist .env copy .env.example .env
echo.
echo [3/3] Front end: installing packages...
cd /d "%~dp0gym-frontend"
call npm install
echo.
echo Setup finished. Now double-click run.bat to start the app.
pause
