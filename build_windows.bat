@echo off
REM VidaSave - build VidaSave.exe on Windows. Double-click this file.
REM Needs Python 3.10+ from python.org (tick "Add python.exe to PATH" when installing).
cd /d "%~dp0"
python --version >nul 2>&1 || (echo Python was not found. Install it from https://www.python.org/downloads/ and tick "Add to PATH". & pause & exit /b 1)
echo Installing build requirements...
python -m pip install --upgrade pip
python -m pip install -r requirements-desktop.txt || (echo Install failed. & pause & exit /b 1)
echo Building VidaSave...
python build_desktop.py || (echo Build failed. & pause & exit /b 1)
echo.
echo Done! Your app is in:  %~dp0dist\VidaSave\VidaSave.exe
explorer "%~dp0dist\VidaSave"
pause
