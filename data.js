/**
 * 恋爱日记 — 数据层
 * 以 localStorage 持久化，首次加载使用内置默认数据作为种子。
 *
 * 绘本页面结构（v2）：
 *   每个日期存储 { pages: [...] }
 *   每页：{ type: "text"|"image", title?: string, body?: string, src?: string }
 *   - type: "text"  → 文字页（题头 + 正文），文字溢出 → 延续到下一页
 *   - type: "image" → 图片页，图片始终占满一整页
 *   旧格式 [{type, title, body}, {type, src}] 自动迁移为 { pages: [...] }
 */

const STORAGE_KEY = 'love-diary-data-v6';

const DEFAULT_DATA = {
  "2026-03-10": {
    pages: [
      { type: "text", title: "", body: "今天是我知道你名字的第一天，你叫“冯子恒”，我心里想“她的名字听起来很正气”。对我而言，你的出现是习思想课组队的机遇，我们加了好友，却还没有走进彼此的生活。" },
    ]
  },
  "2026-04-13": {
    pages: [
      { type: "text", title: "", body: "今天你第一次进入我生活，像一只喜鹊从窗口飞入，从此在我心里住了下来。你和你的朋友分享我的黄色战袍和小白鞋。" },
      { type: "image", src: "images/mmexport1783837013879.jpg" },
      { type: "image", src: "images/2B363F57977DEEDB6A7BE34C8A45277D.jpg" },
    ]
  },
  "2026-04-14": {
    pages: [
      { type: "text", title: "", body: "在白马基地，你第一次约我出去，你也惊叹我居然真出来找你骑车了，我心里却在想，你约我出去多少次我都愿意，约我出去做什么我都愿意。那一天我们聊了好多好多。" },
      { type: "image", src: "images/069C1C91D779C260EE87FDF4A99E9959.jpg" },
      { type: "image", src: "images/IMG_20260414_154013.jpg" },
      { type: "image", src: "images/mmexport1776136190269.jpg" },
      { type: "image", src: "images/mmexport1776165002619.jpg" },
      { type: "image", src: "images/mmexport1776208810221.jpg" },
    ]
  },
  "2026-04-15": {
    pages: [
      { type: "text", title: "", body: "我们去了葡萄园，你说你家也有葡萄园，能吃到自己种的大葡萄是多么幸福的感觉啊。你偷偷为我拍了几张照片，我也偷偷关注着你，于是我走过去找你了，抓着那个葡萄藤，你又为我拍了张照片。你说我的牙齿很好看，我当时可不会想到能和你在一起，心里只有种青涩的欣喜。不知道你还记不记得，当时我管你叫温柔姐。" },
      { type: "image", src: "images/mmexport1776223145710.jpg" },
      { type: "image", src: "images/mmexport1776235657904.jpg" },
      { type: "image", src: "images/20AB82F7CF89E37FE1CB7264BD75EF20.jpg" },
    ]
  },
  "2026-04-20": {
    pages: [
      { type: "text", title: "", body: "晚上你约我出去弹吉他，你为我戴上你的耳机听你喜欢的音乐，那个晚上路灯为我们驱散黑暗，光亮下我们之间仿佛没有了距离。晚风清凉，我的心止不住荡漾。" },
      { type: "image", src: "images/mmexport1776593388304.jpg" },
      { type: "image", src: "images/mmexport1776747150249.jpg" },
      { type: "image", src: "images/mmexport1776747190962.jpg" },
      { type: "image", src: "images/mmexport1776747095014.jpg" },
    ]
  },
  "2026-04-24": {
    pages: [
      { type: "text", title: "", body: "那一天两个人都在哭。" },
      { type: "image", src: "images/Screenshot_20260424_125123.jpg" },
    ]
  },
  "2026-04-28": {
    pages: [
      { type: "text", title: "", body: "周二你从常州回来，我去地铁站接了你，这是我第一次去接你。" },
      { type: "image", src: "images/IMG_20260428_214846.jpg" },
    ]
  },
  "2026-05-01": {
    pages: [
      { type: "text", title: "", body: "我们第一次一起去吃饭，那是云南的火锅吧？我和你说我喜欢菌菇，你说我长得像蘑菇。我把你送到火车站，每一次我们在火车站就好像要分开好久好久，每一次我们都非常舍不得。" },
      { type: "image", src: "images/mmexport1777646336426.jpg" },
      { type: "image", src: "images/mmexport1777646396946.jpg" },
    ]
  },
  "2026-05-02": {
    pages: [
      { type: "text", title: "", body: "我一个人去看挽救计划，顺路买了永生花，心里已经计划好等你回来我就向你表白。" },
      { type: "image", src: "images/IMG_20260502_234643.jpg" },
      { type: "image", src: "images/IMG_20260502_183456.jpg" },
    ]
  },
  "2026-05-03": {
    pages: [
      { type: "text", title: "", body: "你在南昌玩得开心，我在南京爱上了打排球。" },
      { type: "image", src: "images/mmexport1777806310524.jpg" },
      { type: "image", src: "images/wx_camera_1777800492200.jpg" },
    ]
  },
  "2026-05-05": {
    pages: [
      { type: "text", title: "", body: "你从景德镇回来，我支支吾吾间和你诉说了心声，我们就这样在一起了。因为那时候我才敢说我喜欢的是你，而不是其他人。我把你的照片设为了壁纸，那也是第一次。" },
      { type: "image", src: "images/mmexport1777956321141.jpg" },
    ]
  },
  "2026-05-08": {
    pages: [
      { type: "text", title: "", body: "我非常非常喜欢的一件事情就是和你一起生活，从起居、饮食到工作、娱乐，我享受的是去陪伴你、也是享受着你的陪伴。" },
      { type: "image", src: "images/IMG_20260508_224036.jpg" },
      { type: "image", src: "images/IMG_20260508_224128.jpg" },
    ]
  },
  "2026-05-11": {
    pages: [
      { type: "text", title: "", body: "你好喜欢吃榴莲，你也好喜欢圆蛋。我们去看了法国电影节，去吃了海底捞，你的酱料搭配真是举世无双，实在令鄙人佩服！" },
      { type: "image", src: "images/mmexport1778499317086.jpg" },
      { type: "image", src: "images/mmexport1778577972403.jpg" },
      { type: "image", src: "images/mmexport1778508868344.jpg" },
      { type: "image", src: "images/mmexport1778508892577.jpg" },
    ]
  },
  "2026-05-13": {
    pages: [
      { type: "text", title: "", body: "好厉害，拍照时心里一直在为你激动和骄傲！" },
      { type: "image", src: "images/mmexport1778676272847.jpg" },
      { type: "image", src: "images/mmexport1778676283259.jpg" },
      { type: "image", src: "images/IMG_20260515_163740.jpg" },
    ]
  },
  "2026-05-14": {
    pages: [
      { type: "text", title: "", body: "我的衣服怎么跑到你那里去啦！" },
      { type: "image", src: "images/mmexport1778688479425.jpg" },
    ]
  },
  "2026-05-16": {
    pages: [
      { type: "text", title: "", body: "今天我不在，于是你就给自己手打骨折了！安全第一哦，受伤的话吃东西也会不舒服啦。" },
      { type: "image", src: "images/mmexport1778915659652.jpg" },
    ]
  },
  "2026-05-18": {
    pages: [
      { type: "text", title: "", body: "你的自行车掉链子了，但你的男朋友才是真正的保底！掉链子我也能修回去。话说你骑电动车都不会，居然会骑自行车。" },
      { type: "image", src: "images/mmexport1779035012821.jpg" },
      { type: "image", src: "images/mmexport1779035044664.jpg" },
    ]
  },
  "2026-05-19": {
    pages: [
      { type: "text", title: "", body: "我参加合唱比赛，小意思，不过是哥耍帅的平台罢了（得瑟）。但是你送给了我花，我超级喜欢，这是我第一次被人送花。" },
      { type: "image", src: "images/mmexport1779197868935.jpg" },
      { type: "image", src: "images/IMG_20260519_183621.jpg" },
      { type: "image", src: "images/IMG_20260519_221515.jpg" },
    ]
  },
  "2026-05-20": {
    pages: [
      { type: "text", title: "", body: "520哦，你花了超级好看的妆和我出门欸！我喜欢你。" },
      { type: "image", src: "images/mmexport1779296278322.jpg" },
      { type: "image", src: "images/IMG_20260520_180454.jpg" },
      { type: "image", src: "images/IMG_20260520_203738.jpg" },
      { type: "image", src: "images/mmexport1779296312469.jpg" },
      { type: "image", src: "images/mmexport1779363323266.jpg" },
      { type: "image", src: "images/mmexport1779331867628.jpg" },
    ]
  },
  "2026-05-24": {
    pages: [
      { type: "text", title: "", body: "你又回家了，我们又变成异地，每次视频通话你总要截我丑照，我却做不到，我截出来的你都美美的。我喜欢你向我分享你的生活，还有你的照片。" },
      { type: "image", src: "images/mmexport1780027942736.jpg" },
      { type: "image", src: "images/mmexport1780059577191.jpg" },
      { type: "image", src: "images/mmexport1780151247733.jpg" },
      { type: "image", src: "images/Screenshot_20260524_180428.jpg" },
    ]
  },
  "2026-05-31": {
    pages: [
      { type: "text", title: "", body: "嘿嘿，我偷偷买了花给你，期待明天和你见面！" },
      { type: "image", src: "images/IMG_20260531_211503.jpg" },
    ]
  },
  "2026-06-01": {
    pages: [
      { type: "text", title: "", body: "你带我周游了常州！还去了足浴店，说实话按摩很舒服，除了很痛。" },
      { type: "image", src: "images/mmexport1780327069927.jpg" },
      { type: "image", src: "images/mmexport1780328457662.jpg" },
    ]
  },
  "2026-06-04": {
    pages: [
      { type: "text", title: "", body: "我们去南工实习，那几天太热了，好心疼你。感觉你那段时间浑身不舒服，我知道了，下次会更多照顾你的！" },
      { type: "image", src: "images/IMG_20260604_142124.jpg" },
    ]
  },
  "2026-06-11": {
    pages: [
      { type: "text", title: "", body: "我们去打羽毛球！你太菜了根本打不过我，还是我放水才给了你几次机会。你好累哦，看你睡觉好舒服，总是会想要去抱住你。" },
      { type: "image", src: "images/IMG_20260611_204645.jpg" },
      { type: "image", src: "images/mmexport1781184049693.jpg" },
      { type: "image", src: "images/IMG_20260613_202659.jpg" },
    ]
  },
  "2026-06-15": {
    pages: [
      { type: "text", title: "", body: "这是谁在偷拍我！" },
      { type: "image", src: "images/mmexport1781458898615.jpg" },
    ]
  },
  "2026-06-23": {
    pages: [
      { type: "text", title: "", body: "我们又去吃夜市啦，你看起来帅帅的，太会穿搭了。好想你…" },
      { type: "image", src: "images/wx_camera_1782224232294.jpg" },
    ]
  },
  "2026-07-02": {
    pages: [
      { type: "text", title: "", body: "有一只可爱的小狗从杭州为我带来了花茶哦~~嘻嘻~" },
      { type: "image", src: "images/wx_camera_1782992673789.jpg" },
    ]
  },
  "2026-07-13": {
    pages: [
      { type: "text", title: "", body: "我们相遇的第3个月。" },
    ]
  },
};

// ==================== 初始化 ====================
let diaryData;

(function init() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (parsed && typeof parsed === 'object') {
        // 迁移旧格式 → 新格式（页面结构）
        diaryData = migrateAll(parsed);
        // 持久化迁移后的数据
        try { localStorage.setItem(STORAGE_KEY, JSON.stringify(diaryData)); } catch (e) {}
        return;
      }
    }
  } catch (e) { /* 解析失败，回退默认数据 */ }

  diaryData = JSON.parse(JSON.stringify(DEFAULT_DATA));
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(diaryData));
  } catch (e) { /* storage 不可用 */ }
})();

/**
 * 迁移所有数据：旧格式 [{type, ...}] → 新格式 { pages: [...] }
 */
function migrateAll(data) {
  var migrated = {};
  Object.keys(data).forEach(function (dateStr) {
    var entry = data[dateStr];
    if (!entry) return;
    // 已经是新格式
    if (entry.pages) {
      migrated[dateStr] = entry;
      return;
    }
    // 旧格式：数组 → 包装为 pages
    if (Array.isArray(entry)) {
      migrated[dateStr] = { pages: entry.map(function (e) {
        var page = { type: e.type };
        if (e.type === 'text') {
          page.title = e.title || '';
          page.body = e.body || '';
        } else if (e.type === 'image') {
          page.src = e.src || '';
        }
        return page;
      })};
    }
  });
  return migrated;
}

/** 写入 localStorage */
function persist() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(diaryData));
  } catch (e) {
    alert('保存失败：存储空间不足，请清理部分图片后重试。\n\n提示：使用「图片 URL」而非本地文件可极大减小数据体积。');
  }
}

// ==================== 查询 API ====================

/**
 * 获取指定日期的页面数组，无内容返回 null
 * @param {string} dateStr - 格式 YYYY-MM-DD
 * @returns {Array|null}
 */
function getPages(dateStr) {
  var entry = diaryData[dateStr];
  if (!entry || !entry.pages || entry.pages.length === 0) return null;
  return entry.pages;
}

/**
 * 判断指定日期是否有日记
 * @param {string} dateStr
 * @returns {boolean}
 */
function hasDiary(dateStr) {
  var entry = diaryData[dateStr];
  return !!(entry && entry.pages && entry.pages.length > 0);
}

/**
 * 获取指定日期第一页文字页的标题（用于日历预览）
 * @param {string} dateStr
 * @returns {string|null}
 */
function getFirstTextPreview(dateStr) {
  var pages = getPages(dateStr);
  if (!pages) return null;
  var textPage = pages.find(function (p) { return p.type === 'text' && p.title; });
  return textPage ? textPage.title : null;
}

/**
 * 获取指定日期第一页图片页的 src（用于日历预览）
 * @param {string} dateStr
 * @returns {string|null}
 */
function getFirstImagePreview(dateStr) {
  var pages = getPages(dateStr);
  if (!pages) return null;
  var imgPage = pages.find(function (p) { return p.type === 'image' && p.src; });
  return imgPage ? imgPage.src : null;
}

// ==================== 写入 API ====================

/**
 * 保存某天的页面，空数组则删除该日期
 * @param {string} dateStr
 * @param {Array} pages
 */
function savePages(dateStr, pages) {
  if (!pages || pages.length === 0) {
    delete diaryData[dateStr];
  } else {
    diaryData[dateStr] = { pages: pages };
  }
  persist();
}

/**
 * 删除某天的全部日记
 * @param {string} dateStr
 */
function removeDate(dateStr) {
  delete diaryData[dateStr];
  persist();
}

/**
 * 重置为默认数据（调试用）
 */
function resetToDefaults() {
  if (confirm('确定要重置所有日记数据吗？此操作不可撤销。')) {
    diaryData = JSON.parse(JSON.stringify(DEFAULT_DATA));
    persist();
    location.reload();
  }
}

// ==================== 向后兼容别名 ====================
// 旧代码中调用的 getEntries / saveEntries 转发到新 API

/**
 * @deprecated — 使用 getPages()
 */
function getEntries(dateStr) {
  return getPages(dateStr);
}

/**
 * @deprecated — 使用 savePages()
 */
function saveEntries(dateStr, pages) {
  return savePages(dateStr, pages);
}
