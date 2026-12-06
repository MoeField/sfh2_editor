# 战火英雄 2 存档编辑器

用于修改 Flash 游戏《战火英雄 2》（Strike Force Heroes 2，SFH2）的 `.sol` 与 `.sfh2` 存档。包含纯前端网页版和 Windows 桌面版。

**网页版地址：<https://moefield.github.io/sfh2_editor/>**

## 功能

- 修改五个兵种的等级、经验、金钱、迷彩与装备槽位。
- 编辑枪械、防弹衣、配件的等级、品质、倍率和附加词条。
- 保留无法识别的词条与字段，例如拼写错误的 `acidChanc` 不会被编辑器擅自删除。
- 保存前重新编码并回读校验，结构不一致时阻止保存。
- 网页版不上传存档，所有解析和修改均在浏览器本地完成。

## 快速开始

### 网页版（推荐）

1. 备份存档，并关闭游戏或至少退出到存档选择界面。
2. 打开[网页版](https://moefield.github.io/sfh2_editor/)，选择或拖入 `.sol` / `.sfh2` 文件。
3. 修改后点击保存：
   - 支持 File System Access API 的 Chrome / Edge 可直接写回原文件。
   - 其他浏览器会下载修改后的文件，需要手动替换原存档。
4. 重新进入游戏，确认效果。

也可直接用浏览器打开 `web/index.html`，或将 `web/` 托管到任意静态服务器。

### Windows 桌面版

如果你拿到的是打包版本，运行 `dist/sfh2_editor.exe`。从源码运行：

```powershell
uv sync
.\.venv\Scripts\python.exe sfh2_editor.py
```

不使用 uv 时，也可以创建虚拟环境后安装 `py3amf`，再运行 `sfh2_editor.py`。

## 文档

| 文档 | 内容 |
| --- | --- |
| [使用说明.txt](使用说明.txt) | 新手操作、存档位置、备份与故障恢复 |
| [数据对照表.txt](数据对照表.txt) | 枪械类型、配件后缀、词条、倍率和上限的速查表 |
| [doc/枪械说明.md](doc/枪械说明.md) | 根据三个 SWF 反编译结果整理的完整 ID、版本差异和计算公式 |
| [doc/一些测试结果.txt](doc/一些测试结果.txt) | 兵种与商店武器类型的测试记录 |

数据文档以游戏内部 ID 为准，不把英文显示名、社区译名和存档 ID 混为一谈。

## 游戏版本说明

本次核对了以下三个 v1.8 SWF：

1. 英文原版；
2. 西部苦力怕汉化版；
3. 汉化重制版。

英文原版与西部苦力怕版的物品注册表一致。汉化重制版新增了枪械、配件、护甲，并给配件引入 `modValue4`，不能完全共用前两个版本的数据规则。详细差异见[枪械说明](doc/枪械说明.md)。

资料来源以 **JPEXS Free Flash Decompiler 26.6.0** 反编译结果为主，旧 Wiki 仅作辅助参考。`acidChance`、`acidChanc` 等容易混淆的字段均已按源码核实。

## 项目结构

| 路径 | 说明 |
| --- | --- |
| `web/` | 纯前端网页版，无构建步骤、无第三方运行时依赖 |
| `web/amf.js` | AMF0 / AMF3、`.sol` 与 `.sfh2` 编解码 |
| `web/app.js` | 编辑器界面与存档修改逻辑 |
| `sfh2_editor.py` | tkinter 桌面版源码 |
| `build.bat` / `sfh2_editor.spec` | Windows 打包脚本与 PyInstaller 配置 |
| `pyproject.toml` / `uv.lock` | Python 项目配置和锁定的依赖 |
| `.github/workflows/pages.yml` | GitHub Pages 自动部署工作流 |

## 开发与验证

网页版不需要构建，修改后可用任意静态服务器预览，例如：

```bash
python3 -m http.server --directory web 8000
```

改完网页版后跑一次构建标记脚本，页面标题旁的小数字会更新为当前时间（日+时+分，如 `062309` 表示 6 日 23 点 09 分），
同时给 `amf.js` / `app.js` 换上新的 `?v=` 参数，避免浏览器把旧 JS 和新页面混在一起：

```bash
python3 tools/stamp.py --now                       # 当前时间（本机时区）
python3 tools/stamp.py --from-files                # 或按 amf.js / app.js 的修改时间
python3 tools/stamp.py --now --tz Asia/Shanghai    # 指定时区
```

GitHub Pages 工作流会在部署前自动执行一次（固定用 `Asia/Shanghai`，因为 CI 机器是 UTC），
所以线上页面的标记就是部署时间。悬停标记可以看到带时区的完整时间。

桌面版重新打包：

```powershell
.\build.bat
```

也可以手动执行：

```powershell
.\.venv\Scripts\pyinstaller.exe --onefile --windowed --name sfh2_editor --clean --noconfirm sfh2_editor.py
```

## 注意事项

- 修改前务必备份，修改时关闭游戏，避免游戏退出时覆盖编辑器写入的存档。
- 等级、品质和背包上限有些是商店或界面限制，读档并不一定执行同样的校验；超出正常范围可能造成异常。
- 汉化重制版的旧配件可能缺少 `modValue4`。跨版本迁移存档前，先阅读数据文档中的兼容性说明。
- 词条拼写必须准确。`acidChanc` 会被保留，但游戏只识别 `acidChance` / `acidChance2`。
