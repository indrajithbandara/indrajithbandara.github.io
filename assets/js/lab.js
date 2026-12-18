/* lab.js — the interface for the Networking Lab: the launcher at /lab/
   and one page per tool underneath it. One shared file rather than six,
   because the language toggle, the boot typing and the copy chip are
   the same everywhere, and each tool's section below only wakes up when
   its markup is on the page.

   All arithmetic lives in lab-core.js; this file only draws it. That
   separation is what lets the tests pin the maths without a browser,
   and it's why the practice questions can never disagree with the
   calculator. Nothing here talks to a network: what you type stays in
   the tab, apart from a practice streak in localStorage and the subnet
   in the address bar when you ask for a shareable link. */
(function () {
  'use strict';
  var L = window.NetLab;
  var $ = function (id) { return document.getElementById(id); };
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined && text !== null) n.textContent = text;
    return n;
  }
  var reduced = function () {
    return (window.PortfolioPreferences && window.PortfolioPreferences.reduced) ||
      matchMedia('(prefers-reduced-motion: reduce)').matches;
  };
  var fmt = function (n) { return n.toLocaleString('en-US'); };
  var tool = document.body.dataset.tool || null;

  /* ---------- language ---------- */
  var langButtons = document.querySelectorAll('[data-lab-lang]');
  function setLang(lang) {
    document.documentElement.dataset.labLang = lang;
    langButtons.forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.labLang === lang)); });
    try { localStorage.setItem('ib-lab-lang', lang); } catch (e) {}
  }
  langButtons.forEach(function (b) { b.addEventListener('click', function () { setLang(b.dataset.labLang); }); });
  try { if (localStorage.getItem('ib-lab-lang') === 'si') setLang('si'); } catch (e) {}
  var si = function () { return document.documentElement.dataset.labLang === 'si'; };
  var themeBtn = $('theme-toggle');
  if (themeBtn) themeBtn.addEventListener('click', function () {
    var P = window.PortfolioPreferences;
    if (P) P.setTheme(P.effectiveTheme === 'dark' ? 'light' : 'dark');
  });

  /* ---------- the copy chip ----------
     "$ copied ✓" plus what was copied, popping in next to the button.
     If the clipboard isn't available the chip carries the text itself,
     because a failed copy that says nothing is the worst outcome. */
  function copy(text, what, status) {
    var done = function () {
      status.className = 'lab-status is-chip';
      status.textContent = '$ copied ✓' + (what ? '  ·  ' + what : '');
      /* Restart the pop even when the same button is pressed twice. */
      status.style.animation = 'none'; void status.offsetWidth; status.style.animation = '';
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, function () {
        status.className = 'lab-status'; status.textContent = text;
      });
    } else { status.className = 'lab-status'; status.textContent = text; }
  }

  /* ---------- a tool opens ----------
     The command types itself and the window opens under it. The whole
     thing is about 600ms, any tap or key ends it immediately, and a
     tool you've already opened this session just opens — the joke is
     only funny once, and somebody flipping between the calculator and
     practice shouldn't pay for it every time. */
  (function boot() {
    var line = document.querySelector('.lab-boot'), win = document.querySelector('.lab-tool');
    if (!line || !win) return;
    var command = line.dataset.boot || '';
    var seen = false;
    try { seen = sessionStorage.getItem('ib-lab-boot-' + tool) === '1'; } catch (e) {}
    if (reduced() || seen) { line.textContent = command; line.classList.add('is-done'); return; }
    try { sessionStorage.setItem('ib-lab-boot-' + tool, '1'); } catch (e) {}
    win.classList.add('is-booting');
    line.textContent = '';
    var i = 0, timer = null, finished = false;
    function finish() {
      if (finished) return; finished = true;
      clearInterval(timer);
      line.textContent = command; line.classList.add('is-done');
      win.classList.remove('is-booting');
      removeEventListener('pointerdown', finish, true);
      removeEventListener('keydown', finish, true);
    }
    addEventListener('pointerdown', finish, true);
    addEventListener('keydown', finish, true);
    timer = setInterval(function () {
      line.textContent = command.slice(0, ++i);
      if (i >= command.length) { clearInterval(timer); timer = setTimeout(finish, 140); }
    }, 24);
  })();

  /* ================================================================
     The launcher. A terminal that behaves like one — help, ls, clear,
     history on the arrow keys, Tab to complete — and the same five
     tools as a plain list underneath for anyone who'd rather tap.
     ================================================================ */
  if ($('labTerm')) {
    var TOOLS = {
      subnet:   ['subnet/',   'Subnet calculator — drag the line, tap the bits'],
      vlsm:     ['vlsm/',     'VLSM planner — carve a block largest-first'],
      packet:   ['packet/',   "A packet's journey — ARP, NAT and TTL, simulated honestly"],
      ports:    ['ports/',    'Ports worth knowing, plus binary/decimal/hex'],
      practice: ['practice/', 'Practice — one subnetting question at a time']
    };
    var ALIASES = { calc: 'subnet', calculator: 'subnet', subnetting: 'subnet', cidr: 'subnet',
      ip: 'subnet', planner: 'vlsm', trace: 'packet', journey: 'packet', traceroute: 'packet',
      port: 'ports', convert: 'ports', binary: 'ports', hex: 'ports',
      quiz: 'practice', questions: 'practice', exam: 'practice' };

    /* v1 lived on one page, so its links still exist out there:
       /lab/?subnet=192.168.10.55/26#subnet and friends. Send those to
       the tool they meant instead of dropping people at the launcher. */
    var legacy = new URLSearchParams(location.search).get('subnet');
    var hash = location.hash.replace('#', '');
    if (legacy) { location.replace('subnet/?subnet=' + encodeURIComponent(legacy)); return; }
    if (TOOLS[hash] || hash === 'journey') {
      location.replace(TOOLS[hash === 'journey' ? 'packet' : hash][0]); return;
    }

    var out = $('labTermOut'), input = $('labTermInput');
    var history_ = [], hAt = -1;
    function print(text, cls) {
      var line = el('div', cls || null, text);
      out.appendChild(line);
      out.scrollTop = out.scrollHeight;
      return line;
    }
    function listTools() {
      Object.keys(TOOLS).forEach(function (name) {
        var line = el('div');
        var a = el('a', null, name); a.href = TOOLS[name][0];
        line.append('  ', a, el('span', 't-dim', ' — ' + TOOLS[name][1].split(' — ')[0].toLowerCase()));
        out.appendChild(line);
      });
      out.scrollTop = out.scrollHeight;
    }
    function help() {
      print('Type a tool name to open it:', 't-dim');
      listTools();
      print('  help      this list again', 't-dim');
      print('  ls        just the tools', 't-dim');
      print('  clear     wipe the screen', 't-dim');
      print('  whoami    who built this', 't-dim');
      print('  home      back to the portfolio', 't-dim');
      print('Tab completes, ↑ and ↓ walk your history. Or skip all of this and tap a card below — they do exactly the same thing.', 't-dim');
    }
    function open_(name) {
      print('opening ' + name + ' …', 't-ok');
      /* A beat, so the line is readable before the page changes. */
      setTimeout(function () { location.href = TOOLS[name][0]; }, reduced() ? 0 : 220);
    }
    function run(raw) {
      var text = raw.trim().replace(/^\$\s*/, '').replace(/^\.\//, '');
      print('$ ' + raw.trim(), 't-cmd');
      if (!text) return;
      var parts = text.split(/\s+/), cmd = parts[0].toLowerCase();
      if (cmd === 'open' || cmd === 'cd' || cmd === 'run') {
        cmd = (parts[1] || '').toLowerCase().replace(/\/$/, '');
        if (!cmd || cmd === 'lab' || cmd === '..') { print("You're already in ~/lab. Try a tool name — subnet, say.", 't-dim'); return; }
      }
      if (cmd === 'sudo') { print('You already have root here. Everything runs in your own browser.', 't-dim'); return; }
      if (TOOLS[cmd]) return open_(cmd);
      if (ALIASES[cmd]) return open_(ALIASES[cmd]);
      if (cmd === 'help' || cmd === '?' || cmd === 'man') return help();
      if (cmd === 'ls' || cmd === 'dir' || cmd === 'tools') return listTools();
      if (cmd === 'clear' || cmd === 'cls') { out.replaceChildren(); return; }
      if (cmd === 'whoami') {
        print('indrajith — a networking instructor in Diyathalawa, Sri Lanka.', 't-dim');
        print('These are the tools I teach subnetting with. No sign-up, no tracking, and they keep working offline.', 't-dim');
        return;
      }
      if (cmd === 'home' || cmd === 'exit' || cmd === 'quit') {
        location.href = document.querySelector('.lab-home').href; return;
      }
      if (cmd === 'ping') { print('64 bytes from ~/lab: icmp_seq=1 ttl=64 time=0.04 ms — it\'s your own browser, so it would be.', 't-dim'); return; }
      /* "subent" shouldn't be a dead end. */
      var near = Object.keys(TOOLS).concat(Object.keys(ALIASES)).filter(function (n) {
        return n.indexOf(cmd.slice(0, 3)) === 0 || cmd.indexOf(n.slice(0, 3)) === 0;
      })[0];
      print(cmd + ': command not found' + (near ? ' — did you mean "' + (ALIASES[near] || near) + '"?' : '. Type help to see what lives here.'), 't-err');
    }
    $('labTerm').addEventListener('submit', function (e) {
      e.preventDefault();
      if (input.value.trim()) { history_.push(input.value); hAt = history_.length; }
      run(input.value); input.value = '';
    });
    input.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowUp' && history_.length) { e.preventDefault(); hAt = Math.max(0, hAt - 1); input.value = history_[hAt] || ''; }
      else if (e.key === 'ArrowDown') { e.preventDefault(); hAt = Math.min(history_.length, hAt + 1); input.value = history_[hAt] || ''; }
      else if (e.key === 'Tab' && input.value.trim()) {
        var word = input.value.trim().toLowerCase();
        var match = Object.keys(TOOLS).concat(['help', 'ls', 'clear', 'whoami', 'home'])
          .filter(function (n) { return n.indexOf(word) === 0; });
        if (match.length === 1) { e.preventDefault(); input.value = match[0]; }
        else if (match.length > 1) { e.preventDefault(); print('$ ' + input.value, 't-cmd'); print(match.join('   '), 't-dim'); }
      }
    });
    document.querySelectorAll('[data-term-cmd]').forEach(function (b) {
      b.addEventListener('click', function () { run(b.dataset.termCmd); });
    });
    /* Tapping anywhere on the screen should land you in the prompt,
       the way a real terminal does — but not when you're selecting
       text or following one of the printed links. */
    $('labTermScreen').addEventListener('click', function (e) {
      if (!e.target.closest('a,button,input') && !String(getSelection())) input.focus();
    });
    print('Networking Lab — five tools, one at a time.', 't-ok');
    print(si() ? 'Tool එකක නම ගහලා Enter ඔබන්න, නැත්තම් යට තියෙන list එකෙන් එකක් තෝරන්න. "help" ගැහුවොත් ඔක්කොම පේනවා.'
               : 'Type a tool name and press Enter, or pick one from the list below. "help" shows everything.', 't-dim');
    listTools();
    out.scrollTop = 0;
  }

  if (!L) return;

  /* ================================================================
     1. Subnet calculator
     ================================================================ */
  if ($('ipInput')) {
    var ipInput = $('ipInput'), prefixSelect = $('prefixSelect'), prefixRange = $('prefixRange');
    for (var p = 0; p <= 32; p++) {
      var o = el('option', null, '/' + p + '  ·  ' + L.formatIPv4(L.maskFromPrefix(p)));
      o.value = p; prefixSelect.appendChild(o);
    }
    /* A shared link carries its subnet in the query string. */
    var shared = new URLSearchParams(location.search).get('subnet');
    shared = shared ? L.parseCIDR(shared) : null;
    if (shared) {
      ipInput.value = L.formatIPv4(shared.ip);
      if (shared.prefix !== null) prefixRange.value = shared.prefix;
    }
    prefixSelect.value = prefixRange.value;
    var currentNet = null, lastPrefix = null, liveTimer = null;

    /* ---- the bits, built once ----
       Rebuilding them on every change would drop keyboard focus the
       moment somebody flipped a bit, so the thirty-two buttons are
       permanent and only their faces change. Roving tabindex keeps
       them to one Tab stop; the arrow keys walk the address. */
    var binary = $('binaryView'), octetsEl = el('div', 'lab-binary__octets');
    var bitButtons = [], octetDecs = [];
    var PLACES = [128, 64, 32, 16, 8, 4, 2, 1];
    for (var oc = 0; oc < 4; oc++) {
      var wrap = el('div', 'lab-octet');
      var head = el('div', 'lab-octet__head');
      head.append(el('span', null, 'octet ' + (oc + 1)));
      var dec = el('span', 'lab-octet__dec', '0'); head.append(dec); octetDecs.push(dec);
      var bits = el('div', 'lab-octet__bits');
      for (var bi = 0; bi < 8; bi++) {
        var index = oc * 8 + bi;
        var b = el('button', 'lab-bit'); b.type = 'button';
        b.dataset.bit = index;
        b.tabIndex = index === 0 ? 0 : -1;
        b.append(el('span', 'lab-bit__face', '0'), el('span', 'lab-bit__place', String(PLACES[bi])));
        bits.appendChild(b); bitButtons.push(b);
      }
      wrap.append(head, bits); octetsEl.appendChild(wrap);
    }
    var boundary = el('span', 'lab-boundary'); boundary.setAttribute('aria-hidden', 'true');
    var packet = el('span', 'lab-packet-dot'); packet.setAttribute('aria-hidden', 'true');
    binary.append(octetsEl, boundary, packet);

    function flipBit(index) {
      var ip = L.parseIPv4(ipInput.value);
      if (ip === null) return;
      /* >>> 0 because JavaScript's bitwise operators are signed, and
         flipping bit 1 of an address shouldn't produce a negative one. */
      ipInput.value = L.formatIPv4((ip ^ (1 << (31 - index))) >>> 0);
      drawSubnet();
      var btn = bitButtons[index];
      btn.classList.remove('is-flipped'); void btn.offsetWidth; btn.classList.add('is-flipped');
    }
    bitButtons.forEach(function (b) {
      b.addEventListener('click', function () { flipBit(Number(b.dataset.bit)); });
      b.addEventListener('keydown', function (e) {
        var i = Number(b.dataset.bit), to = null;
        if (e.key === 'ArrowRight') to = Math.min(31, i + 1);
        else if (e.key === 'ArrowLeft') to = Math.max(0, i - 1);
        else if (e.key === 'ArrowDown') to = Math.min(31, i + 8);
        else if (e.key === 'ArrowUp') to = Math.max(0, i - 8);
        else if (e.key === 'Home') to = 0;
        else if (e.key === 'End') to = 31;
        if (to === null) return;
        e.preventDefault();
        bitButtons.forEach(function (x) { x.tabIndex = -1; });
        bitButtons[to].tabIndex = 0; bitButtons[to].focus();
      });
      b.addEventListener('focus', function () {
        bitButtons.forEach(function (x) { x.tabIndex = -1; }); b.tabIndex = 0;
      });
    });

    /* Where a bit sits inside the panel, for the boundary and the packet. */
    function bitBox(i) {
      var panel = binary.getBoundingClientRect(), face = bitButtons[i].firstChild.getBoundingClientRect();
      return { x: face.left - panel.left, y: face.top - panel.top, w: face.width, h: face.height };
    }
    function placeBoundary(prefix) {
      if (!binary.offsetParent && !binary.getClientRects().length) return;
      /* The line sits before bit `prefix`, or after the last bit at /32. */
      var box = bitBox(Math.min(prefix, 31));
      var btn = bitButtons[Math.min(prefix, 31)].getBoundingClientRect();
      var panel = binary.getBoundingClientRect();
      boundary.style.left = (prefix === 32 ? btn.right - panel.left : btn.left - panel.left) + 'px';
      boundary.style.top = (box.y - 7) + 'px';
      boundary.style.height = (box.h + 14) + 'px';
    }
    /* A packet runs along the bits to the new boundary. It follows the
       bit centres row by row, so on a phone it visibly turns the corner
       at each octet instead of cutting across the panel. */
    function sendPacket(prefix) {
      if (reduced() || !packet.animate) return;
      var stops = [];
      for (var i = 0; i <= Math.min(prefix, 31); i++) {
        var box = bitBox(i);
        stops.push({ left: (box.x + box.w / 2) + 'px', top: (box.y + box.h / 2) + 'px' });
      }
      if (prefix === 0) { var z = bitBox(0); stops = [{ left: z.x + 'px', top: (z.y + z.h / 2) + 'px' }]; }
      packet.getAnimations().forEach(function (a) { a.cancel(); });
      packet.animate(
        [{ opacity: 0, transform: 'scale(.5)' }].concat(
          stops.map(function (s) { return { left: s.left, top: s.top, opacity: 1, transform: 'scale(1)' }; }),
          [{ opacity: 0, transform: 'scale(1.7)' }]),
        { duration: Math.min(780, 220 + stops.length * 18), easing: 'cubic-bezier(.3,0,.2,1)' });
    }

    function drawBinary(net) {
      var octets = L.binaryOctets(net.ip), decimals = L.formatIPv4(net.ip).split('.');
      octets.forEach(function (octet, i) {
        octetDecs[i].textContent = decimals[i];
        octet.split('').forEach(function (bit, j) {
          var index = i * 8 + j, btn = bitButtons[index], isNet = index < net.prefix;
          btn.className = 'lab-bit ' + (isNet ? 'lab-bit--net' : 'lab-bit--host' + (bit === '1' ? ' lab-bit--on' : ''));
          btn.firstChild.textContent = bit;
          btn.setAttribute('aria-label', 'Bit ' + (index + 1) + ' of 32, currently ' + bit + ', ' +
            (isNet ? 'a network bit' : 'a host bit') + ', worth ' + PLACES[j] + ' in this octet. Activate to flip it to ' + (bit === '1' ? '0' : '1') + '.');
          btn.setAttribute('aria-pressed', bit === '1' ? 'true' : 'false');
        });
      });
      binary.setAttribute('aria-label',
        L.formatIPv4(net.ip) + ' in binary is ' + octets.join(' ') + '. The first ' + net.prefix +
        ' bits identify the network; the remaining ' + net.hostBits + ' identify the host. Each bit is a button.');
      $('netBitsKey').textContent = net.prefix + ' network bits';
      $('hostBitsKey').textContent = net.hostBits + ' host bits';
      placeBoundary(net.prefix);
    }
    addEventListener('resize', function () { if (currentNet) placeBoundary(currentNet.prefix); });

    /* ---- answer cards, also permanent ----
       Keeping the nodes means the script knows which values actually
       changed, so only those flash. Drag /26 to /25 and the mask,
       broadcast and host count move while the network address sits
       still — that stillness is the lesson. */
    function makeCards(container, keys) {
      var cards = {};
      keys.forEach(function (k) {
        var d = el('div');
        var dt = el('dt'), dd = el('dd'), val = el('span', 'lab-val'), small = el('small');
        dd.append(val, small); d.append(dt, dd); container.appendChild(d);
        cards[k] = { box: d, dt: dt, val: val, small: small, was: null };
      });
      return cards;
    }
    var heroCards = makeCards($('subnetAnswers'), ['network', 'broadcast', 'usable']);
    var gridCards = makeCards($('subnetGrid'), ['first', 'last', 'mask', 'wildcard', 'type']);
    function setCard(cards, key, label, value, small) {
      var c = cards[key];
      c.dt.textContent = label; c.val.textContent = value; c.small.textContent = small || '';
      c.small.hidden = !small;
      var now = value + '|' + (small || '');
      if (c.was !== null && c.was !== now && !reduced()) {
        c.box.classList.remove('is-changed'); void c.box.offsetWidth; c.box.classList.add('is-changed');
        clearTimeout(c.flashTimer);
        c.flashTimer = setTimeout(function () { c.box.classList.remove('is-changed'); }, 760);
      }
      c.was = now;
    }

    /* The parent worth showing: the classful block when that's a sane
       picture, otherwise the block one sensible step up. */
    function drawSplit(net) {
      var view = $('splitView'); view.replaceChildren();
      var parentPrefix = net.prefix >= 24 ? 24 : net.prefix >= 16 ? 16 : net.prefix >= 8 ? 8 : null;
      if (parentPrefix === null || parentPrefix === net.prefix) parentPrefix = net.prefix > 2 ? net.prefix - 2 : null;
      var pos = parentPrefix === null ? null : L.positionIn(net, parentPrefix);
      if (!pos || pos.count > 256) return;
      var label = el('p', 'lab-split__label');
      label.append('Subnet ', el('strong', null, String(pos.index + 1) + ' of ' + fmt(pos.count)),
        ' inside ' + pos.parent + ' — every block here is the same size as yours');
      view.appendChild(label);
      var bar = el('div', 'lab-split__bar');
      bar.setAttribute('role', 'img');
      bar.setAttribute('aria-label', 'Yours is subnet ' + (pos.index + 1) + ' of ' + pos.count + ' inside ' + pos.parent);
      /* Beyond 64 segments the bar stops being readable, so it becomes
         a position marker rather than pretending you can count pixels. */
      var segs = Math.min(pos.count, 64), mine = Math.floor(pos.index / pos.count * segs);
      for (var i = 0; i < segs; i++) bar.appendChild(el('span', 'lab-split__seg' + (i === mine ? ' lab-split__seg--me' : '')));
      view.appendChild(bar);
      var parent = L.subnet(net.network, parentPrefix);
      var ends = el('p', 'lab-split__ends');
      ends.append(el('span', null, L.formatIPv4(parent.network)), el('span', null, L.formatIPv4(parent.broadcast)));
      view.appendChild(ends);
    }

    function drawSubnet() {
      var parsed = L.parseCIDR(ipInput.value), err = $('ipError');
      /* Typing "/26" into the address box should just work. */
      if (parsed && parsed.prefix !== null && ipInput.value.indexOf('/') !== -1) {
        prefixRange.value = parsed.prefix; prefixSelect.value = parsed.prefix;
        ipInput.value = L.formatIPv4(parsed.ip);
      }
      var ip = L.parseIPv4(ipInput.value), prefix = Number(prefixRange.value);
      $('prefixOut').textContent = '/' + prefix;
      if (ip === null) {
        ipInput.setAttribute('aria-invalid', 'true');
        err.hidden = false;
        err.textContent = si()
          ? 'ඒක IPv4 address එකක් නෙවෙයි. 0 ඉඳන් 255 අතර අංක හතරක්, තිත් වලින් වෙන් කරලා — උදාහරණයක් විදිහට 192.168.10.55. ඉස්සරහට බින්දු දාන්නත් එපා (010 වගේ), මොකද සමහර devices ඒවා octal කියලා කියවනවා.'
          : "That isn't an IPv4 address yet — four numbers from 0 to 255, separated by dots, like 192.168.10.55. Leading zeros aren't accepted either, because some devices read 010 as octal and the two of you would mean different addresses.";
        $('subnetResult').hidden = true; currentNet = null; return;
      }
      ipInput.removeAttribute('aria-invalid'); err.hidden = true;
      $('subnetResult').hidden = false;
      var net = currentNet = L.subnet(ip, prefix);
      document.querySelector('[data-subnet-echo]').textContent = L.formatIPv4(ip) + '/' + prefix;
      drawBinary(net); drawSplit(net);
      if (lastPrefix !== null && lastPrefix !== prefix) sendPacket(prefix);
      lastPrefix = prefix;

      var c = net.classification;
      setCard(heroCards, 'network', 'Network address', L.formatIPv4(net.network), net.cidr);
      setCard(heroCards, 'broadcast', 'Broadcast', L.formatIPv4(net.broadcast),
        prefix >= 31 ? 'not reserved here' : 'everyone in this subnet');
      setCard(heroCards, 'usable', 'Usable hosts', fmt(net.usable), fmt(net.total) + ' addresses in total');
      setCard(gridCards, 'first', 'First usable', L.formatIPv4(net.first));
      setCard(gridCards, 'last', 'Last usable', L.formatIPv4(net.last));
      setCard(gridCards, 'mask', 'Subnet mask', L.formatIPv4(net.mask), '/' + prefix);
      setCard(gridCards, 'wildcard', 'Wildcard mask', L.formatIPv4(net.wildcard), 'what an ACL wants');
      setCard(gridCards, 'type', 'Address type', c.kind === 'public' ? 'Public' : c.kind.replace('-', ' '),
        (c.range ? c.range + ' · ' : '') + 'class ' + c.classful + ' by the old rules');

      var notes = [];
      if (net.note) notes.push(net.note);
      if (net.isNetworkAddress) notes.push('The address you typed is the network address itself. It names the subnet, so no device can have it.');
      if (net.isBroadcastAddress) notes.push('The address you typed is the broadcast address. Everything in the subnet listens to it, which is exactly why nothing can own it.');
      notes.push(c.note + '.');
      $('subnetNote').textContent = notes.join(' ');
      $('ciscoConfig').textContent = L.ciscoInterface(net) + '\n!\n' + L.ciscoDhcp(net, 'LAN');
      /* One calm sentence for screen readers, after the dragging stops,
         instead of eight cards shouting over each other. */
      clearTimeout(liveTimer);
      liveTimer = setTimeout(function () {
        $('subnetLive').textContent = net.cidr + ': network ' + L.formatIPv4(net.network) +
          ', broadcast ' + L.formatIPv4(net.broadcast) + ', ' + fmt(net.usable) + ' usable hosts.';
      }, 650);
    }

    ipInput.addEventListener('input', drawSubnet);
    prefixRange.addEventListener('input', function () { prefixSelect.value = prefixRange.value; drawSubnet(); });
    prefixSelect.addEventListener('change', function () { prefixRange.value = prefixSelect.value; drawSubnet(); });
    document.querySelectorAll('[data-preset]').forEach(function (b) {
      b.addEventListener('click', function () {
        var v = L.parseCIDR(b.dataset.preset);
        ipInput.value = L.formatIPv4(v.ip);
        prefixRange.value = v.prefix; prefixSelect.value = v.prefix;
        drawSubnet();
      });
    });
    $('copyConfig').addEventListener('click', function () {
      copy($('ciscoConfig').textContent, si() ? 'config එක' : 'the Cisco config', $('subnetStatus'));
    });
    $('copyLink').addEventListener('click', function () {
      if (!currentNet) return;
      var url = location.origin + location.pathname + '?subnet=' +
        encodeURIComponent(L.formatIPv4(currentNet.ip) + '/' + currentNet.prefix);
      history.replaceState(null, '', url);
      copy(url, si() ? 'මේ subnet එකම ඇරෙන link එක' : 'a link that opens on exactly this subnet', $('subnetStatus'));
    });
    drawSubnet();
    /* The boundary needs real layout, which the boot animation may not
       have given it yet on a slow first paint. */
    requestAnimationFrame(function () { if (currentNet) placeBoundary(currentNet.prefix); });
    langButtons.forEach(function (b) { b.addEventListener('click', drawSubnet); });
  }

  /* ================================================================
     2. VLSM planner
     ================================================================ */
  if ($('vlsmRows')) {
    var rowsEl = $('vlsmRows');
    function addRow(name, hosts) {
      var row = el('div', 'lab-row');
      var id = 'v' + Math.random().toString(36).slice(2, 8);
      var nf = el('div', 'lab-field');
      var nl = el('label', null, 'Network'); nl.htmlFor = id;
      var ni = el('input'); ni.id = id; ni.value = name || ''; ni.dataset.role = 'name'; ni.autocomplete = 'off';
      nf.append(nl, ni);
      var hf = el('div', 'lab-field');
      var hl = el('label', null, 'Hosts'); hl.htmlFor = id + 'h';
      var hi = el('input'); hi.id = id + 'h'; hi.value = hosts || ''; hi.dataset.role = 'hosts';
      hi.inputMode = 'numeric'; hi.autocomplete = 'off';
      hf.append(hl, hi);
      var rm = el('button', null, '×'); rm.type = 'button';
      rm.setAttribute('aria-label', 'Remove ' + (name || 'this network'));
      rm.addEventListener('click', function () { row.remove(); drawVlsm(true); });
      [ni, hi].forEach(function (i) { i.addEventListener('input', function () { drawVlsm(false); }); });
      row.append(nf, hf, rm);
      rowsEl.appendChild(row);
    }
    function readRows() {
      return Array.from(rowsEl.querySelectorAll('.lab-row')).map(function (r, i) {
        return { name: r.querySelector('[data-role=name]').value.trim() || 'Network ' + (i + 1),
                 hosts: Number(r.querySelector('[data-role=hosts]').value) };
      }).filter(function (r) { return r.hosts || r.name; });
    }
    function stat(label, value) {
      var d = el('div'); d.append(el('dt', null, label), el('dd', null, value)); return d;
    }
    function drawVlsm(animate) {
      var out = $('vlsmResult'), err = $('vlsmError');
      var base = L.parseCIDR($('vlsmBase').value);
      out.replaceChildren();
      if (!base || base.prefix === null) {
        err.hidden = false;
        err.textContent = si() ? 'Base network එක CIDR විදිහට ලියන්න — 192.168.1.0/24 වගේ.'
          : 'Write the base network in CIDR, like 192.168.1.0/24. Without the prefix there\'s no way to know how much space you have.';
        return;
      }
      var plan = L.vlsm(base.ip, base.prefix, readRows(), { pointToPoint: $('vlsmP2p').checked });
      err.hidden = plan.ok;
      if (!plan.ok) err.textContent = plan.error;
      if (!plan.allocations || !plan.allocations.length) return;
      var entering = animate && !reduced();

      var stats = el('dl', 'lab-vlsm-stats');
      stats.append(
        stat('Block allocated', plan.ok ? Math.round(plan.utilisation * 100) + '%' : 'doesn\'t fit'),
        stat('Networks', String(plan.allocations.length)),
        stat('Addresses free', plan.ok ? fmt(plan.freeAddresses) : '0'));
      out.appendChild(stats);

      /* The map first: seeing the block fill up teaches more than the table. */
      var map = el('div', 'lab-vlsm-map' + (entering ? ' is-entering' : ''));
      map.setAttribute('role', 'img');
      map.setAttribute('aria-label', plan.allocations.map(function (a) {
        return a.name + ' takes ' + a.subnet.cidr;
      }).join(', ') + (plan.ok && plan.freeAddresses ? ', leaving ' + plan.freeAddresses + ' addresses free' : ''));
      plan.allocations.forEach(function (a, i) {
        var s = el('span', null, a.subnet.total / plan.base.total > 0.09 ? a.name : '');
        s.style.flex = a.subnet.total + ' 0 0';
        s.style.setProperty('--d', i);
        s.title = a.name + ' — ' + a.subnet.cidr;
        map.appendChild(s);
      });
      if (plan.ok && plan.freeAddresses) {
        var fr = el('span', 'lab-free', plan.freeAddresses / plan.base.total > 0.09 ? 'free' : '');
        fr.style.flex = plan.freeAddresses + ' 0 0';
        fr.style.setProperty('--d', plan.allocations.length);
        map.appendChild(fr);
      }
      out.appendChild(map);
      var ends = el('p', 'lab-split__ends');
      ends.append(el('span', null, plan.base.cidr),
        el('span', null, plan.ok ? 'carved largest-first, left to right' : 'the part that did fit'));
      out.appendChild(ends);

      var wrap = el('div', 'lab-tablewrap');
      var table = el('table', 'lab-table' + (entering ? ' is-entering' : ''));
      var head = el('tr');
      ['Network', 'Subnet', 'Usable range', 'Broadcast', 'Hosts', 'Wasted'].forEach(function (h) {
        var th = el('th', null, h); th.scope = 'col'; head.appendChild(th);
      });
      var thead = el('thead'); thead.appendChild(head); table.appendChild(thead);
      var tbody = el('tbody');
      plan.allocations.forEach(function (a, i) {
        var tr = el('tr'); tr.style.setProperty('--d', i);
        var name = el('td'); name.append(el('strong', null, a.name), el('small', null, a.hosts + ' hosts needed'));
        var sub = el('td', 'mono'); sub.appendChild(el('span', 'lab-cidr', a.subnet.cidr));
        sub.appendChild(el('small', null, L.formatIPv4(a.subnet.mask)));
        var range = el('td', 'mono', L.formatIPv4(a.subnet.first) + ' – ' + L.formatIPv4(a.subnet.last));
        var bc = el('td', 'mono', L.formatIPv4(a.subnet.broadcast));
        var hosts = el('td', 'mono', fmt(a.subnet.usable));
        var waste = el('td');
        waste.appendChild(el('span', null, fmt(a.wasted) + (a.wasted === 1 ? ' address' : ' addresses')));
        var meter = el('div', 'lab-meter');
        var fill = el('i'); fill.style.width = Math.round(a.efficiency * 100) + '%';
        meter.appendChild(fill); waste.appendChild(meter);
        waste.appendChild(el('small', null, Math.round(a.efficiency * 100) + '% used'));
        [[name,'Network'],[sub,'Subnet'],[range,'Usable range'],[bc,'Broadcast'],[hosts,'Usable hosts'],[waste,'Wasted']]
          .forEach(function (pair) { pair[0].dataset.label = pair[1]; });
        tr.append(name, sub, range, bc, hosts, waste);
        tbody.appendChild(tr);
      });
      table.appendChild(tbody); wrap.appendChild(table); out.appendChild(wrap);

      if (plan.ok) {
        var note = el('p', 'lab-note');
        note.textContent = plan.freeAddresses
          ? fmt(plan.freeAddresses) + ' addresses are still free, and they aren\'t confetti — the largest clean blocks left are ' +
            plan.free.map(function (b) { return b.cidr; }).join(', ') +
            '. That\'s what largest-first buys you: the leftovers stay usable.'
          : 'A perfect fit — every address in ' + plan.base.cidr + ' is spoken for. In real life, leave yourself room to grow.';
        out.appendChild(note);
        var codeWrap = el('div', 'lab-codewrap');
        var bar = el('div', 'lab-codebar');
        bar.appendChild(el('span', null, '$ the whole plan as config'));
        var actions = el('span', 'lab-codebar__actions');
        var btn = el('button', null, 'copy plan'); btn.type = 'button';
        var status = el('p', 'lab-status'); status.setAttribute('role', 'status');
        var pre = el('pre', 'lab-code', plan.allocations.map(function (a, i) {
          return '! ' + a.name + ' — ' + a.hosts + ' hosts\n' +
            'interface GigabitEthernet0/' + i + '\n' +
            ' description ' + a.name + '\n' +
            ' ip address ' + L.formatIPv4(a.subnet.prefix === 31 ? a.subnet.network : a.subnet.first) + ' ' + L.formatIPv4(a.subnet.mask) + '\n no shutdown';
        }).join('\n!\n'));
        pre.tabIndex = 0;
        btn.addEventListener('click', function () { copy(pre.textContent, 'the whole plan as Cisco config', status); });
        actions.appendChild(btn); bar.appendChild(actions);
        codeWrap.append(bar, pre); out.append(codeWrap, status);
      }
    }
    $('vlsmAdd').addEventListener('click', function () { addRow('', ''); rowsEl.lastChild.querySelector('input').focus(); });
    $('vlsmExample').addEventListener('click', function () {
      rowsEl.replaceChildren();
      $('vlsmBase').value = '172.16.0.0/22';
      [['Computer lab', 220], ['Classrooms', 120], ['Staff room', 45], ['Library', 28], ['CCTV', 14], ['Link to router', 2]]
        .forEach(function (r) { addRow(r[0], r[1]); });
      drawVlsm(true);
    });
    $('vlsmBase').addEventListener('input', function () { drawVlsm(false); });
    $('vlsmP2p').addEventListener('change', function () { drawVlsm(true); });
    [['LAN A', 100], ['LAN B', 50], ['LAN C', 25], ['WAN link', 2]].forEach(function (r) { addRow(r[0], r[1]); });
    drawVlsm(true);
    langButtons.forEach(function (b) { b.addEventListener('click', function () { drawVlsm(false); }); });
  }

  /* ================================================================
     3. A packet's journey — a simulation, labelled as one.
     Addresses here are documentation ranges and private space on
     purpose: a simulation shouldn't point at somebody's real
     infrastructure.
     ================================================================ */
  if ($('journeyTrace')) {
    var JOURNEYS = {
      internet: [
        ['Your laptop decides where this goes', 'TTL 64', '192.168.1.55 → 203.0.113.10',
         'First the laptop does the subnet maths from tool 01: is 203.0.113.10 inside 192.168.1.0/24? It isn\'t, so the packet can\'t be delivered directly. That one comparison is the whole reason default gateways exist, and the laptop now addresses the frame to the router while keeping the website as the IP destination.'],
        ['ARP, the step nobody remembers', 'TTL 64', '"Who has 192.168.1.1?"',
         'The laptop knows the gateway\'s IP address but Ethernet needs a MAC address. So it broadcasts an ARP request to the entire LAN, the router answers with its hardware address, and both sides cache the result. Half of all "the network is down" mysteries live in a stale ARP cache.'],
        ['The switch does one thing, very fast', 'TTL 64', 'MAC → port 7',
         'A switch doesn\'t read IP addresses at all here. It looks at the destination MAC, checks the table it built by watching traffic go past, and sends the frame out of exactly one port. TTL doesn\'t change, because switches aren\'t hops.'],
        ['The router rewrites you', 'TTL 63', '192.168.1.55:51000 → 198.51.100.7:51000',
         'Here\'s the moment worth understanding. 192.168.1.55 means nothing on the internet — millions of homes use it — so NAT swaps in the router\'s public address and writes down the pairing, so the reply can find its way back to your laptop and not your phone. The router also drops TTL by one, strips the old Ethernet frame, and builds a new one for the next link.'],
        ['Your ISP, and the long haul', 'TTL 62 → 58', 'Colombo → Singapore',
         'Several routers you\'ll never see each do the same small job: read the destination, find the longest matching route, decrement TTL, forward. Nobody along the way knows or cares what\'s inside the packet. From Sri Lanka most traffic still heads for Singapore or India first, which is why a server in Colombo feels instant and one in Frankfurt doesn\'t.'],
        ['Arrival, and the reply', 'TTL 58', '203.0.113.10 ✓ delivered',
         'The server accepts the packet because the destination matches, hands the payload to port 443, and answers. The reply travels back to 198.51.100.7, where your router looks up the NAT entry it made earlier and quietly restores 192.168.1.55. Your laptop never learns any of this happened.']
      ],
      lan: [
        ['The maths says "same subnet"', 'TTL 64', '192.168.1.55 → 192.168.1.200',
         'Both addresses sit inside 192.168.1.0/24, so the laptop skips the gateway entirely. This is the fork in the road that subnetting controls: get the mask wrong on one device and it will send local traffic to the router, or refuse to send it anywhere.'],
        ['ARP asks the whole room', 'TTL 64', '"Who has 192.168.1.200?"',
         'The request goes to the broadcast address, so every device on the LAN hears it and all but one ignore it. The printer answers with its MAC address. Broadcasts like this are exactly what VLANs exist to contain.'],
        ['One switch, no router', 'TTL 64', 'port 3 → port 19',
         'The switch forwards the frame directly. No NAT, no routing table, and TTL arrives untouched at 64 — a handy clue, by the way: if you ping something and TTL comes back at its starting value, you\'re on the same segment.'],
        ['The printer prints', 'TTL 64', '192.168.1.200 ✓ delivered',
         'Three steps instead of six, and none of them left the building. When a printer "works from one floor but not another", the difference between these two journeys is usually where the fault is hiding.']
      ],
      loop: [
        ['A route points the wrong way', 'TTL 64', '10.0.0.5 → 172.16.9.9',
         'Two routers have each been told the other one knows the way to 172.16.9.9. Neither is lying exactly; they\'re both following configuration a human wrote.'],
        ['Router A forwards it', 'TTL 63', 'A → B',
         'A decrements TTL and hands the packet to B, confident that B is closer.'],
        ['Router B sends it back', 'TTL 62', 'B → A',
         'B does the same thing in reverse. Without TTL this packet would now bounce between them forever, and so would every packet behind it.'],
        ['Sixty-two laps later', 'TTL 1', 'A → B → A → B…',
         'The packet is burning bandwidth on that link, but it\'s also counting down. Every router it meets takes one off, whether it makes progress or not.'],
        ['TTL hits zero', 'TTL 0', 'ICMP Time Exceeded', 'bad',
         'The router drops the packet and sends an ICMP Time Exceeded back to the sender. That message is the entire trick behind traceroute: send packets with TTL 1, then 2, then 3, and each router along the path is forced to introduce itself.']
      ]
    };
    var journeyTimers = [];
    function drawJourney(animate) {
      journeyTimers.forEach(clearTimeout); journeyTimers = [];
      var trace = $('journeyTrace'); trace.replaceChildren();
      var steps = JOURNEYS[$('journeyDest').value];
      var nodes = steps.map(function (s) {
        var bad = s[3] === 'bad';
        var hop = el('div', 'lab-hop' + (bad ? ' is-bad' : ''));
        hop.appendChild(el('span', 'lab-hop__node'));
        var body = el('div');
        var h = el('h2', null, s[0]);
        h.appendChild(el('span', 'lab-hop__ttl', s[1]));
        var addr = el('p', 'lab-hop__addr'); addr.appendChild(el('b', null, s[2]));
        body.append(h, addr, el('p', null, bad ? s[4] : s[3]));
        hop.appendChild(body);
        trace.appendChild(hop);
        return hop;
      });
      /* The packet itself, riding the trace line from hop to hop. */
      var dot = el('span', 'lab-packet-dot'); dot.setAttribute('aria-hidden', 'true');
      trace.appendChild(dot);
      $('journeyStatus').textContent = '';
      $('journeyStatus').className = 'lab-status';
      var verdict = function () {
        $('journeyStatus').className = 'lab-status is-chip';
        $('journeyStatus').textContent = $('journeyDest').value === 'loop'
          ? '$ TTL 0 — dropped on purpose. TTL is why one bad route can\'t take a network down with it.'
          : '$ packet delivered ✓ — ' + nodes.length + ' steps, and your laptop noticed none of them.';
      };
      if (!animate || reduced()) {
        nodes.forEach(function (n) { n.classList.add('is-lit'); });
        if (animate) verdict();
        return;
      }
      var stepMs = 820;
      nodes.forEach(function (n, i) {
        journeyTimers.push(setTimeout(function () {
          n.classList.add('is-lit');
          var node = n.querySelector('.lab-hop__node').getBoundingClientRect();
          var box = trace.getBoundingClientRect();
          var y = (node.top - box.top + node.height / 2) + 'px';
          if (dot.animate) {
            var from = dot.style.top || y;
            dot.animate([{ top: from, opacity: 1 }, { top: y, opacity: 1 }],
              { duration: i ? stepMs * 0.72 : 1, easing: 'cubic-bezier(.3,0,.2,1)', fill: 'forwards' });
          }
          dot.style.top = y; dot.style.opacity = '1';
          if (i === nodes.length - 1) {
            journeyTimers.push(setTimeout(function () {
              if (dot.animate) dot.animate([{ opacity: 1, transform: 'scale(1)' },
                { opacity: 0, transform: 'scale(2.2)' }], { duration: 460, fill: 'forwards' });
              verdict();
            }, stepMs * 0.6));
          }
        }, 200 + i * stepMs));
      });
    }
    $('journeyRun').addEventListener('click', function () { drawJourney(true); });
    $('journeyDest').addEventListener('change', function () { drawJourney(false); });
    drawJourney(false);
  }

  /* ================================================================
     4. Ports and conversions
     ================================================================ */
  if ($('portList')) {
    function drawPorts() {
      var q = $('portSearch').value, found = L.searchPorts(q), list = $('portList');
      list.replaceChildren();
      found.forEach(function (p) {
        var li = el('li', 'lab-port');
        var top = el('div', 'lab-port__top');
        top.append(el('span', 'lab-port__n', String(p.port)), el('span', 'lab-port__s', p.service),
          el('span', 'lab-port__p', p.protocol));
        li.append(top, el('p', null, p.why));
        list.appendChild(li);
      });
      $('portStatus').textContent = !q
        ? found.length + ' ports — the set worth carrying in your head'
        : found.length ? found.length + (found.length === 1 ? ' match' : ' matches') + ' for "' + q + '"'
        : 'Nothing here for "' + q + '". It may still be a real port; this list keeps to the ones you\'ll be examined on.';
    }
    $('portSearch').addEventListener('input', drawPorts);
    drawPorts();

    function convertCard(label, value, small) {
      var d = el('div'); d.appendChild(el('dt', null, label));
      var dd = el('dd'); dd.appendChild(el('span', 'lab-val', value));
      if (small) dd.appendChild(el('small', null, small));
      d.appendChild(dd); return d;
    }
    function drawConvert() {
      var out = $('convOut'); out.replaceChildren();
      var c = L.convert($('convValue').value, Number($('convBase').value));
      if (!c) {
        out.appendChild(convertCard('Not a number in that base', '—', 'Binary takes 0 and 1, hex takes 0–9 and A–F, and everything here stops at 32 bits.'));
        return;
      }
      out.append(
        convertCard('Decimal', fmt(c.decimal)),
        convertCard('Binary', c.binaryPadded.replace(/(.{8})(?=.)/g, '$1 ')),
        convertCard('Hex', '0x' + c.hex),
        convertCard('As an IPv4 address', c.asIPv4, 'the same 32 bits, wearing dots'));
    }
    $('convValue').addEventListener('input', drawConvert);
    $('convBase').addEventListener('change', drawConvert);
    drawConvert();
  }

  /* ================================================================
     5. Practice
     ================================================================ */
  if ($('practiceForm')) {
    var level = 'medium', question = null, answered = false;
    var score = { streak: 0, best: 0, right: 0, total: 0 };
    try { Object.assign(score, JSON.parse(localStorage.getItem('ib-lab-practice') || '{}')); } catch (e) {}
    function saveScore() { try { localStorage.setItem('ib-lab-practice', JSON.stringify(score)); } catch (e) {} }
    function drawScore() {
      var s = $('practiceScore'); s.replaceChildren();
      [[score.streak, 'streak'], [score.best, 'best streak'],
       [score.total ? Math.round(score.right / score.total * 100) + '%' : '—', 'correct'],
       [score.total, 'answered']].forEach(function (pair) {
        var d = el('div');
        d.append(el('strong', null, String(pair[0])), el('span', null, pair[1]));
        s.appendChild(d);
      });
    }
    /* The verdict, drawn as the thing the packet page teaches: a
       packet that either makes it across the hops or runs out of TTL
       part-way and drops. Reduced motion gets the end state, which
       still tells the same story. */
    function ttlTrace(right) {
      var wrap = el('div', 'lab-ttl' + (right ? '' : ' is-wrong'));
      wrap.setAttribute('aria-hidden', 'true');
      var hops = [];
      [0, 25, 50, 75, 100].forEach(function (at, i) {
        var h = el('span', 'lab-ttl__hop');
        h.style.left = 'calc(' + at + '% + ' + (8 - at * 0.16) + 'px)';
        wrap.appendChild(h); hops.push(h);
      });
      var you = el('span', 'lab-ttl__label', 'you'); you.style.left = '0';
      var dest = el('span', 'lab-ttl__label', right ? 'delivered ✓' : 'TTL 0 — dropped');
      dest.style.right = '0';
      var pkt = el('span', 'lab-ttl__packet');
      wrap.append(you, dest, pkt);
      var endLeft = right ? 'calc(100% - 8px)' : '62%';
      var lit = right ? 5 : 3;
      var settle = function () {
        hops.forEach(function (h, i) { if (i < lit) h.classList.add('is-lit'); });
        pkt.style.left = endLeft;
        if (!right) { pkt.style.top = '44px'; pkt.style.opacity = '.55'; pkt.style.transform = 'rotate(38deg)'; }
      };
      if (reduced() || !pkt.animate) { settle(); return wrap; }
      requestAnimationFrame(function () {
        hops.forEach(function (h, i) {
          if (i < lit) setTimeout(function () { h.classList.add('is-lit'); }, 90 + i * 150);
        });
        var frames = right
          ? [{ left: '8px', top: '20px', opacity: 1, transform: 'none' },
             { left: endLeft, top: '20px', opacity: 1, transform: 'none', offset: .82 },
             { left: endLeft, top: '20px', opacity: 1, transform: 'scale(1.45)' },
             { left: endLeft, top: '20px', opacity: 1, transform: 'scale(1)' }]
          : [{ left: '8px', top: '20px', opacity: 1, transform: 'none' },
             { left: endLeft, top: '20px', opacity: 1, transform: 'none', offset: .62 },
             { left: '65%', top: '46px', opacity: .55, transform: 'rotate(38deg)' }];
        var anim = pkt.animate(frames, { duration: right ? 900 : 850, easing: 'cubic-bezier(.3,0,.2,1)', fill: 'forwards' });
        anim.onfinish = settle;
      });
      return wrap;
    }
    function newQuestion() {
      question = L.makeQuestion(Math.random, level);
      answered = false;
      var q = $('practiceQuestion'); q.replaceChildren();
      /* Addresses in mono, because 192.168.1.0/26 in a proportional
         font is genuinely harder to read under time pressure. */
      question.prompt.split(/(\d+\.\d+\.\d+\.\d+(?:\/\d+)?|\/\d+)/).forEach(function (part) {
        q.appendChild(/^\d+\.|^\//.test(part) ? el('code', null, part) : document.createTextNode(part));
      });
      $('practiceInput').value = '';
      $('practiceInput').placeholder = question.type === 'ip' ? '192.168.1.0'
        : question.type === 'prefix' ? '/26' : question.type === 'yesno' ? 'yes or no' : '62';
      $('practiceVerdict').replaceChildren();
      $('practiceCheck').hidden = false;
      $('practiceNext').hidden = true;
    }
    document.querySelectorAll('[data-level]').forEach(function (b) {
      b.addEventListener('click', function () {
        level = b.dataset.level;
        document.querySelectorAll('[data-level]').forEach(function (x) {
          x.setAttribute('aria-pressed', String(x === b));
        });
        newQuestion();
      });
    });
    $('practiceForm').addEventListener('submit', function (e) {
      e.preventDefault();
      if (answered) { newQuestion(); return; }
      var given = $('practiceInput').value;
      if (!given.trim()) { $('practiceInput').focus(); return; }
      answered = true;
      var right = L.checkAnswer(question, given);
      score.total++;
      if (right) { score.right++; score.streak++; score.best = Math.max(score.best, score.streak); }
      else score.streak = 0;
      saveScore(); drawScore();
      var v = $('practiceVerdict'); v.replaceChildren();
      var box = el('div', right ? 'is-right' : 'is-wrong');
      var head = el('strong', null, right
        ? (score.streak >= 5 ? '✓ ' + score.streak + ' in a row. That\'s the subnetting starting to feel automatic.' : '✓ Correct — packet delivered')
        : 'TTL expired. Not quite — the answer is ' + question.answer);
      box.append(head, ttlTrace(right), el('p', null, question.explain));
      if (!right && question.net) {
        var p = el('p');
        var a = el('a', null, 'Open ' + question.shown + ' in the calculator');
        a.href = '../subnet/?subnet=' + encodeURIComponent(question.shown);
        p.append(a, document.createTextNode(' and drag the prefix one step each way. That usually shows where the block edges really are.'));
        box.appendChild(p);
      }
      v.appendChild(box);
      $('practiceCheck').hidden = true;
      $('practiceNext').hidden = false;
      $('practiceNext').focus();
    });
    $('practiceNext').addEventListener('click', function () { newQuestion(); $('practiceInput').focus(); });
    $('practiceReset').addEventListener('click', function () {
      score = { streak: 0, best: 0, right: 0, total: 0 }; saveScore(); drawScore(); newQuestion();
    });
    drawScore(); newQuestion();
  }
})();
