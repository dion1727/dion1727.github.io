'use strict';

// The arcade and the activity page share the same public snapshot. Counts come
// from the calendar. If it's missing, label reconstructed commit data explicitly.
(() => {
  const $ = id => document.getElementById(id);
  const user = 'dion1727', DAY = 86400000;
  const calendar = $('heatmap'), months = $('calendar-months');
  const scroller = calendar.closest('.calendar-scroll');
  const notice = $('calendar-notice');
  const names = {
    PushEvent: 'Push', PullRequestEvent: 'Pull request', IssuesEvent: 'Issue',
    CreateEvent: 'New branch or tag', ReleaseEvent: 'Release', IssueCommentEvent: 'Comment',
    WatchEvent: 'Star', ForkEvent: 'Fork'
  };
  const repos = [
    ['dion1727/dion1727.github.io', 'Portfolio'],
    ['dion1727/ForKrip', 'Kriptofull'],
    ['dion1727/Transkriva', 'Transkriva'],
    ['Satar2007/Proyek-Informatika', 'MrBrew Coffee']
  ];
  const labels = {live: 'Public calendar', cache: 'Saved calendar', partial: 'Partial history', empty: 'Unavailable'};
  const iso = stamp => new Date(stamp).toISOString().slice(0, 10);
  const niceDate = (date, options = {dateStyle:'full'}) =>
    new Date(date+'T12:00:00Z').toLocaleDateString('en-US', {...options, timeZone:'UTC'});
  const text = (tag, value) => {
    const el = document.createElement(tag);
    el.textContent = value;
    return el;
  };
  const link = (label, url) => {
    const el = text('a', label);
    el.href = url;
    el.target = '_blank';
    el.rel = 'noopener noreferrer';
    return el;
  };
  const countLabel = n => n.toLocaleString('en-US') + ' ' +
    (source === 'partial' ? 'known commit' : 'contribution') + (n === 1 ? '' : 's');
  let data = new Map(), recent = [], selected = '', source = 'empty', busy = false;

  function showDay(date) {
    if (!date) return;
    const old = calendar.querySelector('.selected');
    if (old) {
      old.classList.remove('selected');
      old.tabIndex = -1;
      old.setAttribute('aria-pressed', 'false');
    }
    const active = calendar.querySelector('[data-day="'+ date +'"]');
    if (active) {
      active.classList.add('selected');
      active.setAttribute('aria-pressed', 'true');
      active.tabIndex = 0;
    }
    selected = date;
    const row = data.get(date);
    $('selected-day').textContent = niceDate(date);
    $('selected-count').textContent = row ? countLabel(row.count) : 'Count unavailable';
    $('selected-github').href = 'https://github.com/'+user+'?tab=overview&from='+date+'&to='+date;
    const list = $('selected-activity');
    list.replaceChildren();
    const items = recent.filter(item => item.date === date);
    for (const item of items.slice(0, 5)) {
      const entry = text('div', item.kind+' · '+item.repo+' · ');
      entry.append(link(item.title, item.url));
      list.append(entry);
    }
    if (!items.length && row?.count !== 0) {
      list.textContent = 'Check GitHub for the full activity on this date.';
    }
  }

  function drawCalendar() {
    // Include today and the 364 preceding days, aligned to Sunday.
    const today = Math.floor(Date.now() / DAY) * DAY;
    const first = today - 364 * DAY;
    const start = first - new Date(first).getUTCDay() * DAY;
    const fragment = document.createDocumentFragment();
    const focussed = calendar.contains(document.activeElement);
    months.replaceChildren();
    let lastMonth = '', prevCol = -5;
    for (let col = 0; col < 53; col++) {
      const week = start + col * 7 * DAY;
      const month = iso(week).slice(0, 7);
      if (month !== lastMonth && col < 52 && col - prevCol >= 2) {
        const label = text('span', niceDate(iso(week), {month: 'short'}));
        label.style.left = (100 * col / 53) + '%';
        months.append(label);
        prevCol = col;
      }
      lastMonth = month;
      for (let index = 0; index < 7; index++) {
        const time = week + index * DAY;
        const date = iso(time);
        const day = data.get(date);
        const cell = document.createElement('button');
        cell.type = 'button';
        cell.className = 'heat-cell';
        cell.tabIndex = -1;
        if (time < first || time > today) {
          cell.classList.add('future');
          cell.disabled = true;
        } else {
          if (!day) cell.classList.add('no-data');
          else if (day.count > 0) {
            const heat = day.level || Math.min(4, 1 + Math.floor(Math.log2(day.count)));
            cell.classList.add('l'+heat);
          }
          cell.dataset.day = date;
          cell.title = niceDate(date) + ' · ' + (day ? countLabel(day.count) : 'Count unavailable');
          cell.setAttribute('aria-label', cell.title);
          cell.setAttribute('aria-pressed', 'false');
        }
        fragment.append(cell);
      }
    }
    calendar.replaceChildren(fragment);
    const rows = [...data.values()];
    const activity = rows.filter(d => d.count > 0);
    const day = selected >= iso(first) && selected <= iso(today) ? selected :
      (activity.at(-1)?.date || rows.at(-1)?.date || iso(today));
    showDay(day);
    if (focussed) calendar.querySelector('.selected')?.focus({preventScroll: true});
    if (!focussed) scroller.scrollLeft = scroller.scrollWidth;
    $('contribution-count-label').textContent = source === 'partial' ? 'Known commits' : 'Contributions';
    $('contribution-total').textContent = rows.length ?
      rows.reduce((sum, d) => sum + d.count, 0).toLocaleString('en-US') : '—';
    $('active-days').textContent = rows.length ? activity.length : '—';
    $('sync-age').textContent = rows.length ? niceDate(rows.at(-1).date, {dateStyle: 'medium'}) : '—';
    $('radar-source').textContent = labels[source];
    notice.textContent = {
      partial: 'Only public commits from selected repositories are shown.',
      live: 'Select a day to see its count and available public activity.',
      cache: 'Saved GitHub counts. Outlined squares have no data.',
      empty: 'The calendar is offline. Empty squares mean the count is unknown.'
    }[source];
    // Public events can still seed the game when GitHub hasn't provided
    // daily counts. Never add them to calendar totals.
    if (rows.length) {
      window.dispatchEvent(new CustomEvent('github-calendar', {detail: {rows, source}}));
    } else {
      const days = groupByDay(recent.filter(item => item.kind !== 'Commit'));
      window.dispatchEvent(new CustomEvent('github-calendar', {
        detail: {rows: days, source: days.length ? 'events' : 'empty'}
      }));
    }
  }

  document.querySelectorAll('.calendar-days span').forEach(el => {
    el.setAttribute('aria-label', el.textContent);
    el.textContent = el.textContent.slice(0, 3);
  });
  calendar.setAttribute('aria-label', 'Contribution dates. Use arrow keys to move between days and weeks.');
  calendar.addEventListener('click', e => showDay(e.target.dataset.day));
  calendar.addEventListener('keydown', e => {
    if (!e.target.dataset.day || e.altKey || e.ctrlKey || e.metaKey) return;
    const delta = {ArrowUp: -1, ArrowDown: 1, ArrowLeft: -7, ArrowRight: 7}[e.key];
    if (!delta && !['Home','End'].includes(e.key)) return;
    e.preventDefault();
    const index = e.key === 'Home' ? 0 : e.key === 'End' ? 364 :
      Math.floor(Date.parse(e.target.dataset.day) / DAY) - Math.floor(Date.now() / DAY) + 364 + delta;
    const date = iso((Math.floor(Date.now() / DAY) - 364 + Math.max(0, Math.min(index, 364))) * DAY);
    showDay(date);
    calendar.querySelector('.selected').focus();
  });

  async function json(url) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5500);
    try {
      const r = await fetch(url, {cache: 'no-store', signal: controller.signal});
      return r.ok ? await r.json() : null;
    } catch { return null; }
    finally { clearTimeout(timer); }
  }

  function normalize(raw) {
    const list = raw?.contributions || raw?.days;
    if (!Array.isArray(list)) return [];
    const start = iso(Date.now() - 364 * DAY), end = iso(Date.now());
    return list.filter(row => /^\d{4}-\d\d-\d\d$/.test(row?.date) &&
      row.date >= start && row.date <= end && Number.isInteger(row.count) && row.count >= 0)
      .map(({date, count, level}) => ({date, count, level: Math.round(Math.max(0, Math.min(4, +level || 0))) }))
      .sort((a,b) => a.date.localeCompare(b.date));
  }

  function update(rows, origin) {
    source = origin;
    data = new Map(rows.map(row => [row.date, row]));
    drawCalendar();
  }

  function groupByDay(entries) {
    const byDay = new Map();
    for (const entry of entries) {
      byDay.set(entry.date, (byDay.get(entry.date) || 0) + 1);
    }
    return normalize({days: [...byDay].map(([date,count]) => ({date,count}))});
  }

  async function localCalendar() {
    if (location.protocol !== 'file:' && !$('activity-cache')) {
      const local = normalize(await json('./data/contributions.json'));
      if (local.length) return local;
    }
    try { return normalize(JSON.parse($('activity-cache')?.textContent || 'null')); }
    catch { return []; }
  }

  async function fetchCalendar() {
    // Display the bundled snapshot immediately. Replace it only with a response
    // whose latest day is at least as recent as the snapshot.
    const remote = json('https://github-contributions-api.jogruber.de/v4/'+user+'?y=last');
    const local = await localCalendar();
    if (local.length && source !== 'live') update(local, 'cache');
    const rows = normalize(await remote);
    if (rows.length && (!local.length || local.at(-1).date <= rows.at(-1).date)) update(rows, 'live');
    else if (local.length && source === 'live') update(local, 'cache');
    else if (!local.length && source === 'live') update([...data.values()], 'cache');
    return data.size && source !== 'partial';
  }

  async function fetchActivity() {
    const api = 'https://api.github.com';
    const [profile, events, ...commits] = await Promise.all([
      json(api+'/users/'+user),
      json(api+'/users/'+user+'/events/public?per_page=100'),
      ...repos.map(([repo]) => json(api+'/repos/'+repo+'/commits?author='+user+'&per_page=30'))
    ]);
    if (profile) {
      $('public-repos').textContent = profile.public_repos?.toLocaleString('en-US') ?? '—';
      $('followers').textContent = profile.followers?.toLocaleString('en-US') ?? '—';
    }
    const items = [];
    for (const event of Array.isArray(events) ? events : []) {
      const stamp = event?.created_at;
      if (!stamp || !event.type || !event.repo?.name) continue;
      const repo = event.repo.name;
      const kind = names[event.type] || event.type.replace(/Event$/, '');
      const ref = event.payload?.ref?.replace(/^refs\/heads\//,'');
      const title = event.payload?.pull_request?.title || event.payload?.issue?.title ||
        (ref ? kind + ' to ' + ref : kind + ' in ' + repo);
      const url = 'https://github.com/' + repo.split('/').map(encodeURIComponent).join('/');
      items.push({date:stamp.slice(0,10),stamp,kind,repo,title,url});
    }
    commits.forEach((list, i) => {
      if (!Array.isArray(list)) return;
      const [repo, display] = repos[i];
      for (const record of list) {
        if (record?.author?.login?.toLowerCase() !== user) continue;
        const stamp = record.commit?.author?.date || record.commit?.committer?.date;
        if (!stamp || !record.sha) continue;
        const title = (record.commit?.message || 'Commit').split('\n')[0].slice(0,140);
        const url = 'https://github.com/' + repo + '/commit/' + encodeURIComponent(record.sha);
        items.push({date:stamp.slice(0,10),stamp,kind:'Commit',repo:display,title,url});
      }
    });
    const seen = new Set();
    recent = items.sort((a,b) => b.stamp.localeCompare(a.stamp)).filter(item => {
      const key = item.kind === 'Commit' ? item.url : item.stamp+'|'+item.repo+'|'+item.kind;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    const feed = $('activity-feed');
    feed.replaceChildren();
    if (!recent.length) {
      feed.textContent = Array.isArray(events) ? 'No recent public activity.' : 'The public activity feed is offline.';
    }
    for (const item of recent.slice(0,8)) {
      const entry = document.createElement('article');
      entry.className = 'event';
      const date = new Date(item.stamp).toLocaleString('en-US', {dateStyle:'medium', timeStyle:'short'});
      entry.append(text('strong', item.title), text('small', item.kind+' · '+item.repo),
        text('small', date), link('View on GitHub ↗',item.url));
      feed.append(entry);
    }
    const first = recent[0];
    window.dispatchEvent(new CustomEvent('github-activity', {detail: first ?
      first.kind+' · '+first.repo+' · '+niceDate(first.date, {dateStyle:'medium'}) : feed.textContent}));
  }

  async function refresh() {
    if (busy) return;
    busy = true;
    const controls = [$('refresh-data'), $('refresh-radar')];
    controls.forEach(el => el.disabled = true);
    notice.textContent = 'Loading contributions…';
    try {
      const [hasCalendar] = await Promise.all([fetchCalendar(), fetchActivity()]);
      if (!hasCalendar) {
        const rows = groupByDay(recent.filter(entry => entry.kind === 'Commit'));
        update(rows, rows.length ? 'partial' : 'empty');
      } else showDay(selected);
    } finally {
      busy = false;
      controls.forEach(el => el.disabled = false);
    }
  }
  $('refresh-radar').addEventListener('click', refresh);
  $('refresh-data').addEventListener('click', refresh);
  refresh();
  // Background polling is only useful while the activity or arcade is nearby.
  const visible = new Set();
  if ('IntersectionObserver' in window) {
    const watcher = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.isIntersecting) visible.add(entry.target);
        else visible.delete(entry.target);
      }
    }, {rootMargin: '200px'});
    watcher.observe($('arcade'));
    watcher.observe($('contributions'));
  }
  setInterval(() => {
    if (!document.hidden && (visible.size || !('IntersectionObserver' in window))) refresh();
  }, 600000);
})();
