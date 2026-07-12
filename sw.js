/**
 * 恋爱日记 — Service Worker
 * 缓存壳资源 + 帧图片 → 离线可访问
 * 策略：壳资源 Cache First，用户图片 Network First
 */

const CACHE_NAME = 'love-diary-v7';
const SHELL_ASSETS = [
  '.',
  'index.html',
  'style.css',
  'script.js',
  'data.js',
  'manifest.json',
  // 帧动画 PNG（离线也要能展示动画）
  'Tap-Frame/Background.png',
  'Tap-Frame/e-frame_1.png',
  'Tap-Frame/e-frame_2.png',
  'Tap-Frame/e-frame_3.png',
  'Tap-Frame/e-frame_4.png',
  'Tap-Frame/e-frame_5.png',
  'Tap-Frame/e-frame_6.png',
  'Tap-Frame/e-frame_7.png',
  'Tap-Frame/frame_01.png',
  'Tap-Frame/frame_02.png',
  'Tap-Frame/frame_03.png',
  'Tap-Frame/frame_04.png',
  'Tap-Frame/frame_05.png',
  'Tap-Frame/frame_06.png',
  'Tap-Frame/frame_07.png',
];

// ==================== 安装：预缓存壳资源 ====================
self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME).then(function (cache) {
      console.log('[SW] 预缓存壳资源…');
      return cache.addAll(SHELL_ASSETS).catch(function (err) {
        // 部分资源可能 404（如 icon），不阻塞安装
        console.warn('[SW] 部分资源缓存失败（可忽略）:', err);
      });
    }).then(function () {
      return self.skipWaiting();
    })
  );
});

// ==================== 激活：清理旧缓存 ====================
self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(
        keys.filter(function (k) { return k !== CACHE_NAME; })
            .map(function (k) { return caches.delete(k); })
      );
    }).then(function () {
      return self.clients.claim();
    })
  );
});

// ==================== 请求拦截 ====================
self.addEventListener('fetch', function (event) {
  var url = new URL(event.request.url);

  // 跳过 chrome-extension: / blob: / data: 等非 http 请求
  if (!url.protocol.startsWith('http')) return;

  // 壳资源（html/css/js/data/frame png）→ Cache First
  if (isShellAsset(url)) {
    event.respondWith(cacheFirst(event.request));
    return;
  }

  // 用户图片（images/ 目录）→ Network First，失败时回退缓存
  if (url.pathname.indexOf('/images/') !== -1) {
    event.respondWith(networkFirst(event.request));
    return;
  }

  // 其他（如外部链接图片）→ Network First
  event.respondWith(networkFirst(event.request));
});

// ==================== 策略函数 ====================

/** Cache First — 优先缓存，缓存未命中才走网络 */
function cacheFirst(request) {
  return caches.match(request).then(function (cached) {
    if (cached) return cached;
    return fetch(request).then(function (response) {
      if (!response || response.status !== 200) return response;
      var clone = response.clone();
      caches.open(CACHE_NAME).then(function (cache) {
        cache.put(request, clone);
      });
      return response;
    }).catch(function () {
      // 完全离线且无缓存 → 返回空响应
      return new Response('', { status: 503 });
    });
  });
}

/** Network First — 优先网络，失败回退缓存 */
function networkFirst(request) {
  return fetch(request).then(function (response) {
    if (!response || response.status !== 200) return response;
    var clone = response.clone();
    caches.open(CACHE_NAME).then(function (cache) {
      cache.put(request, clone);
    });
    return response;
  }).catch(function () {
    return caches.match(request).then(function (cached) {
      return cached || new Response('', { status: 503 });
    });
  });
}

/** 判断是否为壳资源 */
function isShellAsset(url) {
  var path = url.pathname;
  // HTML / CSS / JS / data
  if (/\.(html|css|js)$/.test(path)) return true;
  if (path === '/' || path.endsWith('/')) return true;
  // 帧动画 PNG
  if (path.indexOf('/Tap-Frame/') !== -1) return true;
  // manifest
  if (path.indexOf('/manifest.json') !== -1) return true;
  return false;
}
