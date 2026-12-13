@echo off
setlocal
cd /d "%~dp0"
set "lab=laboratory\agent-native\campaign13"
if not exist "%lab%\research.py" set "lab=."
if not defined REDOWN_LAB set "REDOWN_LAB=%CD%\private"
set "PYTHONDONTWRITEBYTECODE=1"
set "PYTHONUTF8=1"
if not defined REDOWN_PYTHON if defined VIRTUAL_ENV set "REDOWN_PYTHON=%VIRTUAL_ENV%\Scripts\python.exe"
if not defined REDOWN_PYTHON set "REDOWN_PYTHON=%CD%\.venv\Scripts\python.exe"
if not exist "%REDOWN_PYTHON%" (
  where py >nul 2>nul
  if errorlevel 1 (
    python -m venv .venv || exit /b 2
  ) else (
    py -3 -m venv .venv || exit /b 2
  )
)
"%REDOWN_PYTHON%" -B "%lab%\check-kit.py" || exit /b 2
if "%~1"=="" (
  "%REDOWN_PYTHON%" -B "%lab%\research.py" gui
) else (
  "%REDOWN_PYTHON%" -B "%lab%\research.py" %*
)
exit /b %ERRORLEVEL%
