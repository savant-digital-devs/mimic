@echo off
rem Substituto do Claude nos testes (claude-substituto.mjs); o artefato de teste poe esta pasta a frente do PATH dos terminais.
node "%~dp0..\claude-substituto.mjs" %*
exit /b %ERRORLEVEL%
