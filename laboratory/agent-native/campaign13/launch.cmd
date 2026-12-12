@echo off
setlocal
cd /d "%~dp0"
set "lab=laboratory\agent-native\campaign13"
if not exist "%lab%\research.py" set "lab=."
if not defined REDOWN_LAB set "REDOWN_LAB=%CD%\private"
set PYTHONDONTWRITEBYTECODE=1
set "PYTHONUTF8=1"
py -3 -B "%lab%\check-kit.py" || exit /b 2
if not exist .venv\.redown-0.1.11 (
  py -3 -m venv .venv || exit /b 2
  .venv\Scripts\python.exe -m pip --disable-pip-version-check install --no-cache-dir --timeout 15 --retries 2 -r "%lab%\requirements.txt" || exit /b 2
  .venv\Scripts\python.exe -m pip check || exit /b 2
  type nul >.venv\.redown-0.1.11
)
if "%~1"=="" (
  .venv\Scripts\python.exe -B "%lab%\research.py" gui
) else (
  .venv\Scripts\python.exe -B "%lab%\research.py" %*
)
exit /b %ERRORLEVEL%
