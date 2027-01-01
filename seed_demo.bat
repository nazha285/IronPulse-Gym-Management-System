@echo off
title IronPulse demo data
echo.
echo  Loading demo data into the IronPulse database...
echo  (Docker Desktop must be running and run.bat or setup.bat must have started the database.)
echo.
cd /d %~dp0gym-backend
if not exist ".venv\Scripts\activate.bat" (
  echo  Python environment not found. Run setup.bat first.
  pause
  exit /b 1
)
docker compose -f "%~dp0docker-compose.yml" up -d >nul 2>&1
call .venv\Scripts\activate
python seed_demo.py --reset
echo.
pause
