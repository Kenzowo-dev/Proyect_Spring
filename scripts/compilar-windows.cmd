@echo off
setlocal
cd /d "%~dp0.."
if not exist "pom.xml" (echo ERROR: No se encontro pom.xml & exit /b 1)
echo Compilando Angular y Spring Boot, incluyendo pruebas...
node scripts\package-demo.mjs
if errorlevel 1 (echo ERROR: la compilacion fallo. No inicies el JAR. & exit /b 1)
echo Compilacion completada. Ejecuta scripts\iniciar-demo.cmd
