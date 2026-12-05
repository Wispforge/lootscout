@echo off
rem Serves the repo root on port 8123 and opens the mockup gallery. Close this window to stop the server.
cd /d "%~dp0.."
start "" http://localhost:8123/mockups/
python -m http.server 8123
