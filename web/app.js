/*
 * 战火英雄2 存档编辑器 · 网页版
 * 纯前端读写 .sol / .sfh2，所有数据只在本地浏览器内处理。
 */
(function () {
  'use strict';

  var AmfSol = window.AmfSol;
  var AmfInt = AmfSol && AmfSol.AmfInt;
  var Amf3Value = AmfSol && AmfSol.Amf3Value;
  var AmfByteArray = AmfSol && AmfSol.AmfByteArray;

  // ---------------------------------------------------------------- 已知数据

  // 30 个真实词条；未知词条仍会在原物品中保留并单独显示。
  var EFFECTS = [
    'acidChance', 'fireChance', 'iceChance', 'zapChance', 'explosive',
    'acidChance2', 'fireChance2', 'iceChance2', 'zapChance2',
    'accuracyMore', 'rangeMore', 'speedMore', 'clipMore', 'recoilMore',
    'critChance', 'critDmg', 'consumeLess', 'fleshMore', 'armorMore', 'damageMore',
    'accuracyLess', 'rangeLess', 'speedLess', 'clipLess', 'recoilLess',
    'consumeMore', 'fleshLess', 'armorLess', 'damageLess', 'jam'
  ];

  var BASE_GUN_IDS = [
    'Wand', 'Saber', 'Hammer', 'Sheep', 'Garbage',
    'M4A4', 'Type 95', 'Famas', 'XM8', 'Scar', 'AK 12', 'ARX 160', 'F2000',
    'AKS', 'UMP', 'G36', 'Bizon', 'RCP 90', 'PDW', 'The Patriot', 'ACR',
    'Thor', 'MP412', 'f357', 'Taurus 44', 'Raging Bull', 'Raging Judge', 'No Name', 'f500',
    'G11', 'G3', 'MK 14', 'Dragunov', 'Barrett', 'DSR1', 'L118A', 'Intervention',
    'Jackhammer', 'USAS 12', 'f1216', 'KSG', 'Neostead', 'R870', 'SPAS 12', 'Judgement',
    'MK 48', 'PKP', 'M60', 'IAR', 'LSW', 'AUG', 'Minigun', 'Cerberus',
    'RPG', 'Stinger', 'Javelin', 'Commando',
    'XM 25', 'EX 41', 'M32', 'Thumper',
    'Flamethrower', 'Cobra', 'Carbonite Gun', 'Gauss Rifle',
    'USP', 'Beretta Px4', 'M1911', 'P99', 'Five Seven', 'AMT', 'Kriss Kard',
    'Desert Eagle', 'Raffica', 'Glock 18', 'FMG9', 'MP9', 'PP2000',
    'Katana', 'Prod', 'Knife', 'First Blood', 'Wrench'
  ];
  var REMASTER_GUN_IDS = [
    'PM9', 'Skorpion', 'sMP412', 'sNo Name', 'sRaging Bull', 'sRaging Judge',
    'sTaurus 44', 'sThor', 'sf357', 'sf500', 'UZI', 'Vector', 'dDesert Eagle',
    'AWM', 'Extreme Gun', 'M4EX', 'MP5K', 'SKS'
  ];

  var BASE_ARMOR_IDS = ['Aerogel', 'Blast', 'Kevlar', 'Magnetic', 'Military', 'Oobleck',
    'Static', 'Superalloy', 'Titanium'];
  var REMASTER_ARMOR_IDS = ['Heavy Ammo', 'Heavy Armor', 'Heavy Explode', 'Heavy HP',
    'Heavy Power', 'Heavy R1', 'Heavy R2'];

  var BASE_ATTACH_SUFFIXES = {
    'Fire': [2, 5],
    'FireB': [8],
    'Ice': [2, 3],
    'IceB': [8],
    'Acid': [2],
    'AcidB': [8],
    'Zap': [2, 3],
    'ZapB': [8],
    'HP': [1, 3, 4, 6],
    'HPB': [7],
    'FMJ': [1, 3, 4, 6],
    'FMJB': [7],
    'Loudener': [1, 5],
    'Consume': [9],
    'Flux': [7, 8],
    'Heartbeat': [1, 4, 5, 6, 7, 8],
    'Mag': [1, 2, 4, 5, 6],
    'Grip': [2, 6],
    'HAMR': [1, 6],
    'Inject': [9],
    'Laser Sight': [1, 3, 4],
    'ACOG': [4],
    'Red Dot': [2, 6],
    'Silencer': [2, 3],
    'Thermal': [4],
    'Long Barrel': [5],
    'Locater': [7],
    'Hair Trigger': [3, 5],
    'Plate': [9],
    'Scope': [10]
  };
  var REMASTER_ATTACH_SUFFIXES = Object.assign({}, BASE_ATTACH_SUFFIXES, {
    'ACOG': [1, 4],
    'Acid': [2, 5],
    'AcidB': [7, 8],
    'FireB': [7, 8],
    'IceB': [7, 8],
    'ZapB': [7, 8],
    'FMJB': [7, 8],
    'HPB': [7, 8],
    'Long Barrel': [1, 2, 5],
    'Silencer': [1, 2, 3],
    'Flashlight': [1, 2],
    'Holographic': [1, 6]
  });

  var CLASS_NAMES = ['工程兵', '雇佣兵', '将军', '狙击手', '坦克'];

  var SECONDARY_GUNS = ['USP', 'Beretta Px4', 'M1911', 'P99', 'Five Seven', 'AMT',
    'Kriss Kard', 'Desert Eagle', 'Raffica', 'Glock 18', 'FMG9', 'MP9', 'PP2000',
    'Katana', 'Prod', 'Knife', 'First Blood', 'Wrench',
    'PM9', 'Skorpion', 'sMP412', 'sNo Name', 'sRaging Bull', 'sRaging Judge',
    'sTaurus 44', 'sThor', 'sf357', 'sf500'];
  var SPECIAL_GUNS = ['Wand', 'Saber', 'Hammer', 'Sheep', 'Garbage',
    'AWM', 'Extreme Gun', 'M4EX', 'MP5K', 'SKS'];

  // 枪械下拉分类排序：特殊(0) → 主武器(1) → 副武器(2)
  function gunCatOrder(g) {
    if (SPECIAL_GUNS.indexOf(g) >= 0) return 0;
    if (SECONDARY_GUNS.indexOf(g) >= 0) return 2;
    return 1;
  }

  function sortGunIds(ids) {
    return ids.slice().sort(function (a, b) {
      var d = gunCatOrder(a) - gunCatOrder(b);
      return d !== 0 ? d : ids.indexOf(a) - ids.indexOf(b);
    });
  }

  function makeAttachIds(rules) {
    var ids = [];
    Object.keys(rules).forEach(function (base) {
      rules[base].forEach(function (suffix) { ids.push(base + suffix); });
    });
    return ids;
  }

  var VERSION_DATA = {
    legacy: {
      label: '原版 / 西部苦力怕版',
      guns: BASE_GUN_IDS,
      gunsSorted: sortGunIds(BASE_GUN_IDS),
      armors: BASE_ARMOR_IDS,
      attachSuffixes: BASE_ATTACH_SUFFIXES,
      attachIds: makeAttachIds(BASE_ATTACH_SUFFIXES)
    },
    remaster: {
      label: '汉化重制版',
      guns: BASE_GUN_IDS.concat(REMASTER_GUN_IDS),
      gunsSorted: sortGunIds(BASE_GUN_IDS.concat(REMASTER_GUN_IDS)),
      armors: BASE_ARMOR_IDS.concat(REMASTER_ARMOR_IDS),
      attachSuffixes: REMASTER_ATTACH_SUFFIXES,
      attachIds: makeAttachIds(REMASTER_ATTACH_SUFFIXES)
    }
  };

  function versionData() {
    return VERSION_DATA[state.version];
  }

  var RARITY_VALUES = ['-2', '-1', '0', '1', '2', '3'];

  var COLORS = {
    primary: '#ff6b6b',
    secondary: '#64b5f6',
    gold: '#ffd54f',
    attach: '#ffa726',
    armor: '#b0bec5',
    brown: '#b08d75',
    cyan: '#4dd0e1',
    purple: '#ba68c8'
  };

  var EFFECT_RED = ['acidChance', 'fireChance', 'iceChance', 'zapChance', 'explosive'];
  var EFFECT_BLUE = ['acidChance2', 'fireChance2', 'iceChance2', 'zapChance2'];
  var EFFECT_PURPLE = ['consumeLess'];
  var EFFECT_GOLD = ['fleshMore', 'armorMore', 'damageMore'];
  var EFFECT_BROWN = ['accuracyLess', 'rangeLess', 'speedLess', 'clipLess',
    'recoilLess', 'consumeMore', 'fleshLess', 'armorLess', 'damageLess', 'jam'];

  function effectColor(name) {
    if (EFFECT_RED.indexOf(name) >= 0) return COLORS.primary;
    if (EFFECT_BLUE.indexOf(name) >= 0) return COLORS.secondary;
    if (EFFECT_PURPLE.indexOf(name) >= 0) return COLORS.purple;
    if (EFFECT_GOLD.indexOf(name) >= 0) return COLORS.gold;
    if (EFFECT_BROWN.indexOf(name) >= 0) return COLORS.brown;
    return null;
  }

  function rarityColor(value) {
    var n = Number(value);
    switch (n) {
      case -2: return COLORS.brown;
      case -1: return COLORS.primary;
      case 0: return null;
      case 1: return COLORS.cyan;
      case 2: return COLORS.purple;
      case 3: return COLORS.gold;
      default: return null;
    }
  }

  function gunColor(id) {
    if (SPECIAL_GUNS.indexOf(id) >= 0) return COLORS.gold;
    if (SECONDARY_GUNS.indexOf(id) >= 0) return COLORS.secondary;
    return COLORS.primary;
  }

  var LIMITS = { gun: 18, armor: 6, attach: 12 };

  var TAB_NOTES = {
    basic: '改前先备份存档；改完点「保存」才会写盘。',
    gun: '伤害 / 射程 / 开火间隔 / 后坐力 / 价值均为倍率，不是绝对值！',
    armor: '护甲值 / 价值均为倍率，不是绝对值！',
    attach: '后缀数字 = 适用枪械类型，下拉已自动限制合法组合。'
  };

  var GUN_FIELDS = [
    { key: 'id', label: '枪名', kind: 'gun' },
    { key: 'rarity', label: '品质', kind: 'rarity' },
    { key: 'level', label: '等级', kind: 'int' },
    { key: 'modDmg', label: '伤害（倍率）', kind: 'num' },
    { key: 'modRange', label: '射程（倍率）', kind: 'num' },
    { key: 'modDelay', label: '开火间隔（倍率）', kind: 'num' },
    { key: 'modRecoil', label: '后坐力（倍率）', kind: 'num' },
    { key: 'modCost', label: '价值（倍率）', kind: 'num' }
  ];

  var ARMOR_FIELDS = [
    { key: 'id', label: '护甲名', kind: 'armor' },
    { key: 'rarity', label: '品质', kind: 'rarity' },
    { key: 'level', label: '等级', kind: 'int' },
    { key: 'modArmor', label: '护甲值（倍率）', kind: 'num' },
    { key: 'modCost', label: '价值（倍率）', kind: 'num' }
  ];

  var ATTACH_FIELDS_LEGACY = [
    { key: 'id', label: '配件名', kind: 'attach' },
    { key: 'rarity', label: '品质', kind: 'rarity' },
    { key: 'level', label: '等级', kind: 'int' },
    { key: 'modValue1', label: '增益1', kind: 'num' },
    { key: 'modValue2', label: '增益2', kind: 'num' },
    { key: 'modValue3', label: '负面效果减小倍率', kind: 'num' },
    { key: 'modCost', label: '价值（倍率）', kind: 'num' }
  ];
  var ATTACH_FIELDS_REMASTER = [
    { key: 'id', label: '配件名', kind: 'attach' },
    { key: 'rarity', label: '品质', kind: 'rarity' },
    { key: 'level', label: '等级', kind: 'int' },
    { key: 'modValue1', label: '增益1', kind: 'num' },
    { key: 'modValue2', label: '增益2', kind: 'num' },
    { key: 'modValue3', label: '增益3', kind: 'num' },
    { key: 'modValue4', label: '负面效果减小倍率', kind: 'num' },
    { key: 'modCost', label: '价值（倍率）', kind: 'num' }
  ];

  var PANEL_CONFIGS = {
    gun: {
      title: '枪械',
      invKey: 'gunInv',
      fields: GUN_FIELDS,
      limit: LIMITS.gun,
      defaults: {
        type: 'gun', effects: [], id: 'Wand', rarity: 3, level: 1,
        modDmg: 32, modRange: 4, modDelay: 0.1, modRecoil: 0.1, modCost: 10
      }
    },
    armor: {
      title: '防弹衣',
      invKey: 'armorInv',
      fields: ARMOR_FIELDS,
      limit: LIMITS.armor,
      defaults: {
        type: 'armor', effects: null, id: 'Kevlar', rarity: 0, level: 1,
        modArmor: 1.0, modCost: 1.0
      }
    },
    attach: {
      title: '配件',
      invKey: 'attachInv',
      fields: ATTACH_FIELDS_LEGACY,
      limit: LIMITS.attach,
      attach: true,
      defaults: {
        type: 'attach', effects: null, id: 'Zap2', rarity: 0, level: 1,
        modValue1: 1.0, modValue2: 1.0, modValue3: 1.0, modCost: 1.0
      }
    }
  };

  var BASIC_FIELDS = [
    { key: 'level', label: '等级' },
    { key: 'exp', label: '经验' },
    { key: 'funds', label: '金钱' },
    { key: 'camo', label: '当前迷彩', max: 20 },
    { key: 'unlockCamo', label: '已解锁迷彩', max: 20 },
    { key: 'head', label: '头盔' },
    { key: 'body', label: '防弹服' },
    { key: 'armor', label: '护甲' },
    { key: 'primary', label: '主武器槽' },
    { key: 'secondary', label: '副武器槽' },
    { key: 'primaryAttach', label: '主配件槽' }
  ];

  // ---------------------------------------------------------------- 状态

  var state = {
    parsed: null,
    fileName: '',
    fileHandle: null,
    dirty: false,
    version: 'legacy',
    classKey: null,
    classMap: [],
    classButtons: {}
  };

  var els = {};
  var basicPanel = null;
  var itemPanels = {};

  // ---------------------------------------------------------------- 启动

  document.addEventListener('DOMContentLoaded', function () {
    if (!AmfSol) {
      document.getElementById('statusText').textContent = 'amf.js 加载失败';
      document.getElementById('statusText').className = 'msg err';
      return;
    }

    els.empty = document.getElementById('empty');
    els.dropZone = document.getElementById('dropZone');
    els.workspace = document.getElementById('workspace');
    els.versionSelect = document.getElementById('versionSelect');
    els.classList = document.getElementById('classList');
    els.fileInfo = document.getElementById('fileInfo');
    els.tabs = document.getElementById('tabs');
    els.note = document.getElementById('note');
    els.statusText = document.getElementById('statusText');
    els.dirtyFlag = document.getElementById('dirtyFlag');
    els.openBtn = document.getElementById('openBtn');
    els.saveBtn = document.getElementById('saveBtn');
    els.downloadBtn = document.getElementById('downloadBtn');
    els.jsonBtn = document.getElementById('jsonBtn');
    els.fileInput = document.getElementById('fileInput');
    els.modal = document.getElementById('modal');
    els.modalBody = document.getElementById('modalBody');
    els.modalClose = document.getElementById('modalClose');

    basicPanel = createBasicPanel();
    createItemPanels();

    bindEvents();
    switchTab('basic');
  });

  function createItemPanels() {
    itemPanels = {};
    itemPanels.gun = createItemPanel('gun', PANEL_CONFIGS.gun);
    itemPanels.armor = createItemPanel('armor', PANEL_CONFIGS.armor);
    itemPanels.attach = createItemPanel('attach', PANEL_CONFIGS.attach);
  }

  function bindEvents() {
    els.openBtn.addEventListener('click', openFile);
    els.dropZone.addEventListener('click', openFile);
    els.fileInput.addEventListener('change', function () {
      var f = els.fileInput.files && els.fileInput.files[0];
      if (f) readAndLoad(f, null);
    });

    ['dragenter', 'dragover'].forEach(function (evt) {
      els.dropZone.addEventListener(evt, function (e) {
        e.preventDefault();
        els.dropZone.classList.add('over');
      });
    });
    ['dragleave', 'drop'].forEach(function (evt) {
      els.dropZone.addEventListener(evt, function (e) {
        e.preventDefault();
        els.dropZone.classList.remove('over');
      });
    });
    els.dropZone.addEventListener('drop', function (e) {
      var f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (f) readAndLoad(f, null);
    });

    els.saveBtn.addEventListener('click', saveFile);
    els.downloadBtn.addEventListener('click', downloadCopy);
    els.jsonBtn.addEventListener('click', showJson);
    els.versionSelect.addEventListener('change', function () {
      setVersion(els.versionSelect.value, true);
    });

    els.tabs.addEventListener('click', function (e) {
      var btn = e.target.closest('.tab');
      if (btn && btn.dataset.tab) switchTab(btn.dataset.tab);
    });

    els.modalClose.addEventListener('click', function () { els.modal.hidden = true; });
    els.modal.addEventListener('click', function (e) {
      if (e.target === els.modal) els.modal.hidden = true;
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') els.modal.hidden = true;
    });

    window.addEventListener('beforeunload', function (e) {
      if (state.dirty) {
        e.preventDefault();
        e.returnValue = '';
      }
    });
  }

  // ---------------------------------------------------------------- 打开 / 读取

  async function openFile() {
    if (window.showOpenFilePicker) {
      try {
        var handles = await window.showOpenFilePicker({
          multiple: false,
          types: [{
            description: '战火英雄2 存档',
            accept: { 'application/octet-stream': ['.sol', '.sfh2'] }
          }]
        });
        var file = await handles[0].getFile();
        await readAndLoad(file, handles[0]);
        return;
      } catch (err) {
        if (err && err.name === 'AbortError') return;
        // 浏览器不支持或权限受限时回退到普通文件选择框
      }
    }
    els.fileInput.value = '';
    els.fileInput.click();
  }

  async function readAndLoad(file, handle) {
    if (state.dirty && !window.confirm('当前修改尚未保存，继续打开将丢失。确定继续？')) {
      return;
    }
    var buf;
    try {
      buf = await file.arrayBuffer();
    } catch (err) {
      setStatus('读取文件失败：' + errMsg(err), 'err');
      return;
    }
    loadBytes(new Uint8Array(buf), file.name, handle);
  }

  function loadBytes(bytes, name, handle) {
    var parsed;
    try {
      parsed = AmfSol.parseAuto(bytes);
    } catch (err) {
      setStatus('解析失败：' + errMsg(err), 'err');
      return;
    }

    state.parsed = parsed;
    state.fileName = name || '';
    state.fileHandle = handle || null;
    state.dirty = false;
    state.classMap = buildClassMap(parsed);
    state.classKey = null;
    setVersion(detectVersion(parsed, state.classMap), false);

    els.empty.hidden = true;
    els.workspace.hidden = false;
    els.dirtyFlag.hidden = true;

    renderFileInfo();
    renderClassList();
    updateButtons();

    if (state.classMap.length) {
      selectClass(state.classMap[0].key);
      var warning = compatibilityMessage();
      setStatus('已加载 ' + state.fileName + '（' +
        (parsed.kind === 'amf3' ? '.sfh2' : '.sol') + ' / ' +
        (parsed.encoding === AmfSol.AMF3 ? 'AMF3' : 'AMF0') + '，' +
        state.classMap.length + ' 个兵种）' + (warning ? '；' + warning : ''),
      warning ? 'warn' : 'ok');
    } else {
      state.classKey = null;
      basicPanel.load(null);
      itemPanels.gun.setInv(null);
      itemPanels.armor.setInv(null);
      itemPanels.attach.setInv(null);
      setStatus('该存档没有 classSaves1~5 数据，无法编辑兵种。', 'warn');
    }
  }

  function buildClassMap(parsed) {
    var map = [];
    for (var i = 1; i <= 5; i++) {
      var key = 'classSaves' + i;
      if (parsed.entries.has(key)) {
        map.push({ num: i, key: key });
      } else if (i === 5 && parsed.entries.has('claes5')) {
        map.push({ num: 5, key: 'claes5' });
      }
    }
    return map;
  }

  function setVersion(version, manual) {
    if (!VERSION_DATA[version]) return;
    state.version = version;
    els.versionSelect.value = version;
    PANEL_CONFIGS.attach.fields = version === 'remaster'
      ? ATTACH_FIELDS_REMASTER : ATTACH_FIELDS_LEGACY;
    TAB_NOTES.attach = version === 'remaster'
      ? '重制版配件使用 modValue1～4；modValue4 是负面效果减小倍率。'
      : '原版 / 西部配件使用 modValue1～3；modValue3 是负面效果减小倍率。';
    createItemPanels();
    reloadCurrentClassView();
    var activeTab = els.tabs.querySelector('.tab.active');
    if (activeTab) switchTab(activeTab.dataset.tab);

    if (manual) {
      if (state.parsed) renderFileInfo();
      var warning = compatibilityMessage();
      setStatus('已切换到' + VERSION_DATA[version].label +
        '；现有物品未改写。' + (warning ? ' ' + warning + '。' : ''),
      warning ? 'warn' : '');
    }
  }

  function eachSavedItem(parsed, classMap, fn) {
    var inventories = [['gun', 'gunInv'], ['armor', 'armorInv'], ['attach', 'attachInv']];
    classMap.forEach(function (entry) {
      var obj = unwrap(parsed.entries.get(entry.key));
      if (!obj) return;
      inventories.forEach(function (pair) {
        var list = unwrap(obj[pair[1]]);
        if (!Array.isArray(list)) return;
        list.forEach(function (rawItem) {
          var item = unwrap(rawItem);
          if (item && typeof item === 'object') fn(pair[0], item);
        });
      });
    });
  }

  function detectVersion(parsed, classMap) {
    var remaster = false;
    eachSavedItem(parsed, classMap, function (kind, item) {
      if (remaster) return;
      var id = item.id == null ? '' : String(item.id);
      if (kind === 'gun' && REMASTER_GUN_IDS.indexOf(id) >= 0) remaster = true;
      if (kind === 'armor' && REMASTER_ARMOR_IDS.indexOf(id) >= 0) remaster = true;
      if (kind === 'attach') {
        if (Object.prototype.hasOwnProperty.call(item, 'modValue4')) remaster = true;
        if (VERSION_DATA.legacy.attachIds.indexOf(id) < 0 &&
            VERSION_DATA.remaster.attachIds.indexOf(id) >= 0) remaster = true;
      }
    });
    return remaster ? 'remaster' : 'legacy';
  }

  function compatibilityMessage() {
    if (!state.parsed) return '';
    var data = versionData();
    var badIds = 0;
    var missingValue4 = 0;
    var unexpectedValue4 = 0;
    eachSavedItem(state.parsed, state.classMap, function (kind, item) {
      var id = item.id == null ? '' : String(item.id);
      var validIds = kind === 'gun' ? data.guns
        : (kind === 'armor' ? data.armors : data.attachIds);
      if (validIds.indexOf(id) < 0) badIds++;
      if (kind === 'attach') {
        var hasValue4 = Object.prototype.hasOwnProperty.call(item, 'modValue4');
        if (state.version === 'remaster' && !hasValue4) missingValue4++;
        if (state.version === 'legacy' && hasValue4) unexpectedValue4++;
      }
    });
    var parts = [];
    if (badIds) parts.push(badIds + ' 个物品 ID 当前版本不可用');
    if (missingValue4) parts.push(missingValue4 + ' 个配件缺少 modValue4');
    if (unexpectedValue4) parts.push(unexpectedValue4 + ' 个配件带有重制版 modValue4');
    return parts.length ? parts.join('，') + '，均已原样保留' : '';
  }

  function renderFileInfo() {
    var p = state.parsed;
    var rows = [
      ['文件', state.fileName || '(未命名)'],
      ['格式', p.kind === 'amf3' ? '裸 AMF3（.sfh2）' : 'Flash SharedObject（.sol）'],
      ['SOL 名', p.kind === 'amf3' ? '(无)' : (p.name || '(空)')],
      ['编码', p.encoding === AmfSol.AMF3 ? 'AMF3' : 'AMF0'],
      ['游戏版本', VERSION_DATA[state.version].label],
      ['大小', p.bytes.length + ' 字节'],
      ['兵种', state.classMap.length + ' 个']
    ];
    els.fileInfo.innerHTML = rows.map(function (r) {
      return '<div><div class="k">' + escapeHtml(r[0]) + '</div><div class="v">' +
        escapeHtml(String(r[1])) + '</div></div>';
    }).join('');
  }

  function renderClassList() {
    els.classList.innerHTML = '';
    state.classButtons = {};
    if (!state.classMap.length) {
      els.classList.innerHTML = '<div class="muted" style="font-size:12.5px">无兵种数据</div>';
      return;
    }
    state.classMap.forEach(function (entry) {
      var btn = document.createElement('button');
      btn.className = 'class-btn';
      btn.textContent = CLASS_NAMES[entry.num - 1] || ('兵种 ' + entry.num);
      btn.addEventListener('click', function () { selectClass(entry.key); });
      els.classList.appendChild(btn);
      state.classButtons[entry.key] = btn;
    });
  }

  function selectClass(key) {
    if (!state.parsed) return;
    commitAll();
    state.classKey = key;

    Object.keys(state.classButtons).forEach(function (k) {
      state.classButtons[k].classList.toggle('active', k === key);
    });

    var obj = unwrap(state.parsed.entries.get(key));
    basicPanel.load(obj);
    itemPanels.gun.setInv(getInv(obj, 'gunInv'));
    itemPanels.armor.setInv(getInv(obj, 'armorInv'));
    itemPanels.attach.setInv(getInv(obj, 'attachInv'));
  }

  function getInv(obj, key) {
    if (!obj || !Object.prototype.hasOwnProperty.call(obj, key)) return null;
    var v = unwrap(obj[key]);
    return Array.isArray(v) ? v : null;
  }

  function reloadCurrentClassView() {
    if (!state.classKey) return;
    var obj = unwrap(state.parsed.entries.get(state.classKey));
    basicPanel.load(obj);
    itemPanels.gun.setInv(getInv(obj, 'gunInv'));
    itemPanels.armor.setInv(getInv(obj, 'armorInv'));
    itemPanels.attach.setInv(getInv(obj, 'attachInv'));
  }

  function updateButtons() {
    var has = !!state.parsed;
    els.saveBtn.disabled = !has;
    els.downloadBtn.disabled = !has;
    els.jsonBtn.disabled = !has;
    els.saveBtn.textContent = state.fileHandle ? '保存到原文件' : '保存并下载';
    els.saveBtn.title = state.fileHandle
      ? '直接把修改写回打开的原文件'
      : '浏览器将生成修改后的存档并下载，用它替换原文件';
  }

  // ---------------------------------------------------------------- 基础属性面板

  function createBasicPanel() {
    var root = document.getElementById('panel-basic');
    root.innerHTML = '';

    var card = el('div', 'card');
    card.appendChild(el('h2', 'card-title', '兵种基础属性'));

    var grid = el('div', 'basic-grid');
    var inputs = {};

    BASIC_FIELDS.forEach(function (f) {
      var row = el('div', 'field');
      row.appendChild(el('label', null, f.label));
      var input = document.createElement('input');
      input.type = 'number';
      input.step = '1';
      input.disabled = true;
      input.addEventListener('input', function () {
        if (!panel.obj) return;
        var val = input.value;
        if (val === '') return;
        var n = Number(val);
        if (!isFinite(n)) return;
        if (f.max !== undefined && n > f.max) {
          n = f.max;
          input.value = String(f.max);
        }
        panel.obj[f.key] = coerceNumber(panel.obj[f.key], 'int', String(n));
        markDirty();
      });
      row.appendChild(input);
      grid.appendChild(row);
      inputs[f.key] = input;
    });

    card.appendChild(grid);

    var skillRow = el('div', 'field');
    skillRow.style.marginTop = '12px';
    skillRow.appendChild(el('label', null, '技能'));
    var skillInput = document.createElement('input');
    skillInput.type = 'text';
    skillInput.placeholder = 'none';
    skillInput.disabled = true;
    skillInput.addEventListener('input', function () {
      if (!panel.obj) return;
      panel.obj.skill = skillInput.value.trim() || 'none';
      markDirty();
    });
    skillRow.appendChild(skillInput);

    var streakRow = el('div', 'field');
    streakRow.style.marginTop = '8px';
    streakRow.appendChild(el('label', null, '连杀奖励'));
    var streakInput = document.createElement('input');
    streakInput.type = 'text';
    streakInput.placeholder = 'none';
    streakInput.disabled = true;
    streakInput.addEventListener('input', function () {
      if (!panel.obj) return;
      panel.obj.streak = streakInput.value.trim() || 'none';
      markDirty();
    });
    streakRow.appendChild(streakInput);

    var extra = el('div', 'basic-grid');
    extra.style.marginTop = '10px';
    extra.appendChild(skillRow);
    extra.appendChild(streakRow);
    card.appendChild(extra);

    var hint = el('div', 'eff-hint', '迷彩上限 20；技能 / 连杀奖励留空会写回 none。');
    card.appendChild(hint);
    root.appendChild(card);

    var panel = {
      obj: null,
      load: function (obj) {
        panel.obj = obj || null;
        BASIC_FIELDS.forEach(function (f) {
          inputs[f.key].value = obj ? displayNum(obj[f.key]) : '';
          inputs[f.key].disabled = !obj;
        });
        skillInput.value = obj ? String(obj.skill == null ? '' : obj.skill) : '';
        streakInput.value = obj ? String(obj.streak == null ? '' : obj.streak) : '';
        skillInput.disabled = !obj;
        streakInput.disabled = !obj;
      },
      commit: function () {
        if (!panel.obj) return;
        BASIC_FIELDS.forEach(function (f) {
          var input = inputs[f.key];
          var raw = input.value;
          if (raw === '' || !isFinite(Number(raw))) return;
          var n = Number(raw);
          if (f.max !== undefined && n > f.max) n = f.max;
          panel.obj[f.key] = coerceNumber(panel.obj[f.key], 'int', String(n));
        });
        panel.obj.skill = skillInput.value.trim() || 'none';
        panel.obj.streak = streakInput.value.trim() || 'none';
      }
    };
    return panel;
  }

  // ---------------------------------------------------------------- 物品面板

  function createItemPanel(kind, cfg) {
    var root = document.getElementById('panel-' + kind);
    root.innerHTML = '';

    var tableCard = el('div', 'card');
    var tools = el('div', 'table-tools');
    var addBtn = el('button', null, '添加');
    var delBtn = el('button', null, '删除选中');
    var upBtn = el('button', null, '上移');
    var downBtn = el('button', null, '下移');
    var spacer = el('span', 'spacer');
    var hint = el('span', 'limit-hint',
      '品质: -2 深棕 / -1 红 / 0 普通 / 1 青 / 2 蓝紫 / 3 金色 · 上限 ' + cfg.limit + ' 条');
    tools.appendChild(addBtn);
    tools.appendChild(delBtn);
    tools.appendChild(upBtn);
    tools.appendChild(downBtn);
    tools.appendChild(spacer);
    tools.appendChild(hint);
    tableCard.appendChild(tools);

    var tableWrap = el('div', 'table-wrap');
    var table = document.createElement('table');
    table.className = 'inv-table';
    var thead = document.createElement('thead');
    var headRow = document.createElement('tr');
    headRow.appendChild(el('th', null, '#'));
    cfg.fields.forEach(function (f) {
      headRow.appendChild(el('th', null, f.label));
    });
    thead.appendChild(headRow);
    var tbody = document.createElement('tbody');
    table.appendChild(thead);
    table.appendChild(tbody);
    tableWrap.appendChild(table);
    tableCard.appendChild(tableWrap);
    root.appendChild(tableCard);

    var body = el('div', 'item-body');

    var formCard = el('div', 'card');
    formCard.appendChild(el('h2', 'card-title', '编辑选中物品'));
    var formRows = el('div', 'form-rows');
    var ctrls = {};
    var baseCombo = null;
    var suffixSelect = null;

    cfg.fields.forEach(function (f) {
      var row = el('div', 'field');
      row.appendChild(el('label', null, f.label));

      if (f.kind === 'attach') {
        var wrap = el('div', 'combo');
        wrap.style.display = 'flex';
        wrap.style.gap = '6px';
        baseCombo = createCombo({
          editable: true,
          placeholder: '基础名',
          getOptions: function () {
            return Object.keys(versionData().attachSuffixes)
              .map(function (b) { return { value: b, color: COLORS.attach }; });
          },
          onChange: function () { onBaseChange(); }
        });
        baseCombo.el.style.flex = '1';
        suffixSelect = document.createElement('select');
        suffixSelect.style.flex = '0 0 64px';
        suffixSelect.addEventListener('change', function () {
          if (model.loading) return;
          composeAttach();
        });
        wrap.appendChild(baseCombo.el);
        wrap.appendChild(suffixSelect);
        row.appendChild(wrap);
        ctrls.id = { base: baseCombo, suffix: suffixSelect };
      } else if (f.kind === 'rarity') {
        var combo = createCombo({
          editable: false,
          getOptions: function () { return rarityOptionsFor(model); },
          onChange: function (value) {
            if (model.loading || !model.cur) return;
            var n = Number(value);
            if (!isFinite(n)) return;
            model.cur.rarity = coerceNumber(model.cur.rarity, 'rarity', value);
            combo.setColor(rarityColor(n) || '');
            updateRow(model.selected);
            markDirty();
          }
        });
        row.appendChild(combo.el);
        ctrls[f.key] = combo;
      } else if (f.kind === 'gun' || f.kind === 'armor') {
        var textCombo = createCombo({
          editable: true,
          getOptions: f.kind === 'gun' ? gunOptions : armorOptions,
          onChange: function (value) {
            if (model.loading || !model.cur) return;
            var v = value.trim();
            model.cur[f.key] = v;
            textCombo.setColor(f.kind === 'gun' ? gunColor(v) : COLORS.armor);
            updateRow(model.selected);
            markDirty();
          }
        });
        row.appendChild(textCombo.el);
        ctrls[f.key] = textCombo;
      } else {
        var input = document.createElement('input');
        input.type = 'number';
        input.step = f.kind === 'int' ? '1' : 'any';
        input.disabled = true;
        input.addEventListener('input', function () {
          if (model.loading || !model.cur) return;
          var raw = input.value;
          if (raw === '' || !isFinite(Number(raw))) return;
          model.cur[f.key] = coerceNumber(model.cur[f.key], f.kind, raw);
          updateRow(model.selected);
          markDirty();
        });
        row.appendChild(input);
        ctrls[f.key] = { input: input };
      }
      formRows.appendChild(row);
    });

    formCard.appendChild(formRows);
    body.appendChild(formCard);

    var effCard = el('div', 'card');
    effCard.appendChild(el('h2', 'card-title', '附魔词条（按类型设置数量，0 = 不含）'));
    var effGrid = el('div', 'eff-grid');
    var effInputs = {};
    var extraCells = [];

    EFFECTS.forEach(function (name) {
      var cell = makeEffCell(name, effectColor(name), '0');
      effInputs[name] = cell.input;
      cell.input.addEventListener('input', onEffectInput);
      effGrid.appendChild(cell.el);
    });
    effCard.appendChild(effGrid);
    effCard.appendChild(el('div', 'eff-hint',
      '数量 = 该词条的重复次数，0 表示不包含；强度由游戏自动计算。存档中的未知词条会保留并显示在最后。'));
    body.appendChild(effCard);
    root.appendChild(body);

    var model = {
      inv: null,
      cur: null,
      selected: -1,
      wasNull: false,
      loading: false
    };

    addBtn.addEventListener('click', onAdd);
    delBtn.addEventListener('click', onDelete);
    upBtn.addEventListener('click', function () { moveItem(-1); });
    downBtn.addEventListener('click', function () { moveItem(1); });
    tbody.addEventListener('click', function (e) {
      var tr = e.target.closest('tr[data-index]');
      if (!tr || !model.inv) return;
      selectItem(Number(tr.dataset.index));
    });

    function refresh() {
      tbody.innerHTML = '';
      if (!model.inv) {
        var tr = document.createElement('tr');
        tr.className = 'placeholder';
        var td = document.createElement('td');
        td.colSpan = cfg.fields.length + 1;
        td.textContent = '当前兵种没有这项数据';
        tr.appendChild(td);
        tbody.appendChild(tr);
      } else if (!model.inv.length) {
        var tr2 = document.createElement('tr');
        tr2.className = 'placeholder';
        var td2 = document.createElement('td');
        td2.colSpan = cfg.fields.length + 1;
        td2.textContent = '暂无物品，点「添加」新建一条';
        tr2.appendChild(td2);
        tbody.appendChild(tr2);
      } else {
        model.inv.forEach(function (item, i) {
          var tr = document.createElement('tr');
          tr.dataset.index = String(i);
          if (i === model.selected) tr.className = 'sel';
          tr.appendChild(el('td', 'idx', String(i + 1)));
          cfg.fields.forEach(function (f) {
            var td = document.createElement('td');
            setCellText(td, item, f);
            tr.appendChild(td);
          });
          tbody.appendChild(tr);
        });
      }
      updateTools();
    }

    function setCellText(td, item, f) {
      td.textContent = displayField(item, f);
      var color = null;
      if (f.kind === 'gun') color = gunColor(String(item[f.key] == null ? '' : item[f.key]));
      else if (f.kind === 'armor') color = COLORS.armor;
      else if (f.kind === 'rarity') color = rarityColor(rarityNum(item[f.key]));
      td.style.color = color || '';
    }

    function updateRow(index) {
      if (!model.inv || index < 0) return;
      var tr = tbody.querySelector('tr[data-index="' + index + '"]');
      if (!tr || !model.inv[index]) return;
      cfg.fields.forEach(function (f, j) {
        var td = tr.children[j + 1];
        if (td) setCellText(td, model.inv[index], f);
      });
    }

    function highlight() {
      Array.prototype.forEach.call(tbody.querySelectorAll('tr[data-index]'), function (tr) {
        tr.classList.toggle('sel', Number(tr.dataset.index) === model.selected);
      });
    }

    function updateTools() {
      var len = model.inv ? model.inv.length : 0;
      addBtn.disabled = !model.inv || len >= cfg.limit;
      delBtn.disabled = model.selected < 0;
      upBtn.disabled = model.selected <= 0;
      downBtn.disabled = model.selected < 0 || model.selected >= len - 1;
      addBtn.title = !model.inv ? '当前兵种没有这项数据'
        : (len >= cfg.limit ? '已达上限 ' + cfg.limit + ' 条' : '');
    }

    function clearForm() {
      model.loading = true;
      cfg.fields.forEach(function (f) {
        if (f.kind === 'attach') {
          baseCombo.setValue('');
          refreshSuffixOptions('', '', true);
        } else if (f.kind === 'rarity') {
          ctrls[f.key].setValue('');
          ctrls[f.key].setColor('');
        } else if (f.kind === 'gun' || f.kind === 'armor') {
          ctrls[f.key].setValue('');
          ctrls[f.key].setColor('');
        } else {
          ctrls[f.key].input.value = '';
          ctrls[f.key].input.disabled = true;
        }
      });
      EFFECTS.forEach(function (name) { effInputs[name].value = '0'; });
      clearExtras();
      model.loading = false;
      model.wasNull = false;
    }

    function selectItem(i) {
      if (!model.inv || i < 0 || i >= model.inv.length) return;
      model.selected = i;
      model.cur = model.inv[i];
      model.wasNull = model.cur.effects === null;
      model.loading = true;

      cfg.fields.forEach(function (f) {
        var v = model.cur[f.key];
        if (f.kind === 'attach') {
          loadAttachId(v == null ? '' : String(v));
        } else if (f.kind === 'rarity') {
          ctrls[f.key].setValue(String(rarityNum(v)));
          ctrls[f.key].setColor(rarityColor(rarityNum(v)) || '');
        } else if (f.kind === 'gun') {
          var gid = v == null ? '' : String(v);
          ctrls[f.key].setValue(gid);
          ctrls[f.key].setColor(gunColor(gid));
        } else if (f.kind === 'armor') {
          ctrls[f.key].setValue(v == null ? '' : String(v));
          ctrls[f.key].setColor(COLORS.armor);
        } else {
          ctrls[f.key].input.value = displayNum(v);
          ctrls[f.key].input.disabled = false;
        }
      });
      renderEffects(model.cur);
      model.loading = false;
      highlight();
      updateTools();
    }

    function loadAttachId(aid) {
      var m = /(\d+)\s*$/.exec(aid);
      var base = m ? aid.slice(0, m.index) : aid;
      var suffix = m ? m[1] : '';
      baseCombo.setValue(base);
      baseCombo.setColor(COLORS.attach);
      refreshSuffixOptions(base, suffix, true);
    }

    function refreshSuffixOptions(base, current, preserveInvalid) {
      var allowed = attachSuffixes(base).map(String);
      var values = allowed.slice();
      if (preserveInvalid && current && values.indexOf(current) < 0) {
        values.push(current);
      }
      suffixSelect.innerHTML = '';
      values.forEach(function (v) {
        var opt = document.createElement('option');
        opt.value = v;
        opt.textContent = v;
        suffixSelect.appendChild(opt);
      });
      if (current && values.indexOf(current) >= 0) {
        suffixSelect.value = current;
      } else if (allowed.length) {
        suffixSelect.value = allowed[0];
      } else {
        suffixSelect.value = '';
      }
    }

    function onBaseChange() {
      if (model.loading || !model.cur) return;
      var b = baseCombo.getValue().trim();
      refreshSuffixOptions(b, null, false);
      composeAttach();
    }

    function composeAttach() {
      if (model.loading || !model.cur) return;
      var b = baseCombo.getValue().trim();
      var s = suffixSelect.value;
      var id = (b && s) ? b + s : '';
      model.cur.id = id;
      baseCombo.setColor(COLORS.attach);
      updateRow(model.selected);
      markDirty();
    }

    function makeEffCell(name, color, value) {
      var cell = el('div', 'eff-cell');
      var label = el('label', null, name);
      if (color) label.style.color = color;
      var input = document.createElement('input');
      input.type = 'number';
      input.min = '0';
      input.max = '999';
      input.step = '1';
      input.value = value;
      cell.appendChild(label);
      cell.appendChild(input);
      return { el: cell, input: input };
    }

    function clearExtras() {
      extraCells.forEach(function (cell) { cell.el.remove(); });
      extraCells = [];
    }

    function renderEffects(item) {
      var counts = {};
      var effects = item && Array.isArray(item.effects) ? item.effects : [];
      effects.forEach(function (name) {
        var key = String(name);
        counts[key] = (counts[key] || 0) + 1;
      });
      EFFECTS.forEach(function (name) {
        effInputs[name].value = String(counts[name] || 0);
      });
      clearExtras();
      var known = {};
      EFFECTS.forEach(function (name) { known[name] = true; });
      Object.keys(counts).filter(function (name) { return !known[name]; })
        .sort().forEach(function (name) {
          var cell = makeEffCell(name, COLORS.brown, String(counts[name]));
          cell.input.addEventListener('input', onEffectInput);
          effGrid.appendChild(cell.el);
          extraCells.push(cell);
        });
    }

    function collectEffects() {
      var out = [];
      EFFECTS.forEach(function (name) {
        var n = clampCount(effInputs[name].value);
        for (var i = 0; i < n; i++) out.push(name);
      });
      extraCells.forEach(function (cell) {
        var name = cell.el.querySelector('label').textContent;
        var n = clampCount(cell.input.value);
        for (var i = 0; i < n; i++) out.push(name);
      });
      return out;
    }

    function onEffectInput() {
      if (model.loading || !model.cur) return;
      var arr = collectEffects();
      model.cur.effects = (arr.length === 0 && model.wasNull) ? null : arr;
      markDirty();
    }

    function onAdd() {
      if (!model.inv) return;
      if (model.inv.length >= cfg.limit) {
        setStatus('该列表最多 ' + cfg.limit + ' 条，不能继续添加。', 'warn');
        return;
      }
      model.inv.push(makeNewItem(cfg));
      model.selected = model.inv.length - 1;
      model.cur = null;
      refresh();
      selectItem(model.selected);
      markDirty();
    }

    function onDelete() {
      if (!model.inv || model.selected < 0) return;
      var idx = model.selected;
      model.inv.splice(idx, 1);
      model.cur = null;
      if (model.inv.length) {
        model.selected = Math.min(idx, model.inv.length - 1);
        refresh();
        selectItem(model.selected);
      } else {
        model.selected = -1;
        refresh();
        clearForm();
      }
      markDirty();
    }

    function moveItem(delta) {
      if (!model.inv || model.selected < 0) return;
      var idx = model.selected;
      var next = idx + delta;
      if (next < 0 || next >= model.inv.length) return;
      var tmp = model.inv[idx];
      model.inv[idx] = model.inv[next];
      model.inv[next] = tmp;
      model.selected = next;
      model.cur = null;
      refresh();
      selectItem(next);
      markDirty();
    }

    var panel = {
      setInv: function (inv) {
        model.inv = (inv === null || inv === undefined) ? null : inv;
        model.cur = null;
        model.selected = -1;
        model.wasNull = false;
        refresh();
        clearForm();
        updateTools();
      },
      commit: function () {
        if (!model.cur) return;
        var arr = collectEffects();
        model.cur.effects = (arr.length === 0 && model.wasNull) ? null : arr;
      },
      refresh: refresh
    };
    return panel;
  }

  // ---------------------------------------------------------------- 下拉组件

  function createCombo(opts) {
    var wrap = el('div', 'combo');
    var input = document.createElement('input');
    input.type = 'text';
    input.autocomplete = 'off';
    input.spellcheck = false;
    if (opts.placeholder) input.placeholder = opts.placeholder;
    if (!opts.editable) input.readOnly = true;
    var menu = el('div', 'combo-menu');
    menu.hidden = true;
    wrap.appendChild(input);
    wrap.appendChild(menu);

    var combo = {
      el: wrap,
      input: input,
      getValue: function () { return input.value; },
      setValue: function (v) { input.value = v == null ? '' : String(v); },
      setColor: function (c) { input.style.color = c || ''; }
    };

    function build(filter) {
      menu.innerHTML = '';
      var list = opts.getOptions();
      if (filter && opts.editable) {
        var lower = filter.toLowerCase();
        list = list.filter(function (o) {
          return String(o.value).toLowerCase().indexOf(lower) >= 0;
        });
      }
      if (!list.length) {
        menu.appendChild(el('div', 'combo-empty', '无匹配项'));
      } else {
        list.forEach(function (o) {
          var item = el('div', 'combo-item', o.value);
          if (o.color) item.style.color = o.color;
          item.addEventListener('mousedown', function (e) {
            e.preventDefault();
            input.value = o.value;
            menu.hidden = true;
            if (opts.onChange) opts.onChange(o.value);
          });
          menu.appendChild(item);
        });
      }
      menu.hidden = false;
    }

    input.addEventListener('focus', function () { build(''); });
    input.addEventListener('click', function () {
      if (!opts.editable) build('');
    });
    input.addEventListener('input', function () {
      if (opts.onChange) opts.onChange(input.value);
      build(input.value);
    });
    input.addEventListener('blur', function () {
      setTimeout(function () { menu.hidden = true; }, 120);
    });
    return combo;
  }

  function rarityOptionsFor(model) {
    var values = RARITY_VALUES.slice();
    if (model && model.cur) {
      var current = String(rarityNum(model.cur.rarity));
      if (values.indexOf(current) < 0) values.push(current);
    }
    return values.map(function (v) {
      return { value: v, color: rarityColor(v) };
    });
  }

  function gunOptions() {
    return versionData().gunsSorted.map(function (g) {
      return { value: g, color: gunColor(g) };
    });
  }

  function armorOptions() {
    return versionData().armors.map(function (a) {
      return { value: a, color: COLORS.armor };
    });
  }

  function attachSuffixes(base) {
    var list = versionData().attachSuffixes[base];
    return list ? list.slice() : [];
  }

  // ---------------------------------------------------------------- 编辑辅助

  function makeNewItem(cfg) {
    var item = {};
    if (Object.prototype.hasOwnProperty.call(cfg.defaults, 'type')) {
      item.type = cfg.defaults.type;
    }
    cfg.fields.forEach(function (f) {
      var v = (cfg.attach && f.key === 'modValue4') ? 1.0 : cfg.defaults[f.key];
      if (f.kind === 'int' || f.kind === 'rarity') {
        item[f.key] = defaultInt(Number(v));
      } else if (f.kind === 'num') {
        var n = Number(v);
        item[f.key] = isFinite(n) ? n : 0;
      } else {
        item[f.key] = v == null ? '' : String(v);
      }
    });
    Object.keys(cfg.defaults).forEach(function (k) {
      if (Object.prototype.hasOwnProperty.call(item, k)) return;
      item[k] = cloneValue(cfg.defaults[k]);
    });
    return item;
  }

  function cloneValue(v) {
    if (Array.isArray(v)) return v.slice();
    return v;
  }

  function wrapInt(n) {
    n = Math.trunc(n);
    if (n >= -268435456 && n <= 268435455) return new AmfInt(n);
    return n;
  }

  // 新建字段时按存档编码选择整数类型：AMF3 用 int，AMF0 用 Number
  function defaultInt(n) {
    n = Math.trunc(n);
    if (state.parsed && state.parsed.encoding === AmfSol.AMF0) return n;
    return wrapInt(n);
  }

  function coerceNumber(orig, kind, raw) {
    if (raw === '' || raw === null || raw === undefined) return orig;
    var n = Number(raw);
    if (!isFinite(n)) return orig;
    if (kind === 'int' || kind === 'rarity') n = Math.trunc(n);
    if (orig instanceof AmfInt) {
      if (Number.isInteger(n)) return wrapInt(n);
      return n;
    }
    if (typeof orig === 'number') return n;
    if (kind === 'int' || kind === 'rarity') return defaultInt(n);
    return n;
  }

  function rarityNum(v) {
    if (v instanceof AmfInt) return v.value;
    var n = Number(v);
    return isFinite(n) ? n : 0;
  }

  function displayNum(v) {
    if (v === null || v === undefined) return '';
    if (v instanceof AmfInt) return String(v.value);
    if (typeof v === 'number') return String(v);
    return String(v);
  }

  function displayField(item, f) {
    var v = item[f.key];
    if (v === null || v === undefined) return '';
    if (v instanceof AmfInt) return String(v.value);
    return String(v);
  }

  function clampCount(raw) {
    var n = parseInt(raw, 10);
    if (!isFinite(n) || n < 0) return 0;
    return Math.min(n, 999);
  }

  function unwrap(v) {
    return v instanceof Amf3Value ? v.value : v;
  }

  // ---------------------------------------------------------------- 保存

  async function saveFile() {
    if (!state.parsed) return;
    commitAll();
    var truncated = truncateAll();
    if (truncated) {
      reloadCurrentClassView();
      markDirty();
    }
    if (!state.dirty && !truncated) {
      setStatus('没有需要保存的修改。', '');
      return;
    }

    var result = buildValidated();
    if (!result) return;
    var out = result.out;

    if (state.fileHandle && state.fileHandle.createWritable) {
      try {
        var allowed = await ensureWritePermission(state.fileHandle);
        if (!allowed) throw new Error('浏览器未授予写入原文件的权限');
        var writable = await state.fileHandle.createWritable();
        await writable.write(out);
        await writable.close();
        state.parsed.bytes = out;
        state.dirty = false;
        els.dirtyFlag.hidden = true;
        renderFileInfo();
        setStatus('已保存到原文件（' + state.fileName + '，' + out.length + ' 字节）。', 'ok');
        return;
      } catch (err) {
        setStatus('写入原文件失败：' + errMsg(err) + '。可以改用「下载副本」。', 'err');
        return;
      }
    }
    download(out, state.fileName || 'save.sol');
    state.parsed.bytes = out;
    state.dirty = false;
    els.dirtyFlag.hidden = true;
    renderFileInfo();
    setStatus('已生成并下载修改后的存档（' + out.length +
      ' 字节），请用它替换原存档。', 'ok');
  }

  async function ensureWritePermission(handle) {
    if (!handle || typeof handle.queryPermission !== 'function') return true;
    var opts = { mode: 'readwrite' };
    try {
      var perm = await handle.queryPermission(opts);
      if (perm === 'granted') return true;
      if (typeof handle.requestPermission === 'function') {
        perm = await handle.requestPermission(opts);
      }
      return perm === 'granted';
    } catch (err) {
      // 权限查询不可用时交给 createWritable 自己处理
      return true;
    }
  }

  function downloadCopy() {
    if (!state.parsed) return;
    commitAll();
    var truncated = truncateAll();
    if (truncated) {
      reloadCurrentClassView();
      markDirty();
    }
    var result = buildValidated();
    if (!result) return;
    download(result.out, state.fileName || 'save.sol');
    setStatus('已下载副本（' + result.out.length +
      ' 字节），原文件不会被修改。', 'ok');
  }

  function buildValidated() {
    var out;
    try {
      out = AmfSol.buildFile(state.parsed);
    } catch (err) {
      setStatus('生成存档失败：' + errMsg(err), 'err');
      return null;
    }
    var again;
    try {
      again = AmfSol.parseAuto(out);
    } catch (err) {
      setStatus('回读校验失败：' + errMsg(err) + '，已阻止保存。', 'err');
      return null;
    }
    var same = deepEqual(
      Array.from(state.parsed.entries.entries()),
      Array.from(again.entries.entries())
    );
    if (!same) {
      setStatus('校验失败：重新编码后的结构与当前数据不一致，已阻止保存。', 'err');
      return null;
    }
    return { out: out };
  }

  function commitAll() {
    if (basicPanel) basicPanel.commit();
    Object.keys(itemPanels).forEach(function (k) { itemPanels[k].commit(); });
  }

  function truncateAll() {
    var count = 0;
    var limits = [
      ['gunInv', LIMITS.gun],
      ['armorInv', LIMITS.armor],
      ['attachInv', LIMITS.attach]
    ];
    state.classMap.forEach(function (entry) {
      var obj = unwrap(state.parsed.entries.get(entry.key));
      if (!obj) return;
      limits.forEach(function (pair) {
        var list = unwrap(obj[pair[0]]);
        if (Array.isArray(list) && list.length > pair[1]) {
          count += list.length - pair[1];
          list.splice(pair[1]);
        }
      });
    });
    return count;
  }

  function markDirty() {
    state.dirty = true;
    els.dirtyFlag.hidden = false;
  }

  function download(bytes, filename) {
    var blob = new Blob([bytes], { type: 'application/octet-stream' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename || 'save.sol';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
  }

  // ---------------------------------------------------------------- JSON 视图

  function showJson() {
    if (!state.parsed) return;
    commitAll();
    var obj = {};
    state.parsed.entries.forEach(function (v, k) { obj[k] = v; });
    var plain = toPlain(obj, new WeakSet());
    els.modalBody.textContent = JSON.stringify(plain, null, 2);
    els.modal.hidden = false;
  }

  function toPlain(v, seen) {
    if (v instanceof AmfInt) return v.value;
    if (v instanceof Amf3Value) return toPlain(v.value, seen);
    if (v instanceof AmfByteArray) return '<ByteArray ' + v.bytes.length + ' bytes>';
    if (v instanceof Date) return v.toISOString();
    if (Array.isArray(v)) {
      return v.map(function (item) { return toPlain(item, seen); });
    }
    if (v && typeof v === 'object') {
      if (seen.has(v)) return '<循环引用>';
      seen.add(v);
      var out = {};
      Object.keys(v).sort().forEach(function (k) {
        out[k] = toPlain(v[k], seen);
      });
      seen.delete(v);
      return out;
    }
    return v;
  }

  // ---------------------------------------------------------------- 深比较

  function deepEqual(a, b, seen) {
    if (a === b) return true;
    if (a instanceof AmfInt || b instanceof AmfInt) {
      return a instanceof AmfInt && b instanceof AmfInt && a.value === b.value;
    }
    if (a instanceof Amf3Value || b instanceof Amf3Value) {
      return a instanceof Amf3Value && b instanceof Amf3Value &&
        deepEqual(a.value, b.value, seen);
    }
    if (a instanceof AmfByteArray || b instanceof AmfByteArray) {
      if (!(a instanceof AmfByteArray && b instanceof AmfByteArray)) return false;
      return bytesEqual(a.bytes, b.bytes);
    }
    if (a instanceof Date || b instanceof Date) {
      return a instanceof Date && b instanceof Date && a.getTime() === b.getTime();
    }
    if (Array.isArray(a) || Array.isArray(b)) {
      if (!Array.isArray(a) || !Array.isArray(b)) return false;
      if (a.length !== b.length) return false;
      return a.every(function (v, i) { return deepEqual(v, b[i], seen); });
    }
    if (a && b && typeof a === 'object' && typeof b === 'object') {
      if (!seen) seen = new WeakMap();
      var seenB = seen.get(a);
      if (seenB && seenB.has(b)) return true;
      if (!seenB) {
        seenB = new WeakSet();
        seen.set(a, seenB);
      }
      seenB.add(b);
      var ak = Object.keys(a);
      var bk = Object.keys(b);
      if (ak.length !== bk.length) return false;
      return ak.every(function (k) {
        return Object.prototype.hasOwnProperty.call(b, k) &&
          deepEqual(a[k], b[k], seen);
      });
    }
    return Object.is(a, b);
  }

  function bytesEqual(a, b) {
    if (a.length !== b.length) return false;
    for (var i = 0; i < a.length; i++) {
      if (a[i] !== b[i]) return false;
    }
    return true;
  }

  // ---------------------------------------------------------------- 界面辅助

  function switchTab(name) {
    Array.prototype.forEach.call(els.tabs.querySelectorAll('.tab'), function (btn) {
      btn.classList.toggle('active', btn.dataset.tab === name);
    });
    ['basic', 'gun', 'armor', 'attach'].forEach(function (tab) {
      var panel = document.getElementById('panel-' + tab);
      if (panel) panel.hidden = tab !== name;
    });
    els.note.textContent = TAB_NOTES[name] || '';
  }

  function setStatus(text, kind) {
    els.statusText.textContent = text;
    els.statusText.className = 'msg' + (kind ? ' ' + kind : '');
  }

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function errMsg(err) {
    return err && err.message ? err.message : String(err);
  }

  function escapeHtml(s) {
    return String(s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }
})();
