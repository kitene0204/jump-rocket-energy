@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo ==================================================
echo   다 같이 점프! 로켓 발사 에너지 모으기 실행 중...
echo ==================================================
where node >nul 2>nul
if %errorlevel% neq 0 (
  echo [오류] Node.js가 설치되어 있지 않습니다.
  echo index.html 파일을 직접 열거나 Node.js를 설치해 주세요.
  pause
  exit /b 1
)
start "" "http://localhost:3456"
node server.mjs
pause
