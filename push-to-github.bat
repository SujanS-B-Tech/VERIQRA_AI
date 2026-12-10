@echo off
setlocal EnableExtensions
cd /d "%~dp0"
echo ========================================================
echo   Veriqra AI - Push to GitHub
echo   Repo: https://github.com/SujanS-B-Tech/VERIQRA_AI
echo ========================================================
echo.

if not exist ".git" (
    echo [ERROR] .git folder not found here: %cd%
    echo Make sure this file is in D:\PROJECTS\Projects\Veriqra AI\VERIQRA_AI\
    pause
    exit /b 1
)

echo [1/4] Current status:
git status --short
echo.

echo [2/4] Adding files...
git add .
echo.

echo [3/4] Committing...
if "%~1"=="" (
    set "MSG=Veriqra AI update %date% %time%"
) else (
    set "MSG=%~1"
)
echo Commit message: %MSG%
git commit -m "%MSG%"
echo.

echo [4/4] Pushing to GitHub (branch: master)...
git push origin master
if errorlevel 1 (
  echo.
  echo [ERROR] Push failed. See message above.
  echo Common fixes:
  echo  - If it asks for password: use a GitHub Personal Access Token, not your password
  echo  - If GitHub blocks: create token at https://github.com/settings/tokens
  echo    then use the token as the password when prompted.
  pause
  exit /b 1
)

echo.
echo ========================================================
echo   SUCCESS - Code pushed to GitHub!
echo   View: https://github.com/SujanS-B-Tech/VERIQRA_AI
echo ========================================================
pause
