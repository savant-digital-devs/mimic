@echo off
rem Substituto do gh nos testes (gh-substituto.mjs), chamado pelo node dos testes; o artefato de teste poe esta pasta a frente do PATH dos terminais.
node "%~dp0gh-substituto.mjs" %*
exit /b %ERRORLEVEL%
