@echo off
setlocal
cd /d "%~dp0.."
if not exist "target\spring_bobba-0.0.1-SNAPSHOT.jar" (echo ERROR: primero ejecuta scripts\compilar-windows.cmd & exit /b 1)
echo Tienda: http://127.0.0.1:8080/   Panel: http://127.0.0.1:8080/admin
java -jar target\spring_bobba-0.0.1-SNAPSHOT.jar --spring.profiles.active=demo
