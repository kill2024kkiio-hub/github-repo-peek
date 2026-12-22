/* GitHub 仓库速览 (Repo Peek) — original code, MIT License.
 * Hover a github.com/owner/repo link for ~400ms to see a preview card.
 * Data: public GitHub REST API, no token. Cache: memory + chrome.storage (1h).
 */
(function () {
  'use strict';
  if (window.__repoPeekInstalled) return;
  window.__repoPeekInstalled = true;

  var HOVER_DELAY = 400;
  var CACHE_TTL = 60 * 60 * 1000;
  var RESERVED = new Set([
    'settings', 'notifications', 'topics', 'marketplace', 'explore', 'search',
    'login', 'logout', 'join', 'signup', 'features', 'pricing', 'enterprise',
    'about', 'blog', 'contact', 'security', 'orgs', 'users', 'apps', 'codespaces',
    'sponsors', 'account', 'dashboard', 'new', 'import', 'watching', 'stars',
    'followers', 'following', 'repositories', 'gists', 'issues', 'pulls', 'trending',
    'collections', 'events', 'site', 'readme', 'terms', 'privacy', 'support'
  ]);
  var NAME_RE = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?$/;
  var REPO_RE = /^[A-Za-z0-9._-]{1,100}$/;

  var memCache = new Map();
  var card = null;
  var hoverTimer = null;
  var currentKey = null;
  var currentLink = null;

  function parseRepoLink(href) {
    var url;
    try { url = new URL(href, location.href); } catch (e) { return null; }
    if (url.hostname !== 'github.com' && url.hostname !== 'www.github.com') return null;
    var parts = url.pathname.split('/').filter(Boolean);
    if (parts.length !== 2) return null;
    var owner = decodeURIComponent(parts[0]);
    var repo = decodeURIComponent(parts[1]).replace(/\.git$/, '');
    if (RESERVED.has(owner.toLowerCase())) return null;
    if (!NAME_RE.test(owner) || !REPO_RE.test(repo) || repo === '.' || repo === '..') return null;
    return { owner: owner, repo: repo, key: (owner + '/' + repo).toLowerCase() };
  }

  function storageGet(key) {
    return new Promise(function (resolve) {
      try {
        if (typeof chrome === 'undefined' || !chrome.storage) return resolve(null);
        chrome.storage.local.get('peek:' + key, function (obj) {
          resolve(obj && obj['peek:' + key] ? obj['peek:' + key] : null);
        });
      } catch (e) { resolve(null); }
    });
  }
  function storageSet(key, value) {
    try {
      if (typeof chrome === 'undefined' || !chrome.storage) return;
      var obj = {}; obj['peek:' + key] = value;
      chrome.storage.local.set(obj);
    } catch (e) { /* ignore */ }
  }

  async function fetchRepo(info) {
    var now = Date.now();
    var hit = memCache.get(info.key);
    if (hit && now - hit.at < CACHE_TTL) return hit.data;
    var stored = await storageGet(info.key);
    if (stored && now - stored.at < CACHE_TTL) {
      memCache.set(info.key, stored);
      return stored.data;
    }
    var res = await fetch(
      'https://api.github.com/repos/' + encodeURIComponent(info.owner) + '/' + encodeURIComponent(info.repo),
      { headers: { 'Accept': 'application/vnd.github+json' } }
    );
    if (res.status === 403 || res.status === 429) {
      var reset = res.headers.get('x-ratelimit-reset');
      var when = reset ? new Date(Number(reset) * 1000).toLocaleTimeString() : '';
      throw new Error('GitHub API 限流中（未登录每小时 60 次）' + (when ? '，约 ' + when + ' 恢复' : '') + '，稍后再试。');
    }
    if (res.status === 404) throw new Error('仓库不存在或为私有仓库。');
    if (!res.ok) throw new Error('请求失败（HTTP ' + res.status + '）。');
    var raw = await res.json();
    var data = {
      fullName: raw.full_name,
      description: raw.description || '',
      language: raw.language || '',
      stars: raw.stargazers_count,
      forks: raw.forks_count,
      issues: raw.open_issues_count,
      updatedAt: raw.pushed_at || raw.updated_at,
      license: raw.license && raw.license.spdx_id && raw.license.spdx_id !== 'NOASSERTION' ? raw.license.spdx_id : '',
      htmlUrl: raw.html_url,
      archived: !!raw.archived
    };
    var entry = { at: now, data: data };
    memCache.set(info.key, entry);
    storageSet(info.key, entry);
    return data;
  }

  function fmtNum(n) {
    if (n == null) return '–';
    if (n >= 10000) return (n / 1000).toFixed(1).replace(/\.0$/, '') + 'k';
    return String(n);
  }
  function fmtTime(iso) {
    if (!iso) return '';
    var diff = Date.now() - new Date(iso).getTime();
    var m = Math.floor(diff / 60000), h = Math.floor(m / 60), d = Math.floor(h / 24);
    if (m < 1) return '刚刚更新';
    if (m < 60) return m + ' 分钟前更新';
    if (h < 24) return h + ' 小时前更新';
    if (d < 30) return d + ' 天前更新';
    if (d < 365) return Math.floor(d / 30) + ' 个月前更新';
    return Math.floor(d / 365) + ' 年前更新';
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function ensureCard() {
    if (card) return card;
    card = document.createElement('div');
    card.className = 'repo-peek-card';
    card.setAttribute('role', 'tooltip');
    document.body.appendChild(card);
    card.addEventListener('mouseenter', function () { clearTimeout(hoverTimer); });
    card.addEventListener('mouseleave', hideCard);
    return card;
  }

  function positionCard(link) {
    var r = link.getBoundingClientRect();
    var cw = card.offsetWidth, ch = card.offsetHeight;
    var x = Math.min(Math.max(8, r.left), window.innerWidth - cw - 8);
    var y = r.bottom + 8;
    if (y + ch > window.innerHeight - 8) y = r.top - ch - 8;
    if (y < 8) y = 8;
    card.style.left = (x + window.scrollX) + 'px';
    card.style.top = (y + window.scrollY) + 'px';
  }

  function showCard(link, html) {
    ensureCard();
    card.innerHTML = html;
    card.classList.add('repo-peek-visible');
    positionCard(link);
  }
  function hideCard() {
    clearTimeout(hoverTimer);
    currentKey = null;
    currentLink = null;
    if (card) card.classList.remove('repo-peek-visible');
  }

  function renderData(d) {
    var meta = [];
    if (d.language) meta.push('<span class="repo-peek-lang"></span>' + esc(d.language));
    meta.push('★ ' + fmtNum(d.stars));
    meta.push('⑂ ' + fmtNum(d.forks));
    meta.push('◎ ' + fmtNum(d.issues) + ' Issue');
    if (d.license) meta.push(esc(d.license));
    return '<div class="repo-peek-title"><a href="' + esc(d.htmlUrl) + '">' + esc(d.fullName) + '</a>' +
      (d.archived ? '<span class="repo-peek-badge">已归档</span>' : '') + '</div>' +
      (d.description ? '<div class="repo-peek-desc">' + esc(d.description) + '</div>' : '') +
      '<div class="repo-peek-meta">' + meta.join('<span class="repo-peek-sep">·</span>') + '</div>' +
      '<div class="repo-peek-time">' + esc(fmtTime(d.updatedAt)) + '</div>';
  }

  async function onHover(link, info) {
    currentKey = info.key;
    currentLink = link;
    showCard(link, '<div class="repo-peek-loading">正在加载 ' + esc(info.owner + '/' + info.repo) + ' …</div>');
    try {
      var data = await fetchRepo(info);
      if (currentKey !== info.key) return;
      showCard(link, renderData(data));
    } catch (err) {
      if (currentKey !== info.key) return;
      showCard(link, '<div class="repo-peek-error">' + esc(err.message || '加载失败。') + '</div>');
    }
  }

  document.addEventListener('mouseover', function (e) {
    var link = e.target.closest ? e.target.closest('a[href]') : null;
    if (!link) return;
    if (card && card.contains(link)) return;
    var info = parseRepoLink(link.href);
    if (!info) return;
    if (info.key === currentKey) { clearTimeout(hoverTimer); return; }
    clearTimeout(hoverTimer);
    hoverTimer = setTimeout(function () { onHover(link, info); }, HOVER_DELAY);
  }, true);

  document.addEventListener('mouseout', function (e) {
    var link = e.target.closest ? e.target.closest('a[href]') : null;
    if (!link) return;
    if (e.relatedTarget && (link.contains(e.relatedTarget) || (card && card.contains(e.relatedTarget)))) return;
    clearTimeout(hoverTimer);
    if (link === currentLink) {
      hoverTimer = setTimeout(hideCard, 250);
    }
  }, true);

  window.addEventListener('scroll', function () {
    if (card && card.classList.contains('repo-peek-visible') && currentLink) positionCard(currentLink);
  }, { passive: true });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') hideCard(); });
})();
