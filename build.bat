@echo off
cd /d "%~dp0"
echo ============================================
echo   SFH2 存档编辑器 - 自动打包
echo ============================================
echo.

if not exist ".venv\Scripts\python.exe" (
    echo [错误] 未找到 .venv\Scripts\pyinstaller.exe
    echo        请先安装打包工具：uv pip install pyinstaller
    pause
    exit /b 1
)

echo [1/2] 正在打包，请稍候...
".venv\Scripts\python.exe" -m PyInstaller --onefile --windowed --name sfh2_editor --clean --noconfirm sfh2_editor.py
if errorlevel 1 (
    echo.
    echo [失败] 打包出错，请检查上方日志
    pause
    exit /b 1
)

echo.
echo [2/2] 打包成功！
echo 产物位置：dist\sfh2_editor.exe
pause
