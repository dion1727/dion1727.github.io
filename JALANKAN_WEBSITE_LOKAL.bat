@echo off
setlocal
cd /d "%~dp0"
py -3 -V >nul 2>&1
if not errorlevel 1 (
  set "PYTHON_CMD=py -3"
  goto ready
)
python -c "import sys; sys.exit(sys.version_info.major != 3)" >nul 2>&1
if not errorlevel 1 (
  set "PYTHON_CMD=python"
  goto ready
)
echo Python 3 belum terdeteksi. Pasang Python 3 dan coba lagi.
pause
exit /b 1

:ready
echo Skybound - http://127.0.0.1:8000/
echo Tekan Ctrl+C untuk menghentikan server.
start "" /b cmd /c "timeout /t 2 /nobreak >nul & start http://127.0.0.1:8000/"
%PYTHON_CMD% -m http.server 8000 --bind 127.0.0.1
if errorlevel 1 pause
endlocal
