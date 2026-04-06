@echo off
echo.
echo  =============================================
echo    Brevet - Lancement du serveur local
echo  =============================================
echo.
echo  Ouverture automatique dans le navigateur...
echo  Pour arreter : appuie sur Ctrl+C
echo.
npx http-server . -p 8080 -o -c-1
pause
