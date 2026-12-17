/* extras.js: progressive enhancement; pages read fine without it, share links are plain URLs (no trackers). */
(function () {
  'use strict';

  /* ---- copy buttons: [data-copy-text], feedback "copied ✓" ------------- */
  function legacyCopy(text) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '-9999px';
    document.body.appendChild(ta);
    ta.select();
    var ok = false;
    try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
    ta.remove();
    return ok;
  }

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).then(
        function () { return true; },
        function () { return legacyCopy(text); }
      );
    }
    return Promise.resolve(legacyCopy(text));
  }

  function wireCopy(btn) {
    if (btn.dataset.copyWired) return;
    btn.dataset.copyWired = '1';
    var original = btn.textContent;
    var status = btn.dataset.copyStatus
      ? document.getElementById(btn.dataset.copyStatus) : null;
    var timer = null;
    btn.addEventListener('click', function () {
      copyText(btn.dataset.copyText).then(function (ok) {
        btn.textContent = ok ? 'copied ✓' : 'copy failed';
        if (status) {
          status.textContent = ok
            ? (btn.dataset.copyDone || 'Copied to clipboard.')
            : 'Copying did not work here — the text is shown on the page, so you can select it by hand.';
        }
        clearTimeout(timer);
        timer = setTimeout(function () {
          btn.textContent = original;
          if (status) status.textContent = '';
        }, 2400);
      });
    });
  }
  document.querySelectorAll('[data-copy-text]').forEach(wireCopy);

  /* ---- share links (plain URLs) ---------------------------------------- */
  function shareRow(url, title, label) {
    var row = document.createElement('p');
    row.className = 'share-row';
    var lead = document.createElement('span');
    lead.className = 'share-row__label';
    lead.textContent = label || 'Share:';
    row.appendChild(lead);

    var targets = [
      ['LinkedIn', 'https://www.linkedin.com/sharing/share-offsite/?url=' +
        encodeURIComponent(url)],
      ['WhatsApp', 'https://wa.me/?text=' +
        encodeURIComponent((title ? title + ' — ' : '') + url)]
    ];
    targets.forEach(function (t) {
      var a = document.createElement('a');
      a.className = 'share-row__link';
      a.href = t[1];
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.textContent = t[0];
      a.setAttribute('aria-label', 'Share ' + (title || url) + ' on ' + t[0] +
        ' (opens in a new tab)');
      row.appendChild(a);
    });

    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'share-row__link';
    btn.textContent = 'Copy link';
    btn.dataset.copyText = url;
    btn.setAttribute('aria-label', 'Copy link to ' + (title || url));
    row.appendChild(btn);
    wireCopy(btn);
    return row;
  }

  /* Article cards arrive asynchronously from the DEV.to fetch in the
     existing articles code, so watch the container instead of editing it. */
  var articles = document.getElementById('articles-container');
  if (articles) {
    var decorate = function () {
      articles.querySelectorAll('.project-card').forEach(function (card) {
        if (card.querySelector('.share-row')) return;
        var link = card.querySelector('a[href^="https://dev.to/"]');
        if (!link) return;
        var heading = card.querySelector('h3');
        card.appendChild(shareRow(link.href,
          heading ? heading.textContent.trim() : '', 'Share article:'));
      });
    };
    decorate();
    new MutationObserver(decorate).observe(articles, { childList: true });
  }

  /* ---- reading time, counted from the words actually on the page ------ */
  document.querySelectorAll('[data-reading-time]').forEach(function (el) {
    var scope = document.querySelector(el.dataset.readingTime);
    if (!scope) return;
    var clone = scope.cloneNode(true);
    clone.querySelectorAll('.share-row, script, style').forEach(function (n) {
      n.remove();
    });
    /* Join text nodes with spaces: plain textContent glues neighbouring
       elements together ("HomeLatest") and would undercount. */
    var parts = [];
    var walker = document.createTreeWalker(clone, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) parts.push(walker.currentNode.nodeValue);
    var words = (parts.join(' ').match(/\S+/g) || []).length;
    if (!words) return;
    var mins = Math.max(1, Math.round(words / 200));
    el.textContent = mins + ' min read · ' + words.toLocaleString('en') + ' words';
    el.hidden = false;
  });

  /* ---- current section, sitting quietly above the back-to-top button -- */
  var label = document.getElementById('sectionLabel');
  if (label && 'IntersectionObserver' in window) {
    var sections = Array.prototype.slice.call(
      document.querySelectorAll('main section[id]'));
    var names = {};
    sections.forEach(function (s) {
      var h = s.querySelector('h1, h2');
      names[s.id] = h ? h.textContent.replace(/\s+/g, ' ').trim() : s.id;
    });
      var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        label.textContent = '$ ~/portfolio/' + e.target.id;
        label.title = names[e.target.id] || e.target.id;
        label.classList.toggle('is-on', e.target.id !== 'home');
      });
    }, { rootMargin: '-18% 0px -78% 0px' });
    sections.forEach(function (s) { observer.observe(s); });
  }

  /* ---- footer uptime --------------------------------------------------- */
  document.querySelectorAll('[data-uptime-since]').forEach(function (el) {
    var since = new Date(el.dataset.uptimeSince);
    if (isNaN(since)) return;
    var days = Math.floor((Date.now() - since.getTime()) / 86400000);
    if (days < 0) return;
    el.textContent = 'uptime: ' + days.toLocaleString('en') +
      (days === 1 ? ' day' : ' days') +
      " since this site's first commit (" + el.dataset.uptimeLabel + ')';
  });

  /* Updated date comes from the service-worker version, which every deploy
     must bump anyway — never the visitor's today. HTML keeps a synced
     fallback for no-JS/offline (validator checks they match). */
  var upd=document.getElementById('siteUpdated');
  if(upd)fetch('/sw.js').then(r=>r.text()).then(t=>{
    var m=t.match(/VERSION='[^']*v(\d{4})(\d\d)(\d\d)/);if(!m)return;
    upd.dateTime=m[1]+'-'+m[2]+'-'+m[3];
    upd.textContent=new Date(Date.UTC(+m[1],m[2]-1,+m[3]))
      .toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
  }).catch(()=>{});
})();
