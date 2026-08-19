#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
战火英雄2 (Strike Force Heroes 2) 存档编辑器
直接读写 .sol（Py3AMF），不产生中间文件
"""

import json
import os
import re
import sys
import tkinter as tk
from tkinter import ttk, filedialog, messagebox

import pyamf
import pyamf.sol

# Flash 存档根目录：用当前用户的 APPDATA 定位，不写死用户名
FLASH_SO_ROOT = os.path.join(os.environ.get('APPDATA') or os.path.expanduser('~'),
                             'Macromedia', 'Flash Player', '#SharedObjects')


def default_sol_dir():
    """打开存档的默认目录：定位到第一个直接包含 .sol 文件的子目录"""
    if os.path.isdir(FLASH_SO_ROOT):
        for entry in os.listdir(FLASH_SO_ROOT):
            p = os.path.join(FLASH_SO_ROOT, entry)
            if not os.path.isdir(p):
                continue
            for entry2 in os.listdir(p):
                q = os.path.join(p, entry2)
                if os.path.isdir(q) and any(f.lower().endswith('.sol') for f in os.listdir(q)):
                    return q
    return FLASH_SO_ROOT


# 配置文件：记住上次打开的存档路径
# 打包成 exe 后 __file__ 指向临时解压目录，改为存放在 exe 同目录
if getattr(sys, 'frozen', False):
    _base = os.path.dirname(os.path.abspath(sys.executable))
else:
    _base = os.path.dirname(os.path.abspath(__file__))
CONFIG_PATH = os.path.join(_base, 'sfh2_editor_config.json')


def load_config():
    try:
        with open(CONFIG_PATH, 'r', encoding='utf-8') as f:
            return json.load(f)
    except Exception:
        return {}


def save_config(cfg):
    try:
        with open(CONFIG_PATH, 'w', encoding='utf-8') as f:
            json.dump(cfg, f, ensure_ascii=False, indent=2)
    except Exception:
        pass

# ---------------------------------------------------------------- 已知数据

# 附魔词条（来自 一些说明.txt，强度由游戏内置计算）
# 负面词条（棕色）：各 More 词条的 Less 对应 + jam（卡壳），按用户测试补充
EFFECTS = [
    'acidChance', 'fireChance', 'iceChance', 'zapChance', 'explosive',
    'acidChance2', 'fireChance2', 'iceChance2', 'zapChance2',
    'accuracyMore', 'rangeMore', 'speedMore', 'clipMore', 'recoilMore',
    'critChance', 'critDmg', 'consumeLess', 'fleshMore', 'armorMore', 'damageMore',
    'accuracyLess', 'rangeLess', 'speedLess', 'clipLess', 'recoilLess',
    'armorLess', 'jam' #,'fleshLess', 'damageLess' #不确定，先注释掉
]

# 枪械 id 建议列表（真实游戏内部 id，来自存档与「一些说明.txt」；可自由输入）
# Wand=魔杖、Hammer=狼牙棒、Saber=反射光束 属于特殊武器（黄色）
GUN_IDS = [
    'Wand', 'Hammer', 'Saber',
    'ACR', 'AK 12', 'AKS', 'AMT', 'Barrett', 'Bizon', 'Carbonite Gun', 'Cerberus',
    'Commando', 'DSR1', 'Dragunov', 'FMG9', 'Famas', 'First Blood', 'Five Seven',
    'Flamethrower', 'G11', 'G36', 'Garbage', 'Gauss Rifle', 'Glock 18',
    'Intervention', 'Jackhammer', 'Judgement', 'Katana', 'Kriss Kard', 'L118A',
    'LSW', 'M32', 'M60', 'MK 48', 'MP9', 'No Name', 'PKP', 'PP2000', 'Prod',
    'R870', 'RCP 90', 'Raffica', 'Raging Judge', 'SPAS 12', 'Scar', 'Sheep',
    'Stinger', 'Taurus 44', 'The Patriot', 'Thor', 'Thumper', 'Type 95', 'UMP',
    'USP', 'XM 25', 'f1216', 'f500',
]
ARMOR_IDS = ['Aerogel', 'Blast', 'Kevlar', 'Magnetic', 'Military', 'Oobleck',
             'Static', 'Superalloy', 'Titanium']
# 配件 id = 基础名 + 后缀数字；B 是配件名的一部分（如 AcidB8 的基础名是 AcidB）。
# 后缀数字表示适用枪械类型（1突击步枪 2冲锋枪 3双左轮 4狙击枪 5霰弹枪
# 6机枪 7火箭筒 8榴弹发射器 9喷射器）。
# 各配件的合法后缀来自 fandom wiki 附件表「Available for」列；
# B 变体为单枪械类型强化版（AcidB/FireB/IceB/ZapB=8 榴弹发射器版，
# HPB/FMJB=7 火箭筒版）；未列出的自定义基础名默认允许 1~9。
ATTACH_BASES = [
    'Fire', 'FireB', 'Ice', 'IceB', 'Acid', 'AcidB',
    'Zap', 'ZapB', 'HP', 'HPB', 'FMJ', 'FMJB',
    'Loudener', 'Consume', 'Flux', 'Heartbeat', 'Mag',
    'Grip', 'HAMR', 'Inject', 'Laser Sight', 'ACOG',
    'Red Dot', 'Silencer', 'Thermal', 'Long Barrel',
    'Locater', 'Hair Trigger', 'Plate',
]

ATTACH_SUFFIX_EXCEPT = {
    'Fire': [2, 5, 8],               # 燃烧弹：冲锋枪、霰弹枪、榴弹发射器
    'FireB': [8],                    # 燃烧弹（榴弹发射器版）
    'Ice': [2, 3, 8],                # 液氮弹：冲锋枪、双左轮、榴弹发射器
    'IceB': [8],                     # 液氮弹（榴弹发射器版）
    'Acid': [2, 8],                  # 腐蚀弹：冲锋枪、榴弹发射器
    'AcidB': [8],                    # 腐蚀弹（榴弹发射器版）
    'Zap': [2, 3, 8],                # 电磁弹：冲锋枪、双左轮、榴弹发射器
    'ZapB': [8],                     # 电磁弹（榴弹发射器版）
    'HP': [1, 3, 4, 6],              # 空尖弹：突击步枪、双左轮、狙击枪、机枪
    'HPB': [7],                      # 空尖弹（火箭筒版=反人员）
    'FMJ': [1, 3, 4, 6],             # FMJ 弹：突击步枪、双左轮、狙击枪、机枪
    'FMJB': [7],                     # FMJ 弹（火箭筒版=反坦克）
    'Loudener': [1, 5],              # 增噪器：突击步枪、霰弹枪
    'Consume': [9],                  # 节能转换器：喷射器
    'Flux': [7, 8],                  # 磁通电容：火箭筒、榴弹发射器
    'Heartbeat': [1, 4, 5, 6, 7, 8],  # 心跳传感器：无冲锋枪/双左轮/喷射器
    'Mag': [1, 2, 4, 5, 6],          # 扩容弹匣：除双左轮/火箭筒/榴弹发射器/喷射器
    'Grip': [2, 6],                  # 握把：冲锋枪、机枪
    'HAMR': [1, 6],                  # HAMR：突击步枪、机枪
    'Inject': [9],                   # 燃料喷射器：喷射器
    'Laser Sight': [1, 3, 4],        # 激光瞄准器：突击步枪、双左轮、狙击枪
    'ACOG': [4],                     # ACOG：狙击枪
    'Red Dot': [2, 6],               # 红点：冲锋枪、机枪
    'Silencer': [2, 3],              # 消音器：冲锋枪、双左轮
    'Thermal': [4],                  # 热成像：狙击枪
    'Long Barrel': [5],              # 长枪管：霰弹枪
    'Locater': [7],                  # 目标定位器：火箭筒
    'Hair Trigger': [3, 5],          # 扳机：双左轮、霰弹枪
    'Plate': [9],                    # 偏转板：喷射器
}


def _attach_base_of(aid):
    """从完整配件 id 去掉末尾数字，得到基础名"""
    m = re.search(r'(\d+)\s*$', aid)
    return aid[:m.start()] if m else aid


def _attach_suffixes(base):
    """某基础名允许的后缀（枪械类型）；未列出的基础名默认允许 1~9"""
    return list(ATTACH_SUFFIX_EXCEPT.get(base, range(1, 10)))


# 兵种中文名（classSaves1~5 依次对应）
CLASS_NAMES = ['工程兵', '雇佣兵', '将军', '狙击手', '坦克']

# 下拉框配色：主武器红 / 副武器蓝 / 特殊武器黄 / 配件橙 / 护甲灰
C_PRIMARY = '#c62828'
C_SECONDARY = '#1565c0'
C_GOLD = '#b8860b'
C_ATTACH = '#e65100'
C_ARMOR = '#757575'
# 品质配色：-2深棕 / -1红 / 0黑 / 1青 / 2蓝紫 / 3金
C_BROWN = '#5d4037'
C_CYAN = '#00acc1'
C_PURPLE = '#7b1fa2'

RARITY_VALUES = ['-2', '-1', '0', '1', '2', '3']
RARITY_COLORS = [C_BROWN, C_PRIMARY, None, C_CYAN, C_PURPLE, C_GOLD]

# 副武器（手枪 + 近战）与特殊武器的真实内部 id
SECONDARY_GUNS = {'USP', 'Kriss Kard', 'Raffica', 'Glock 18', 'PP2000', 'FMG9',
                  'MP9', 'Five Seven', 'First Blood', 'Katana'}
# 特殊武器（黄色）：Wand=魔杖、Hammer=狼牙棒、Saber=反射光束(Reflection Beam)、
# Sheep=绵羊炮、Garbage=便便发射器(Dooty Launcher)
SPECIAL_GUNS = {'Wand', 'Hammer', 'Saber', 'Sheep', 'Garbage'}

# 下拉按类别排序：特殊武器(0) → 主武器(1) → 副武器(2)，同类别保持原顺序
def _gun_cat_order(g):
    if g in SPECIAL_GUNS:
        return 0
    if g in SECONDARY_GUNS:
        return 2
    return 1


GUN_IDS = sorted(GUN_IDS, key=_gun_cat_order)


def gun_id_colors():
    """枪械 id 下拉的逐项配色（主武器红/副武器蓝/特殊武器黄）"""
    return [C_GOLD if g in SPECIAL_GUNS else
            C_SECONDARY if g in SECONDARY_GUNS else C_PRIMARY for g in GUN_IDS]

# 词条配色（按「一些说明.txt」分类）：
#   红 = 显示前缀词条（acidChance/fireChance/iceChance/zapChance/explosive）
#   蓝 = Chance2 变体（近战/飞刀/榴弹枪/火箭筒专用）
#   紫 = 元素武器专用 consumeLess
#   金 = 特殊（fleshMore/armorMore/damageMore）
#   棕 = 负面词条（各 More 的 Less 对应 + jam）
#   黑 = 隐藏特效（accuracyMore/rangeMore/...，默认色）
_EFFECT_RED = {'acidChance', 'fireChance', 'iceChance', 'zapChance', 'explosive'}
_EFFECT_BLUE = {'acidChance2', 'fireChance2', 'iceChance2', 'zapChance2'}
_EFFECT_PURPLE = {'consumeLess'}
_EFFECT_GOLD = {'fleshMore', 'armorMore', 'damageMore'}
_EFFECT_BROWN = {'accuracyLess', 'rangeLess', 'speedLess', 'clipLess', 'recoilLess',
                 'fleshLess', 'armorLess', 'damageLess', 'jam'}
_EFFECT_BLACK = {'accuracyMore', 'rangeMore', 'speedMore', 'clipMore', 'recoilMore',
                 'critChance', 'critDmg'}
EFFECT_COLORS = [
    C_PRIMARY if e in _EFFECT_RED else
    C_SECONDARY if e in _EFFECT_BLUE else
    C_PURPLE if e in _EFFECT_PURPLE else
    C_GOLD if e in _EFFECT_GOLD else
    C_BROWN if e in _EFFECT_BROWN else
    None if e in _EFFECT_BLACK else
    None for e in EFFECTS
]

# 兵种数据键：classSaves1~5（兼容错拼键 claes5）
CLASS_NUM = 5

# ---------------------------------------------------------------- SOL 读写

def detect_encoding(raw, name):
    """从 .sol 文件头解析 AMF 编码字节（0=AMF0, 3=AMF3）"""
    nb = name.encode('utf-8')
    off = 2 + 4 + 10 + 2 + len(nb) + 3  # 版本/长度/签名/名字长度/名字/填充
    if off < len(raw):
        return raw[off]
    return pyamf.AMF0


def load_sol(path):
    """读取 .sol，返回 (数据字典, SOL 名字, 编码字节)"""
    with open(path, 'rb') as f:
        raw = f.read()
    sol = pyamf.sol.load(pyamf.util.BufferedByteStream(raw))
    return dict(sol), sol.name, detect_encoding(raw, sol.name)


def save_sol(path, data, name, enc):
    """把数据字典写回 .sol，保持原编码"""
    sol = pyamf.sol.SOL(name)
    sol.update(data)
    with open(path, 'wb') as f:
        pyamf.sol.save(sol, f, encoding=enc)


def class_key_map(data):
    """返回 [(兵种编号, 实际键名)]，兼容 classSaves1~5 与错拼 claes5"""
    keys = []
    for i in range(1, CLASS_NUM + 1):
        k = 'classSaves%d' % i
        if k in data:
            keys.append((i, k))
        elif i == CLASS_NUM and 'claes5' in data:
            keys.append((i, 'claes5'))
    return keys


# ---------------------------------------------------------------- 数值解析

def parse_int(s, orig=0):
    try:
        return int(float(s))
    except (ValueError, TypeError):
        return orig


def parse_num(s, orig=0.0):
    try:
        f = float(s)
    except (ValueError, TypeError):
        return orig
    # 保持原类型：原值是 float 时保留 float，避免 1.0 被改成 int
    if isinstance(orig, float):
        return f
    return int(f) if f.is_integer() else f


# ---------------------------------------------------------------- 带颜色下拉框

class ColoredCombobox(ttk.Combobox):
    """下拉选项带颜色的 Combobox；colors 与 values 一一对应，None 为默认黑色。

    弹出列表是 Tcl 端懒创建的（首次点击下拉时生成），路径为 <combobox>.popdown.f.l，
    因此用原始 Tcl 命令操作，并在点击/聚焦后延迟上色。
    """

    def __init__(self, master, colors=None, **kw):
        super().__init__(master, **kw)
        self._colors = list(colors or [])
        self.bind('<Button-1>', self._schedule_color, add='+')
        self.bind('<FocusIn>', self._schedule_color, add='+')
        self.after_idle(self._apply_colors)

    def _popdown_path(self):
        return self._w + '.popdown.f.l'

    def _schedule_color(self, _event=None):
        self.after(60, self._apply_colors)

    def _apply_colors(self):
        path = self._popdown_path()
        if not self.tk.call('winfo', 'exists', path):
            return
        for i, c in enumerate(self._colors):
            try:
                self.tk.call(path, 'itemconfigure', i, '-foreground', c or 'black')
            except tk.TclError:
                pass

# ---------------------------------------------------------------- 物品编辑面板
# 枪械 / 防弹衣 / 配件 共用一套面板，用字段定义区分

class ItemPanel(ttk.Frame):
    """某个兵种下的物品列表编辑器（gunInv / armorInv / attachInv）"""

    def __init__(self, master, fields, sugg_ids, defaults, sugg_colors=None,
                 max_items=None, attach_filter=False):
        super().__init__(master)
        self.fields = fields          # [(key, 中文名, kind)]  kind: int/num/rarity/text
        self.sugg_ids = sugg_ids
        self.sugg_colors = sugg_colors or []
        self.defaults = defaults      # 新建物品的模板字典
        self.max_items = max_items    # 条目上限（None 表示不限制）
        self.attach_filter = attach_filter  # 配件：按「适用枪械类型」过滤 id 下拉（UI 专用，不写入存档）
        self.inv = None               # 当前兵种的物品列表
        self.cur = None               # 当前选中的物品字典
        self._eff_none = False        # 当前物品的 effects 原值是否为 None
        self._loading = False         # 程序填充表单期间屏蔽 trace，防止词条被误写回

        self.vars = {k: tk.StringVar() for k, _, _ in fields}
        # 表单输入变化时实时同步表格当前行（输入即见效果）
        for var in self.vars.values():
            var.trace_add('write', self._sync_cur_row)
        # 配件：基础名/后缀 两个 UI 专用变量（不写入存档），拼成完整 id
        if attach_filter:
            self.base_var = tk.StringVar()
            self.suffix_var = tk.StringVar()
            self.base_var.trace_add('write', self._on_base_change)
            self.suffix_var.trace_add('write', self._on_suffix_change)
        else:
            self.base_var = self.suffix_var = None
        self._entries = {}
        self._build()
        self.set_inv(None)

    # ---------- UI ----------
    def _build(self):
        # 顶部：表格
        cols = [('idx', '#')] + [(k, label) for k, label, _ in self.fields]
        self.tree = ttk.Treeview(self, columns=[c[0] for c in cols], show='headings', height=18)
        for cid, label in cols:
            self.tree.heading(cid, text=label)
            if cid == 'idx':
                self.tree.column(cid, width=36, stretch=False, anchor='center')
            elif cid == 'id':
                self.tree.column(cid, width=110, stretch=False, anchor='center')
            elif cid in ('rarity', 'level'):  # 品质/等级：窄列
                self.tree.column(cid, width=39, stretch=False, anchor='center')
            else:  # 数值列：同宽并均分剩余空间
                self.tree.column(cid, width=78, stretch=True, anchor='center')
        vsb = ttk.Scrollbar(self, orient='vertical', command=self.tree.yview)
        self.tree.configure(yscrollcommand=vsb.set)
        self.tree.bind('<<TreeviewSelect>>', self._on_select)
        self.tree.grid(row=0, column=0, sticky='nsew', padx=4, pady=(4, 2))
        vsb.grid(row=0, column=1, sticky='ns', pady=(4, 2))

        # 工具栏
        bar = ttk.Frame(self)
        bar.grid(row=1, column=0, columnspan=2, sticky='w', padx=4, pady=2)
        ttk.Button(bar, text='添加', width=8, command=self.add_item).pack(side='left')
        ttk.Button(bar, text='删除选中', width=10, command=self.del_item).pack(side='left', padx=4)
        ttk.Button(bar, text='上移', width=6, command=self.move_up).pack(side='left')
        ttk.Button(bar, text='下移', width=6, command=self.move_down).pack(side='left', padx=4)
        limit_text = ('  上限 %d 条' % self.max_items) if self.max_items else ''
        ttk.Label(bar, text='品质: 0=普通  3=金色%s' % limit_text, foreground='gray').pack(side='left', padx=8)

        # 底部：字段表单 + 词条面板
        bottom = ttk.Frame(self)
        bottom.grid(row=2, column=0, columnspan=2, sticky='nsew', padx=4, pady=4)
        # 数值编辑 : 词条编辑 = 1 : 2（uniform 强制严格按权重分宽）
        bottom.columnconfigure(0, weight=1, uniform='bottom')
        bottom.columnconfigure(1, weight=2, uniform='bottom')
        bottom.rowconfigure(0, weight=1)

        form = ttk.LabelFrame(bottom, text='编辑选中物品', padding=6)
        form.grid(row=0, column=0, sticky='nsew', padx=(0, 6))
        form.columnconfigure(1, weight=1)
        r = 0
        for key, label, kind in self.fields:
            if self.attach_filter and key == 'id':
                # 配件：完整 id = 基础名 + 后缀数字，用两个下拉编辑；
                # 后缀(枪械类型)受限，如 Heartbeat 不允许选 3、9
                ttk.Label(form, text=label).grid(row=r, column=0, sticky='e', padx=2, pady=2)
                id_frame = ttk.Frame(form)
                id_frame.grid(row=r, column=1, sticky='ew', padx=2, pady=2)
                id_frame.columnconfigure(0, weight=1)
                self.base_combo = ColoredCombobox(
                    id_frame, values=ATTACH_BASES,
                    colors=[C_ATTACH] * len(ATTACH_BASES),
                    textvariable=self.base_var, width=14)
                self.base_combo.grid(row=0, column=0, sticky='ew')
                self.suffix_combo = ttk.Combobox(id_frame, textvariable=self.suffix_var,
                                                 state='readonly', width=5)
                self.suffix_combo.grid(row=0, column=1, sticky='ew', padx=(2, 0))
                self._update_suffix_options('')
                r += 1
                continue
            ttk.Label(form, text=label).grid(row=r, column=0, sticky='e', padx=2, pady=2)
            var = self.vars[key]
            if kind == 'rarity':  # 品质：彩色下拉（-2深棕 -1红 0黑 1青 2蓝紫 3金）
                w = ColoredCombobox(form, values=RARITY_VALUES, colors=RARITY_COLORS,
                                    textvariable=var, width=12)
            elif kind == 'int':
                w = tk.Spinbox(form, from_=0, to=999999, textvariable=var, width=14)
            elif kind == 'num':
                w = tk.Entry(form, textvariable=var, width=16)
            else:  # text（id 等）：可下拉可自由输入，带类别配色
                w = ColoredCombobox(form, values=self.sugg_ids, colors=self.sugg_colors,
                                    textvariable=var, width=16)
            w.grid(row=r, column=1, sticky='ew', padx=2, pady=2)
            self._entries[key] = w
            r += 1

        eff = ttk.LabelFrame(bottom, text='附魔词条（可增删）', padding=6)
        eff.grid(row=0, column=1, sticky='nsew')
        # 词条总数上限 40 = 5 栏 × 8 行；不限种类，同一词条可重复任意次
        self.eff_max = 40
        self.eff_cols = 5
        self.eff_rows = self.eff_max // self.eff_cols
        cols_frame = ttk.Frame(eff)
        cols_frame.pack(fill='both', expand=True, padx=2, pady=2)
        self.eff_lists = []
        for c in range(self.eff_cols):
            cols_frame.columnconfigure(c, weight=1)
            lb = tk.Listbox(cols_frame, height=self.eff_rows, selectmode='extended',
                            exportselection=False)
            lb.grid(row=0, column=c, sticky='nsew', padx=(0, 2 if c < self.eff_cols - 1 else 0))
            self.eff_lists.append(lb)
        row = ttk.Frame(eff)
        row.pack(fill='x', padx=2, pady=2)
        self.eff_var = tk.StringVar()
        eff_combo = ColoredCombobox(row, values=EFFECTS, colors=EFFECT_COLORS,
                                    textvariable=self.eff_var, width=12)
        eff_combo.pack(side='left')
        ttk.Button(row, text='添加', width=6, command=self.add_effect).pack(side='left', padx=3)
        ttk.Button(row, text='移除选中', width=8, command=self.del_effect).pack(side='left')
        ttk.Label(eff, text='词条强度由游戏自动计算 | 上限 %d 个' % self.eff_max,
                  foreground='gray').pack(anchor='w', padx=2)

        self.rowconfigure(0, weight=1)
        self.columnconfigure(0, weight=1)

    # ---------- 数据 ----------
    def set_inv(self, inv):
        """切换到当前兵种的物品列表"""
        self.inv = inv
        self.cur = None
        self.refresh()
        self._clear_form()

    def refresh(self):
        """刷新表格"""
        for iid in self.tree.get_children():
            self.tree.delete(iid)
        if self.inv is None:
            return
        for i, item in enumerate(self.inv):
            vals = []
            for key, _, _ in self.fields:
                v = item.get(key, '')
                vals.append('' if v is None else str(v))
            self.tree.insert('', 'end', values=(i + 1, *vals))

    def _clear_form(self):
        for key, _, _ in self.fields:
            self.vars[key].set('')
        if self.attach_filter:
            self.base_var.set('')
            self.suffix_var.set('')
        self._eff_clear()
        self._eff_none = False

    # ---------- 词条（5 栏展示，逻辑上仍是单个列表） ----------
    def _eff_clear(self):
        for lb in self.eff_lists:
            lb.delete(0, 'end')

    def _eff_render(self, effects):
        """把词条列表按 5 栏 × 每栏 eff_rows 行渲染"""
        self._eff_clear()
        for i, e in enumerate(effects):
            self.eff_lists[i // self.eff_rows].insert('end', e)

    def _eff_all(self):
        """按栏顺序读出全部词条（恢复为单个扁平列表）"""
        return [lb.get(i) for lb in self.eff_lists for i in range(lb.size())]

    def _eff_selected_indices(self):
        """所有栏中选中项对应的扁平列表下标（降序）"""
        idx = []
        for c, lb in enumerate(self.eff_lists):
            for i in reversed(lb.curselection()):
                idx.append(c * self.eff_rows + i)
        return sorted(idx, reverse=True)

    def _on_select(self, _evt):
        sel = self.tree.selection()
        if not sel or self.inv is None:
            return
        # 先把上一行的表单编辑写回，避免切换选中时静默丢失
        self._read_form()
        idx = int(self.tree.item(sel[0], 'values')[0]) - 1
        self.cur = self.inv[idx]
        self._eff_none = self.cur.get('effects') is None
        # 填充表单期间屏蔽 trace：否则每次 set 都会触发 _read_form，
        # 把此刻还是上一个物品（或为空）的词条列表误写进当前物品
        self._loading = True
        for key, _, _ in self.fields:
            v = self.cur.get(key)
            self.vars[key].set('' if v is None else str(v))
        self._loading = False
        if self.attach_filter:
            self._load_attach_id(self.vars['id'].get())
        self._eff_render(self.cur.get('effects') or [])

    # ---------- 配件基础名 + 后缀（UI 专用，不写入存档） ----------
    def _update_suffix_options(self, base):
        """按基础名更新后缀下拉可选项（Heartbeat 特例排除 3、9，其余默认 1~9）"""
        self.suffix_combo['values'] = [str(s) for s in _attach_suffixes(base)]

    def _compose_id(self):
        """把 基础名+后缀 拼成完整 id 写回表单；任一部分为空则 id 置空"""
        b = self.base_var.get().strip()
        s = self.suffix_var.get().strip()
        self.vars['id'].set(b + s if b and s else '')

    def _on_base_change(self, *_):
        if self._loading:
            return
        b = self.base_var.get().strip()
        self._update_suffix_options(b)
        if not b:
            return
        cur = self.suffix_var.get().strip()
        valid = [str(s) for s in _attach_suffixes(b)]
        if cur not in valid:
            self.suffix_var.set(valid[0])  # 触发 _on_suffix_change 重组 id
        else:
            self._compose_id()

    def _on_suffix_change(self, *_):
        if self._loading:
            return
        self._compose_id()

    def _load_attach_id(self, aid):
        """把存档里的完整 id 解析到 基础名+后缀 两个下拉（只读，不修改数据）"""
        self._loading = True
        m = re.search(r'(\d+)\s*$', aid)
        base = _attach_base_of(aid)
        self.base_var.set(base)
        self.suffix_var.set(m.group(1) if m else '')
        self._update_suffix_options(base)
        self._loading = False

    def _sync_cur_row(self, *_args):
        """表单数值变化时，把当前选中行的表格显示同步（不重建表格、不丢选中）"""
        if self._loading or self.cur is None or self.inv is None:
            return
        sel = self.tree.selection()
        if not sel:
            return
        self._read_form()
        vals = []
        for key, _, _ in self.fields:
            v = self.cur.get(key, '')
            vals.append('' if v is None else str(v))
        iid = sel[0]
        self.tree.item(iid, values=(self.tree.item(iid, 'values')[0], *vals))

    def _read_form(self):
        """把当前表单内容写回选中的物品（不刷新表格）"""
        if self.cur is None or self.inv is None:
            return
        for key, _, kind in self.fields:
            s = self.vars[key].get().strip()
            if kind in ('int', 'rarity'):
                self.cur[key] = parse_int(s, self.cur.get(key, 0))
            elif kind == 'num':
                self.cur[key] = parse_num(s, self.cur.get(key, 0.0))
            else:
                self.cur[key] = s
        # 词条：删空时保留原类型（原为 None 则写回 None）
        eff = self._eff_all()
        self.cur['effects'] = None if (not eff and self._eff_none) else eff

    def apply(self):
        """把当前表单写回选中的物品并刷新表格"""
        self._read_form()
        self.refresh()

    def add_item(self):
        if self.inv is None:
            messagebox.showinfo('提示', '请先选择兵种')
            return
        if self.max_items is not None and len(self.inv) >= self.max_items:
            messagebox.showwarning('已达上限', '该列表最多 %d 条，不能继续添加' % self.max_items)
            return
        self.apply()
        item = {k: (v.copy() if isinstance(v, list) else v) for k, v in self.defaults.items()}
        self.inv.append(item)
        self.refresh()
        self.tree.selection_set(self.tree.get_children()[-1])
        self._on_select(None)

    def del_item(self):
        if self.inv is None:
            return
        sel = self.tree.selection()
        if not sel:
            return
        idx = int(self.tree.item(sel[0], 'values')[0]) - 1
        del self.inv[idx]
        self.cur = None
        self.refresh()
        self._clear_form()

    def _move(self, delta):
        """把选中条目在列表中移动 delta 位（-1 上移 / +1 下移）"""
        if self.inv is None:
            return
        sel = self.tree.selection()
        if not sel:
            return
        # 先记录下标，再 apply（apply 会 refresh 重建表格使旧选中失效）
        idx = int(self.tree.item(sel[0], 'values')[0]) - 1
        self.apply()
        new_idx = idx + delta
        if 0 <= new_idx < len(self.inv):
            self.inv[idx], self.inv[new_idx] = self.inv[new_idx], self.inv[idx]
            idx = new_idx
        self.refresh()
        self.tree.selection_set(self.tree.get_children()[idx])
        self._on_select(None)

    def move_up(self):
        self._move(-1)

    def move_down(self):
        self._move(1)

    def add_effect(self):
        if self.cur is None:
            return
        name = self.eff_var.get().strip()
        if not name:
            return
        eff = self.cur.get('effects')
        if eff is None:
            eff = self.cur['effects'] = []
        # 词条总数上限 40（不限种类，可全部重复同一词条）
        if len(eff) >= self.eff_max:
            messagebox.showwarning('已达上限', '词条最多 %d 个，不能继续添加' % self.eff_max)
            return
        eff.append(name)
        self._eff_render(eff)

    def del_effect(self):
        if self.cur is None:
            return
        eff = self.cur.get('effects')
        if not eff:
            return
        for i in self._eff_selected_indices():
            if i < len(eff):
                del eff[i]
        self._eff_render(eff)


# ---------------------------------------------------------------- 基础属性面板

class BasicPanel(ttk.Frame):
    """兵种基础属性（金钱/等级/迷彩/经验等）"""

    # (键名, 中文名, 类型, 最大值) —— 最大值 None 表示不限制
    FIELDS = [
        ('level', '等级', 'int', None), ('exp', '经验', 'int', None),
        ('funds', '金钱', 'int', None),
        ('camo', '当前迷彩', 'int', 20), ('unlockCamo', '已解锁迷彩', 'int', 20),
        ('head', '头盔', 'int', None), ('body', '防弹服', 'int', None),
        ('armor', '护甲', 'int', None),
        ('primary', '主武器槽', 'int', None), ('secondary', '副武器槽', 'int', None),
        ('primaryAttach', '主配件槽', 'int', None),
    ]

    def __init__(self, master):
        super().__init__(master)
        self.obj = None
        self.vars = {k: tk.StringVar() for k, _, _, _ in self.FIELDS}
        self.skill_var = tk.StringVar()
        self.streak_var = tk.StringVar()

        box = ttk.LabelFrame(self, text='兵种基础属性', padding=8)
        box.pack(fill='both', expand=True, padx=4, pady=4)
        for r, (key, label, kind, _max) in enumerate(self.FIELDS):
            ttk.Label(box, text=label).grid(row=r, column=0, sticky='e', padx=3, pady=3)
            w = tk.Spinbox(box, from_=0, to=(99999999 if _max is None else _max),
                           textvariable=self.vars[key], width=12)
            w.grid(row=r, column=1, sticky='w', padx=3, pady=3)
        ttk.Label(box, text='技能').grid(row=0, column=2, sticky='e', padx=(16, 3), pady=3)
        tk.Entry(box, textvariable=self.skill_var, width=12).grid(
            row=0, column=3, sticky='w', padx=3, pady=3)
        ttk.Label(box, text='连杀奖励').grid(row=1, column=2, sticky='e', padx=(16, 3), pady=3)
        tk.Entry(box, textvariable=self.streak_var, width=12).grid(
            row=1, column=3, sticky='w', padx=3, pady=3)

    def load(self, obj):
        self.obj = obj
        for key, _, _, _ in self.FIELDS:
            self.vars[key].set('' if obj is None else str(obj.get(key, 0)))
        self.skill_var.set('' if obj is None else str(obj.get('skill', 'none')))
        self.streak_var.set('' if obj is None else str(obj.get('streak', 'none')))

    def apply(self):
        if self.obj is None:
            return
        for key, _, _, _max in self.FIELDS:
            v = parse_int(self.vars[key].get(), self.obj.get(key, 0))
            if _max is not None:
                v = min(_max, v)
            self.obj[key] = v
        self.obj['skill'] = self.skill_var.get().strip() or 'none'
        self.obj['streak'] = self.streak_var.get().strip() or 'none'


# ---------------------------------------------------------------- 主窗口

class EditorApp(tk.Tk):
    # 各操作页签的备注（每页只放最关键的一条；完整对照表见 doc/数据对照表.txt）
    TAB_NOTES = [
        '改前先备份存档；改完点「保存」才会写盘。',
        '伤害 / 射程 / 开火间隔 / 后坐力 / 价值均为倍率，不是绝对值！',
        '护甲值 / 价值均为倍率，不是绝对值！',
        '后缀数字 = 适用枪械类型，下拉已自动限制合法组合；对照表见「数据对照表.txt」',
    ]

    def __init__(self):
        super().__init__()
        self.title('战火英雄2 存档编辑器')
        self.geometry('1080x755')
        self.minsize(900, 560)

        self.data = None
        self.name = ''
        self.enc = pyamf.AMF0
        self.path = ''
        self.cur_key = None          # 当前编辑的 classSavesN 键名
        self.class_map = []          # [(兵种号, 键名)]
        self.dirty = False
        self.cfg = load_config()
        self._loaded_mtime = None     # 当前存档加载时的修改时间

        self._build()
        self.status_var.set('请打开一个 .sol 存档')
        # 启动时自动加载上次打开的存档
        last = self.cfg.get('last_path')
        if last and os.path.isfile(last) and last.lower().endswith('.sol'):
            self.after(300, lambda: self._load_file(last))

    # ---------- UI ----------
    def _build(self):
        # 工具栏
        bar = ttk.Frame(self)
        bar.pack(fill='x', padx=6, pady=4)
        ttk.Button(bar, text='打开存档', command=self.open_file).pack(side='left')
        ttk.Button(bar, text='保存', command=self.save_file).pack(side='left', padx=4)
        ttk.Button(bar, text='刷新', command=self.refresh_file).pack(side='left')
        ttk.Button(bar, text='查看JSON', command=self.view_json).pack(side='left', padx=4)
        self.path_var = tk.StringVar()
        ttk.Label(bar, textvariable=self.path_var, foreground='gray').pack(side='left', padx=10)

        # 主体：左侧兵种列表 + 右侧页签
        body = ttk.PanedWindow(self, orient='horizontal')
        body.pack(fill='both', expand=True, padx=6, pady=(0, 4))

        left = ttk.Frame(body)
        body.add(left, weight=0)
        # 上半：兵种选项（固定 5 行）
        ttk.Label(left, text='兵种', padding=(4, 2)).pack(anchor='w')
        self.class_list = tk.Listbox(left, width=10, height=5, exportselection=False)
        self.class_list.pack(fill='x', padx=4, pady=2)
        self.class_list.bind('<<ListboxSelect>>', self._on_class_select)

        # 下半：备注栏（占满左栏剩余高度，随当前页签切换显示说明）
        note_box = ttk.LabelFrame(left, text='备注', padding=4)
        note_box.pack(fill='both', expand=True, padx=4, pady=(2, 4))
        self.note_var = tk.StringVar()
        # wraplength 固定较小值：文字自动换行，同时避免把左栏撑宽
        self.note_label = ttk.Label(note_box, textvariable=self.note_var, foreground='gray',
                                    anchor='nw', justify='left', wraplength=90, padding=(2, 2))
        self.note_label.pack(fill='both', expand=True)

        self.nb = ttk.Notebook(body)
        body.add(self.nb, weight=1)

        self.basic = BasicPanel(self.nb)
        self.nb.add(self.basic, text='基础属性')

        self.gun = ItemPanel(self.nb, [
            ('id', '枪名', 'text'), ('rarity', '品质', 'rarity'), ('level', '等级', 'int'),
            ('modDmg', '伤害（倍率）', 'num'), ('modRange', '射程（倍率）', 'num'),
            ('modDelay', '开火间隔（倍率）', 'num'), ('modRecoil', '后坐力（倍率）', 'num'),
            ('modCost', '价值（倍率）', 'num'),
        ], GUN_IDS, {
            'type': 'gun', 'id': 'Wand', 'rarity': 3, 'level': 1,
            'modDmg': 32, 'modRange': 4, 'modDelay': 0.1, 'modRecoil': 0.1,
            'modCost': 10, 'effects': [],
        }, gun_id_colors(), max_items=18)
        self.nb.add(self.gun, text='枪械')

        self.armor = ItemPanel(self.nb, [
            ('id', '护甲名', 'text'), ('rarity', '品质', 'rarity'), ('level', '等级', 'int'),
            ('modArmor', '护甲值（倍率）', 'num'), ('modCost', '价值（倍率）', 'num'),
        ], ARMOR_IDS, {
            'type': 'armor', 'id': 'Kevlar', 'rarity': 0, 'level': 1,
            'modArmor': 1.0, 'modCost': 1.0, 'effects': None,
        }, [C_ARMOR] * len(ARMOR_IDS), max_items=6)
        self.nb.add(self.armor, text='防弹衣')

        self.attach = ItemPanel(self.nb, [
            ('id', '配件名', 'text'), ('rarity', '品质', 'rarity'), ('level', '等级', 'int'),
            ('modValue1', '增益1', 'num'), ('modValue2', '增益2', 'num'),
            ('modValue3', '负面效果减小倍率', 'num'), ('modCost', '价值（倍率）', 'num'),
        ], ATTACH_BASES, {
            'type': 'attach', 'id': 'Zap2', 'rarity': 0, 'level': 1,
            'modValue1': 1.0, 'modValue2': 1.0, 'modValue3': 1.0,
            'modCost': 1.0, 'effects': None,
        }, [C_ATTACH] * len(ATTACH_BASES), max_items=12, attach_filter=True)
        self.nb.add(self.attach, text='配件')

        # 状态栏
        self.status_var = tk.StringVar()
        ttk.Label(self, textvariable=self.status_var, relief='sunken',
                  anchor='w').pack(fill='x', side='bottom')
        # 备注栏内容随当前页签切换（初始显示第一个页签）
        self.nb.bind('<<NotebookTabChanged>>', self._on_tab_changed)
        self._on_tab_changed()

    # ---------- 文件 ----------
    def open_file(self):
        if self.dirty and not messagebox.askokcancel('未保存', '当前修改尚未保存，继续打开将丢失？'):
            return
        default_dir = os.path.dirname(self.path) if self.path else default_sol_dir()
        path = filedialog.askopenfilename(
            title='选择 .sol 存档', initialdir=default_dir,
            filetypes=[('Flash 存档', '*.sol'), ('所有文件', '*.*')])
        if path:
            self._load_file(path)

    def refresh_file(self):
        """重新读取当前存档（打完一局后游戏更新了 .sol 文件时用）"""
        if not self.path:
            messagebox.showinfo('提示', '尚未打开存档，请先打开一个 .sol 文件')
            return
        if self.dirty and not messagebox.askokcancel('未保存', '当前修改尚未保存，刷新将丢失，继续？'):
            return
        self._load_file(self.path)

    def _load_file(self, path):
        try:
            self.data, self.name, self.enc = load_sol(path)
        except Exception as e:
            messagebox.showerror('打开失败', '无法读取存档：%s' % e)
            return
        self.path = path
        self.dirty = False
        self._loaded_mtime = self._file_mtime(path)
        self.path_var.set('%s  (SOL=%s, %s)' % (os.path.basename(path), self.name,
                                                'AMF3' if self.enc == pyamf.AMF3 else 'AMF0'))
        # 记住上次打开的存档，方便下次启动自动加载
        self.cfg['last_path'] = path
        save_config(self.cfg)
        self.class_map = class_key_map(self.data)
        self.class_list.delete(0, 'end')
        for num, key in self.class_map:
            self.class_list.insert('end', CLASS_NAMES[num - 1])
        if self.class_map:
            self.class_list.selection_set(0)
            self._on_class_select(None)
            self.status_var.set('已加载 %s，共 %d 个兵种' % (os.path.basename(path), len(self.class_map)))
        else:
            self.cur_key = None
            self.basic.load(None)
            self.gun.set_inv(None)
            self.armor.set_inv(None)
            self.attach.set_inv(None)
            self.status_var.set('该存档没有 classSaves1~5 数据')

    @staticmethod
    def _file_mtime(path):
        try:
            return os.path.getmtime(path)
        except OSError:
            return None

    def _truncate_all(self):
        """保存前截断各兵种超出上限的物品（枪械18 / 防弹衣6 / 配件12）"""
        limits = (('gunInv', 18), ('armorInv', 6), ('attachInv', 12))
        truncated = False
        for _num, key in class_key_map(self.data):
            obj = self.data.get(key)
            if not isinstance(obj, dict):
                continue
            for lst_name, max_n in limits:
                lst = obj.get(lst_name)
                if isinstance(lst, list) and len(lst) > max_n:
                    del lst[max_n:]
                    truncated = True
        return truncated

    def _reload_current_class_view(self):
        """截断后重新加载当前兵种视图"""
        if self.cur_key is None:
            return
        obj = self.data.get(self.cur_key)
        self.basic.load(obj)
        self.gun.set_inv(obj.get('gunInv') if obj else None)
        self.armor.set_inv(obj.get('armorInv') if obj else None)
        self.attach.set_inv(obj.get('attachInv') if obj else None)

    def save_file(self):
        if self.data is None:
            messagebox.showinfo('提示', '请先打开存档')
            return
        self.apply_all()
        if self._truncate_all():
            self._reload_current_class_view()
        path = self.path
        if not path:
            return
        # 只有存档被游戏等外部修改过才提示覆盖，例行保存不打扰
        if os.path.exists(path) and self._file_mtime(path) != self._loaded_mtime:
            if not messagebox.askokcancel('文件已变更', '存档已被游戏更新过，仍要覆盖？'):
                return
        try:
            save_sol(path, self.data, self.name, self.enc)
            self._loaded_mtime = self._file_mtime(path)
            self.dirty = False
            self.status_var.set('已保存到 %s' % path)
        except Exception as e:
            messagebox.showerror('保存失败', str(e))

    def apply_all(self):
        """把当前所有表单内容写回数据（保存/切换前调用）"""
        if self.data is None or self.cur_key is None:
            return
        obj = self.data.get(self.cur_key)
        if obj is None:
            return
        self.basic.apply()
        self.gun.apply()
        self.armor.apply()
        self.attach.apply()
        self.dirty = True

    def _on_class_select(self, _evt):
        sel = self.class_list.curselection()
        if not sel:
            return
        self.apply_all()
        num, key = self.class_map[sel[0]]
        self.cur_key = key
        obj = self.data.get(key)
        self.basic.load(obj)
        self.gun.set_inv(obj.get('gunInv') if obj else None)
        self.armor.set_inv(obj.get('armorInv') if obj else None)
        self.attach.set_inv(obj.get('attachInv') if obj else None)

    def _on_tab_changed(self, _evt=None):
        """切换页签时更新左栏备注说明"""
        try:
            idx = self.nb.index(self.nb.select())
        except tk.TclError:
            idx = 0
        self.note_var.set(self.TAB_NOTES[idx] if 0 <= idx < len(self.TAB_NOTES) else '')

    def _id_tag(self, parent, key):
        """JSON 视图中枪械 id 的配色标签（主武器红/副武器蓝/特殊武器黄）"""
        if key == 'id' and isinstance(parent, dict) and parent.get('type') == 'gun':
            gid = parent.get('id', '')
            if gid in SPECIAL_GUNS:
                return 'special'
            if gid in SECONDARY_GUNS:
                return 'secondary'
            return 'primary'
        return None

    def _dump_json(self, obj, level, out, parent=None, key=None):
        """把数据渲染成 (文本, 配色标签) 段序列，字段按 ascii 排序"""
        pad = '  ' * level
        if isinstance(obj, dict):
            if not obj:
                out.append(('{}', None))
                return
            out.append(('{\n', None))
            items = sorted(obj.items())
            for i, (k, v) in enumerate(items):
                out.append((pad + '  ' + json.dumps(k, ensure_ascii=False) + ': ', None))
                self._dump_json(v, level + 1, out, obj, k)
                out.append((',\n' if i < len(items) - 1 else '\n', None))
            out.append((pad + '}', None))
        elif isinstance(obj, list):
            if not obj:
                out.append(('[]', None))
                return
            out.append(('[\n', None))
            for i, v in enumerate(obj):
                out.append((pad + '  ', None))
                self._dump_json(v, level + 1, out, None, None)
                out.append((',\n' if i < len(obj) - 1 else '\n', None))
            out.append((pad + ']', None))
        else:
            out.append((json.dumps(obj, ensure_ascii=False, default=str),
                        self._id_tag(parent, key)))

    def view_json(self):
        """用 json 查看当前存档结构（只读，枪械 id 按类别染色）"""
        if self.data is None:
            messagebox.showinfo('提示', '请先打开存档')
            return
        self.apply_all()
        win = tk.Toplevel(self)
        win.title('存档结构 (JSON)')
        win.geometry('640x640')
        txt = tk.Text(win, wrap='none')
        vsb = ttk.Scrollbar(win, orient='vertical', command=txt.yview)
        hsb = ttk.Scrollbar(win, orient='horizontal', command=txt.xview)
        txt.configure(yscrollcommand=vsb.set, xscrollcommand=hsb.set)
        txt.pack(fill='both', expand=True)
        vsb.pack(side='right', fill='y')
        hsb.pack(side='bottom', fill='x')
        txt.tag_configure('primary', foreground=C_PRIMARY)
        txt.tag_configure('secondary', foreground=C_SECONDARY)
        txt.tag_configure('special', foreground=C_GOLD)
        segs = []
        self._dump_json(dict(self.data), 0, segs)
        for text, tag in segs:
            txt.insert('end', text, tag if tag else ())
        txt.configure(state='disabled')


def main():
    app = EditorApp()
    app.mainloop()


if __name__ == '__main__':
    main()
