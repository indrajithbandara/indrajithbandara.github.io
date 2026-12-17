/* lab.js — the interface for /lab/. All arithmetic lives in lab-core.js;
   this file only draws it. Nothing here talks to a network: what you type
   stays in the tab, apart from a practice streak in localStorage and the
   subnet in the address bar when you ask for a shareable link. */
(function () {
  'use strict';
  var L = window.NetLab;
  if (!L) return;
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

  /* ================= 1. subnet ================= */
  var ipInput = $('ipInput'), prefixSelect = $('prefixSelect'), prefixRange = $('prefixRange');
  for (var p = 0; p <= 32; p++) {
    var o = el('option', null, '/' + p + '  ·  ' + L.formatIPv4(L.maskFromPrefix(p)));
    o.value = p; prefixSelect.appendChild(o);
  }
  /* A shared link carries its subnet in the query string. */
  var params = new URLSearchParams(location.search);
  var shared = params.get('subnet') ? L.parseCIDR(params.get('subnet')) : null;
  if (shared) {
    ipInput.value = L.formatIPv4(shared.ip);
    if (shared.prefix !== null) { prefixRange.value = shared.prefix; }
  }
  prefixSelect.value = prefixRange.value;
  var currentNet = null;

  function card(label, value, small, hero) {
    var d = el('div', hero ? 'lab-grid__hero' : null);
    d.appendChild(el('dt', null, label));
    var dd = el('dd', null, value);
    if (small) dd.appendChild(el('small', null, small));
    d.appendChild(dd);
    return d;
  }

  function drawBinary(net) {
    var view = $('binaryView'); view.replaceChildren();
    var octets = L.binaryOctets(net.ip);
    var decimals = L.formatIPv4(net.ip).split('.');
    var bit = 0;
    octets.forEach(function (octet, i) {
      var wrap = el('div', 'lab-octet');
      var bits = el('div', 'lab-octet__bits');
      octet.split('').forEach(function (b) {
        var cls = 'lab-bit ' + (bit < net.prefix ? 'lab-bit--net' : 'lab-bit--host' + (b === '1' ? ' lab-bit--on' : ''));
        bits.appendChild(el('span', cls, b));
        bit++;
      });
      wrap.appendChild(bits);
      wrap.appendChild(el('div', 'lab-octet__dec', decimals[i]));
      view.appendChild(wrap);
    });
    view.setAttribute('aria-label',
      L.formatIPv4(net.ip) + ' in binary is ' + octets.join(' ') + '. The first ' + net.prefix +
      ' bits identify the network; the remaining ' + net.hostBits + ' identify the host.');
    $('netBitsKey').textContent = net.prefix + ' network bits';
    $('hostBitsKey').textContent = net.hostBits + ' host bits';
  }

  /* The parent worth showing: the classful block when that's a sane
     picture, otherwise the block one sensible step up. */
  function drawSplit(net) {
    var view = $('splitView'); view.replaceChildren();
    var parentPrefix = net.prefix >= 24 ? 24 : net.prefix >= 16 ? 16 : net.prefix >= 8 ? 8 : null;
    if (parentPrefix === null || parentPrefix === net.prefix) {
      parentPrefix = net.prefix > 2 ? net.prefix - 2 : null;
    }
    var pos = parentPrefix === null ? null : L.positionIn(net, parentPrefix);
    if (!pos || pos.count > 256) return;
    var label = el('p', 'lab-split__label');
    label.append('Subnet ', el('strong', null, String(pos.index + 1) + ' of ' + fmt(pos.count)),
      ' inside ' + pos.parent + ' — every block here is the same size as yours');
    view.appendChild(label);
    var bar = el('div', 'lab-split__bar');
    bar.setAttribute('role', 'img');
    bar.setAttribute('aria-label', 'Yours is subnet ' + (pos.index + 1) + ' of ' + pos.count + ' inside ' + pos.parent);
    /* Beyond 64 segments the bar stops being readable, so it becomes a
       position marker rather than pretending you can count pixels. */
    var segs = Math.min(pos.count, 64);
    var mine = Math.floor(pos.index / pos.count * segs);
    for (var i = 0; i < segs; i++) bar.appendChild(el('span', 'lab-split__seg' + (i === mine ? ' lab-split__seg--me' : '')));
    view.appendChild(bar);
    var parent = L.subnet(net.network, parentPrefix);
    var ends = el('p', 'lab-split__ends');
    ends.append(el('span', null, L.formatIPv4(parent.network)), el('span', null, L.formatIPv4(parent.broadcast)));
    view.appendChild(ends);
  }

  function drawSubnet() {
    var parsed = L.parseCIDR(ipInput.value);
    var err = $('ipError');
    /* Typing "/26" into the address box should just work. */
    if (parsed && parsed.prefix !== null && ipInput.value.indexOf('/') !== -1) {
      prefixRange.value = parsed.prefix; prefixSelect.value = parsed.prefix;
      ipInput.value = L.formatIPv4(parsed.ip);
    }
    var ip = L.parseIPv4(ipInput.value);
    var prefix = Number(prefixRange.value);
    $('prefixOut').textContent = '/' + prefix;
    if (ip === null) {
      ipInput.setAttribute('aria-invalid', 'true');
      err.hidden = false;
      err.textContent = si()
        ? 'ඒක IPv4 address එකක් නෙවෙයි. 0 ඉඳන් 255 අතර අංක හතරක්, තිත් වලින් වෙන් කරලා — උදාහරණයක් විදිහට 192.168.10.55. ඉස්සරහට බින්දු දාන්නත් එපා (010 වගේ), මොකද සමහර devices ඒවා octal කියලා කියවනවා.'
        : "That isn't an IPv4 address yet — four numbers from 0 to 255, separated by dots, like 192.168.10.55. Leading zeros aren't accepted either, because some devices read 010 as octal and the two of you would mean different addresses.";
      $('subnetResult').hidden = true;
      currentNet = null;
      return;
    }
    ipInput.removeAttribute('aria-invalid');
    err.hidden = true;
    $('subnetResult').hidden = false;
    var net = currentNet = L.subnet(ip, prefix);
    document.querySelector('[data-subnet-echo]').textContent = L.formatIPv4(ip) + '/' + prefix;
    drawBinary(net); drawSplit(net);

    var c = net.classification;
    var grid = $('subnetGrid'); grid.replaceChildren();
    grid.append(
      card('Network address', L.formatIPv4(net.network), net.cidr, true),
      card('Broadcast', L.formatIPv4(net.broadcast), prefix >= 31 ? 'not reserved here' : 'everyone in this subnet'),
      card('First usable', L.formatIPv4(net.first)),
      card('Last usable', L.formatIPv4(net.last)),
      card('Usable hosts', fmt(net.usable), fmt(net.total) + ' addresses in total'),
      card('Subnet mask', L.formatIPv4(net.mask), '/' + prefix),
      card('Wildcard mask', L.formatIPv4(net.wildcard), 'what an ACL wants'),
      card('Address type', c.kind === 'public' ? 'Public' : c.kind.replace('-', ' '),
        (c.range ? c.range + ' · ' : '') + 'class ' + c.classful + ' by the old rules')
    );
    var notes = [];
    if (net.note) notes.push(net.note);
    if (net.isNetworkAddress) notes.push('The address you typed is the network address itself. It names the subnet, so no device can have it.');
    if (net.isBroadcastAddress) notes.push('The address you typed is the broadcast address. Everything in the subnet listens to it, which is exactly why nothing can own it.');
    notes.push(c.note + '.');
    $('subnetNote').textContent = notes.join(' ');
    $('ciscoConfig').textContent = L.ciscoInterface(net) + '\n!\n' + L.ciscoDhcp(net, 'LAN');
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
  function copy(text, message, status) {
    var done = function () { status.textContent = message; };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, function () { status.textContent = text; });
    } else status.textContent = text;
  }
  $('copyConfig').addEventListener('click', function () {
    copy($('ciscoConfig').textContent, si() ? 'Config එක copy කළා ✓' : 'Config copied ✓', $('subnetStatus'));
  });
  $('copyLink').addEventListener('click', function () {
    if (!currentNet) return;
    var url = location.origin + location.pathname + '?subnet=' +
      encodeURIComponent(L.formatIPv4(currentNet.ip) + '/' + currentNet.prefix) + '#subnet';
    history.replaceState(null, '', url);
    copy(url, si() ? 'Link එක copy කළා — මේ subnet එකම ඇරෙනවා ✓' : 'Link copied — it opens on exactly this subnet ✓', $('subnetStatus'));
  });
  drawSubnet();

  /* ================= 2. VLSM ================= */
  var rowsEl = $('vlsmRows');
  function addRow(name, hosts) {
    var row = el('div', 'lab-row');
    var nf = el('div', 'lab-field');
    var id = 'v' + Math.random().toString(36).slice(2, 8);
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
    rm.addEventListener('click', function () { row.remove(); drawVlsm(); });
    [ni, hi].forEach(function (i) { i.addEventListener('input', drawVlsm); });
    row.append(nf, hf, rm);
    rowsEl.appendChild(row);
  }
  function readRows() {
    return Array.from(rowsEl.querySelectorAll('.lab-row')).map(function (r, i) {
      return {
        name: r.querySelector('[data-role=name]').value.trim() || 'Network ' + (i + 1),
        hosts: Number(r.querySelector('[data-role=hosts]').value)
      };
    }).filter(function (r) { return r.hosts || r.name; });
  }
  function drawVlsm() {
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

    /* The map first: seeing the block fill up teaches more than the table. */
    var map = el('div', 'lab-vlsm-map');
    map.setAttribute('role', 'img');
    map.setAttribute('aria-label', plan.allocations.map(function (a) {
      return a.name + ' takes ' + a.subnet.cidr;
    }).join(', ') + (plan.ok && plan.freeAddresses ? ', leaving ' + plan.freeAddresses + ' addresses free' : ''));
    plan.allocations.forEach(function (a) {
      var s = el('span', null, a.subnet.total / plan.base.total > 0.09 ? a.name : '');
      s.style.flex = a.subnet.total + ' 0 0';
      s.title = a.name + ' — ' + a.subnet.cidr;
      map.appendChild(s);
    });
    if (plan.ok && plan.freeAddresses) {
      var fr = el('span', 'lab-free', plan.freeAddresses / plan.base.total > 0.09 ? 'free' : '');
      fr.style.flex = plan.freeAddresses + ' 0 0';
      map.appendChild(fr);
    }
    out.appendChild(map);
    var ends = el('p', 'lab-split__ends');
    ends.append(el('span', null, plan.base.cidr),
      el('span', null, plan.ok ? Math.round(plan.utilisation * 100) + '% of the block allocated' : 'the part that did fit'));
    out.appendChild(ends);

    var wrap = el('div', 'lab-tablewrap');
    var table = el('table', 'lab-table');
    var head = el('tr');
    ['Network', 'Subnet', 'Usable range', 'Broadcast', 'Hosts', 'Wasted'].forEach(function (h) {
      var th = el('th', null, h); th.scope = 'col'; head.appendChild(th);
    });
    var thead = el('thead'); thead.appendChild(head); table.appendChild(thead);
    var tbody = el('tbody');
    plan.allocations.forEach(function (a) {
      var tr = el('tr');
      var name = el('td'); name.append(el('strong', null, a.name), el('small', null, a.hosts + ' hosts needed'));
      var sub = el('td', 'mono', a.subnet.cidr);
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
      var pre = el('pre', 'lab-code', plan.allocations.map(function (a, i) {
        return '! ' + a.name + ' — ' + a.hosts + ' hosts\n' +
          'interface GigabitEthernet0/' + i + '\n' +
          ' description ' + a.name + '\n' +
          ' ip address ' + L.formatIPv4(a.subnet.prefix === 31 ? a.subnet.network : a.subnet.first) + ' ' + L.formatIPv4(a.subnet.mask) + '\n no shutdown';
      }).join('\n!\n'));
      pre.tabIndex = 0;
      btn.addEventListener('click', function () { copy(pre.textContent, 'Plan copied ✓', $('vlsmError').hidden ? bar.querySelector('span') : bar); });
      actions.appendChild(btn); bar.appendChild(actions);
      codeWrap.append(bar, pre); out.appendChild(codeWrap);
    }
  }
  $('vlsmAdd').addEventListener('click', function () { addRow('', ''); rowsEl.lastChild.querySelector('input').focus(); });
  $('vlsmExample').addEventListener('click', function () {
    rowsEl.replaceChildren();
    $('vlsmBase').value = '172.16.0.0/22';
    [['Computer lab', 220], ['Classrooms', 120], ['Staff room', 45], ['Library', 28], ['CCTV', 14], ['Link to router', 2]]
      .forEach(function (r) { addRow(r[0], r[1]); });
    drawVlsm();
  });
  $('vlsmBase').addEventListener('input', drawVlsm);
  $('vlsmP2p').addEventListener('change', drawVlsm);
  [['LAN A', 100], ['LAN B', 50], ['LAN C', 25], ['WAN link', 2]].forEach(function (r) { addRow(r[0], r[1]); });
  drawVlsm();

  /* ================= 3. packet journey ================= */
  /* Addresses here are documentation ranges and private space on purpose:
     a simulation shouldn't point at somebody's real infrastructure. */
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
      var h = el('h3', null, s[0]);
      h.appendChild(el('span', 'lab-hop__ttl', s[1]));
      var addr = el('p', 'lab-hop__addr'); addr.appendChild(el('b', null, s[2]));
      body.append(h, addr, el('p', null, bad ? s[4] : s[3]));
      hop.appendChild(body);
      trace.appendChild(hop);
      return hop;
    });
    $('journeyStatus').textContent = '';
    if (!animate || reduced()) {
      nodes.forEach(function (n) { n.classList.add('is-lit'); });
      return;
    }
    nodes.forEach(function (n, i) {
      journeyTimers.push(setTimeout(function () {
        n.classList.add('is-lit');
        if (i === nodes.length - 1) {
          $('journeyStatus').textContent = $('journeyDest').value === 'loop'
            ? 'Dropped, on purpose. TTL is the reason one bad route can\'t take a network down with it.'
            : 'Packet delivered ✓ — ' + nodes.length + ' steps, and your laptop noticed none of them.';
        }
      }, 250 + i * 850));
    });
  }
  $('journeyRun').addEventListener('click', function () { drawJourney(true); });
  $('journeyDest').addEventListener('change', function () { drawJourney(false); });
  drawJourney(false);

  /* ================= 4. ports + conversions ================= */
  function drawPorts() {
    var q = $('portSearch').value;
    var found = L.searchPorts(q);
    var list = $('portList'); list.replaceChildren();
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

  function drawConvert() {
    var out = $('convOut'); out.replaceChildren();
    var c = L.convert($('convValue').value, Number($('convBase').value));
    if (!c) {
      out.appendChild(card('Not a number in that base', '—', 'Binary takes 0 and 1, hex takes 0–9 and A–F, and everything here stops at 32 bits.'));
      return;
    }
    out.append(
      card('Decimal', fmt(c.decimal)),
      card('Binary', c.binaryPadded.replace(/(.{8})(?=.)/g, '$1 ')),
      card('Hex', '0x' + c.hex),
      card('As an IPv4 address', c.asIPv4, 'the same 32 bits, wearing dots')
    );
  }
  $('convValue').addEventListener('input', drawConvert);
  $('convBase').addEventListener('change', drawConvert);
  drawConvert();

  /* ================= 5. practice ================= */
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
  function newQuestion() {
    question = L.makeQuestion(Math.random, level);
    answered = false;
    var q = $('practiceQuestion'); q.replaceChildren();
    /* Put the addresses in mono, because 192.168.1.0/26 in a proportional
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
      ? (score.streak >= 5 ? '✓ ' + score.streak + ' in a row. That\'s the subnetting starting to feel automatic.' : '✓ Correct')
      : 'Not quite — the answer is ' + question.answer);
    box.append(head, el('p', null, question.explain));
    if (!right && question.net) {
      box.appendChild(el('p', null, 'Try it in the calculator at the top: ' + question.shown +
        '. Dragging the prefix one step each way usually shows where the block edges really are.'));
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

  /* Re-draw the sentences that depend on language. */
  langButtons.forEach(function (b) { b.addEventListener('click', function () { drawSubnet(); drawVlsm(); }); });
})();
