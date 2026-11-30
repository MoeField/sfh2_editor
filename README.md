# 战火英雄2 存档编辑器（SFH2 Save Editor）

一个 Windows 桌面小工具，用来直接修改 Flash 游戏《战火英雄2》(Strike Force Heroes 2) 的 `.sol` 存档：
金钱、等级、迷彩、每把枪、防弹衣、配件的各项数值，以及附加词条（按类型设置重复数量，0 表示不含）。

- 界面：tkinter 桌面图形界面
- 存档格式：AMF3 编码的 `.sol` 文件（通过 Py3AMF 解析，不改动编码）
- 直接读写存档，不产生中间文件

---

## 网页版（免安装）

`web/` 目录是纯前端版本，直接打开 `web/index.html` 即可使用，也可以托管到任意静态服务器：

- 支持 `.sol` 与 `.sfh2`，解析与修改全部在浏览器本地完成，不会上传存档。
- 若浏览器支持 File System Access API（Chrome / Edge），打开存档后「保存」会直接写回原文件；否则会下载修改后的存档，手动替换原文件即可。
- 仓库附带 GitHub Pages 工作流 [.github/workflows/pages.yml](.github/workflows/pages.yml)：在仓库 Settings → Pages 将 Source 设为 **GitHub Actions**，合并到 `main` 后会自动发布到 `https://moefield.github.io/sfh2_editor/`。

---

<!-- https://strikeforceheroes2.fandom.com/wiki  这里有相对完整的参考资料（需要魔法） -->
---

## 一、直接使用：可运行的 exe 在哪

**`dist\sfh2_editor.exe`** —— 双击即可运行，无需安装任何东西。

- 只支持 **64 位 Windows**（Windows 8.1 / 10 / 11）。不支持 32 位系统、macOS、Linux、Windows 7。
- 首次启动若弹"打开存档"，默认目录会自动定位到 Flash 存档目录：
  `%APPDATA%\Macromedia\Flash Player\#SharedObjects\<用户目录>\...`
- 运行后会在 **exe 同目录**生成 `sfh2_editor_config.json`（记录上次打开的存档路径，可删）。
- 使用建议：先备份存档再修改；改完保存后进入游戏确认效果。
- 若杀毒软件误报（PyInstaller 打包的程序常见），添加信任即可。

---

## 二、这个文件夹里有什么

| 路径 | 说明 |
|---|---|
| `dist\sfh2_editor.exe` | **打包好的成品**，直接双击用 |
| `使用说明.txt` | 小白向纯文本说明（记事本直接打开，不涉及开发/打包） |
| `sfh2_editor.py` | 编辑器完整源码（改代码就是改它） |
| `build.bat` | 一键自动打包脚本（双击即可重新打包） |
| `pyproject.toml` / `uv.lock` / `.python-version` | uv 项目配置与依赖锁文件 |
| `.venv\` | 本项目虚拟环境（Python + 依赖都装在里面） |
| `doc\一些说明.txt`、`doc\枪械说明.txt` | 游戏数据参考资料（词条/枪械 id 来源） |
| `web\` | 网页版编辑器（纯前端，免安装） |
| `sfh2_editor_config.json` | 运行时自动生成的配置文件（记录上次存档路径） |
| `.gitignore`、`README.md` | 项目辅助与说明文件 |

---

## 三、改代码后怎么跑起来（开发环境）

### 方式 A：uv（本项目推荐，环境已就绪）

1. 安装 [uv](https://docs.astral.sh/uv/)（本项目依赖已锁在 `uv.lock`）
2. 在项目目录同步依赖并运行：

```powershell
cd c:\Users\m93\Desktop\myeditor
uv sync                 # 按 uv.lock 安装依赖到 .venv
.\.venv\Scripts\python.exe sfh2_editor.py
```

（已有 `.venv` 时 `uv sync` 很快；若换了新机器，首次需要联网下载依赖。）

### 方式 B：pip（不用 uv）

```powershell
cd c:\Users\m93\Desktop\myeditor
python -m venv .venv
.\.venv\Scripts\activate          # 激活虚拟环境
pip install py3amf                # 核心依赖（纯 Python，无编译）
python sfh2_editor.py
```

---

## 四、怎么打包成 exe

### 方式 A：一键打包（推荐）

双击 `build.bat`，等待完成，产物在 `dist\sfh2_editor.exe`。

### 方式 B：手动命令

先确保装了 PyInstaller（本项目已声明为开发依赖，通常无需再装）：

```powershell
uv add --dev pyinstaller          # uv 方式（写入开发依赖，不会被 uv sync 清理）
# 或 pip install pyinstaller
```

然后打包：

```powershell
.\.venv\Scripts\pyinstaller.exe --onefile --windowed --name sfh2_editor --clean --noconfirm sfh2_editor.py
```

- `--onefile`：打成一个单文件 exe
- `--windowed`：GUI 程序，不弹黑色控制台窗口
- 打包后想再用旧配置：用 `--noconfirm` 即可覆盖

> 提示：exe 是 **64 位**，因为本机 Python 是 64 位。若目标机器是 32 位 Windows，需用 32 位 Python 重新打包。

---

## 五、常见问题

- **Q：打开存档时看不到 `.sol` 文件？**
  默认目录是 Flash SharedObjects，存档文件是 `.sol`；如游戏装在别的 Flash 插件里，可手动浏览定位到 `#SharedObjects` 下的实际目录。

- **Q：改了数值保存后游戏里没变？**
  先确认存档路径没选错、游戏已关闭（游戏运行时可能覆盖存档）；建议改前备份。

- **Q：杀毒软件报警？**
  PyInstaller 打包程序常被误报，添加白名单即可，或改用源码方式运行。

- **Q：exe 双击没反应 / 闪退？**
  可能是系统过旧（需 Win 8.1+）或被杀软拦截；可改用源码方式运行排查，或在命令行执行 `dist\sfh2_editor.exe` 看报错。
