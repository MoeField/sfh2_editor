#!/usr/bin/env python3
"""更新网页版的构建标记（DDHHMM）与静态资源缓存参数。

    python3 tools/stamp.py                       # 用当前时间（本地默认时区）
    python3 tools/stamp.py --from-files          # 用 app.js / amf.js 的修改时间
    python3 tools/stamp.py --now --tz Asia/Shanghai  # 指定时区（CI 里用这个）

它做两件事：
1. 把 web/index.html 里的 <span id="buildStamp">062307</span> 更新为新的 DDHHMM，
   并把完整时间写进 title 提示；
2. 给 <script src="amf.js?v=..."> / app.js 的查询参数换成同一个标记，
   保证 HTML 更新时浏览器一定重新取 JS，不会又把旧的 app.js 配新的页面。
"""

import argparse
import datetime as dt
import pathlib
import re
import sys

try:
    from zoneinfo import ZoneInfo
except ImportError:  # Python < 3.9
    ZoneInfo = None

WEB = pathlib.Path(__file__).resolve().parent.parent / "web"
INDEX = WEB / "index.html"
ASSETS = [WEB / "amf.js", WEB / "app.js"]

# <span class="build-stamp" id="buildStamp" title="...">000000</span>
STAMP_RE = re.compile(
    r'(?P<head><span class="build-stamp" id="buildStamp" title=")'
    r'(?P<title>[^"]*)'
    r'(?P<mid>">)'
    r'(?P<text>[^<]*)'
    r'(?P<tail></span>)'
)
# src="amf.js" / src="amf.js?v=062307"
ASSET_RE = re.compile(r'src="(?P<name>amf|app)\.js(?:\?v=\d+)?"')


def stamp_of(moment: dt.datetime) -> str:
    """日+小时+分钟，6 位，例如 062307 = 6 日 23 点 07 分。"""
    return moment.strftime("%d%H%M")


def resolve_tz(name):
    """没指定时区就用本机时区；指定了就走 IANA 名称（CI 里固定成 Asia/Shanghai）。"""
    if not name:
        return dt.datetime.now().astimezone().tzinfo
    if ZoneInfo is None:
        raise SystemExit("当前 Python 没有 zoneinfo，无法使用 --tz，请升级到 3.9+")
    try:
        return ZoneInfo(name)
    except Exception:
        raise SystemExit("不认识的时区：{}".format(name))


def human_time(moment: dt.datetime) -> str:
    """2026-12-06 23:28 (UTC+08:00)"""
    offset = moment.utcoffset() or dt.timedelta(0)
    total = int(offset.total_seconds())
    sign = "+" if total >= 0 else "-"
    total = abs(total)
    return "{} (UTC{}{:02d}:{:02d})".format(
        moment.strftime("%Y-%m-%d %H:%M"), sign, total // 3600, total % 3600 // 60
    )


def newest_mtime(tz) -> dt.datetime:
    times = [p.stat().st_mtime for p in ASSETS if p.exists()]
    if not times:
        raise SystemExit("找不到 web/amf.js 与 web/app.js，无法按修改时间打标记")
    return dt.datetime.fromtimestamp(max(times), tz)


def main() -> int:
    parser = argparse.ArgumentParser(description="更新网页版构建标记与缓存参数")
    parser.add_argument(
        "--from-files",
        action="store_true",
        help="使用 app.js / amf.js 的最新修改时间，而不是当前时间",
    )
    parser.add_argument(
        "--now",
        action="store_true",
        help="使用当前时间（默认行为，写出来只是为了让 CI 里显式一点）",
    )
    parser.add_argument(
        "--tz",
        metavar="AREA/CITY",
        help="时区，例如 Asia/Shanghai；不填则用本机时区",
    )
    args = parser.parse_args()

    tz = resolve_tz(args.tz)
    moment = newest_mtime(tz) if args.from_files else dt.datetime.now(tz)
    stamp = stamp_of(moment)

    html = INDEX.read_text(encoding="utf-8")
    old_stamp = ""

    def repl_stamp(m: re.Match) -> str:
        nonlocal old_stamp
        old_stamp = m.group("text")
        title = "构建版本 {} · {}".format(stamp, human_time(moment))
        return "{}{}{}{}{}".format(
            m.group("head"), title, m.group("mid"), stamp, m.group("tail")
        )

    html, count = STAMP_RE.subn(repl_stamp, html)
    if count != 1:
        print("警告：没找到唯一的 buildStamp 标记（命中 {} 处）".format(count), file=sys.stderr)

    html = ASSET_RE.sub(lambda m: 'src="{}.js?v={}"'.format(m.group("name"), stamp), html)

    if old_stamp == stamp and "?v={}".format(stamp) in html:
        print("标记已经是 {}，无变化".format(stamp))
        return 0

    INDEX.write_text(html, encoding="utf-8")
    print("构建标记 {} -> {}（{}）".format(old_stamp or "?", stamp, human_time(moment)))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
