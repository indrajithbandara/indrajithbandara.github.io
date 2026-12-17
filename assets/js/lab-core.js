/* NetLab core — the IPv4 mathematics behind /lab/, with no DOM in it.
   The same file ships in the standalone networking-lab repository, and
   tools/lab-test.mjs exercises it directly in Node, so what the page
   shows is exactly what the tests proved.

   Conventions worth knowing before you change anything here:
   - Addresses are unsigned 32-bit numbers. JavaScript bitwise operators
     are signed, so every result gets >>> 0 before it escapes.
   - /31 follows RFC 3021: two addresses, both usable, no network or
     broadcast address to spare. /32 is a single host route.
   - Usable hosts is never negative and never a lie about /31 or /32. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.NetLab = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* ---------- parsing ---------- */

  /* Strict dotted quad. Rejects leading zeros ("010.0.0.1") on purpose:
     some stacks read those as octal, and a teaching tool shouldn't
     quietly accept an address two devices would read differently. */
  function parseIPv4(text) {
    if (typeof text !== 'string') return null;
    var parts = text.trim().split('.');
    if (parts.length !== 4) return null;
    var n = 0;
    for (var i = 0; i < 4; i++) {
      var p = parts[i];
      if (!/^(0|[1-9]\d{0,2})$/.test(p)) return null;
      var v = Number(p);
      if (v > 255) return null;
      n = n * 256 + v;
    }
    return n >>> 0;
  }

  function formatIPv4(n) {
    n = n >>> 0;
    return [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join('.');
  }

  /* "192.168.1.10/24" -> {ip, prefix}. A missing prefix is reported as
     null rather than guessed from the old classful rules. */
  function parseCIDR(text) {
    if (typeof text !== 'string') return null;
    var bits = text.trim().split('/');
    if (bits.length > 2) return null;
    var ip = parseIPv4(bits[0]);
    if (ip === null) return null;
    if (bits.length === 1) return { ip: ip, prefix: null };
    if (!/^(0|[1-9]\d?)$/.test(bits[1].trim())) return null;
    var prefix = Number(bits[1]);
    if (prefix > 32) return null;
    return { ip: ip, prefix: prefix };
  }

  function maskFromPrefix(prefix) {
    if (prefix === 0) return 0;
    return (0xFFFFFFFF << (32 - prefix)) >>> 0;
  }

  /* A mask is only a mask when its ones are contiguous. 255.0.255.0
     parses as an address, but it isn't a subnet mask anyone can use. */
  function prefixFromMask(mask) {
    mask = mask >>> 0;
    for (var p = 0; p <= 32; p++) if (maskFromPrefix(p) === mask) return p;
    return null;
  }

  /* ---------- classification ---------- */

  /* Special-purpose ranges from the IANA registry (RFC 6890 and friends),
     kept to the ones a CCNA student will actually meet. Order matters:
     the narrow ranges come before anything that would swallow them. */
  var SPECIAL = [
    ['0.0.0.0', 8, 'software', '"This network" (RFC 1122) — a host that doesn\'t know its address yet'],
    ['10.0.0.0', 8, 'private', 'Private use (RFC 1918)'],
    ['100.64.0.0', 10, 'cgnat', 'Shared address space (RFC 6598) — carrier-grade NAT inside an ISP'],
    ['127.0.0.0', 8, 'loopback', 'Loopback — traffic that never leaves the device'],
    ['169.254.0.0', 16, 'link-local', 'Link-local (RFC 3927) — what a host gives itself when DHCP doesn\'t answer'],
    ['172.16.0.0', 12, 'private', 'Private use (RFC 1918)'],
    ['192.0.0.0', 24, 'protocol', 'IETF protocol assignments'],
    ['192.0.2.0', 24, 'documentation', 'TEST-NET-1 (RFC 5737) — documentation only, never routed'],
    ['192.88.99.0', 24, 'protocol', '6to4 relay anycast (deprecated)'],
    ['192.168.0.0', 16, 'private', 'Private use (RFC 1918)'],
    ['198.18.0.0', 15, 'benchmarking', 'Benchmarking (RFC 2544)'],
    ['198.51.100.0', 24, 'documentation', 'TEST-NET-2 (RFC 5737) — documentation only'],
    ['203.0.113.0', 24, 'documentation', 'TEST-NET-3 (RFC 5737) — documentation only'],
    ['224.0.0.0', 4, 'multicast', 'Multicast (RFC 5771) — one sender, a group of listeners'],
    ['240.0.0.0', 4, 'reserved', 'Reserved for future use'],
    ['255.255.255.255', 32, 'broadcast', 'Limited broadcast — everyone on this link, and no further']
  ].map(function (r) {
    return { base: parseIPv4(r[0]), prefix: r[1], kind: r[2], note: r[3] };
  });

  function inRange(ip, base, prefix) {
    var m = maskFromPrefix(prefix);
    return ((ip & m) >>> 0) === ((base & m) >>> 0);
  }

  function classify(ip) {
    ip = ip >>> 0;
    var first = (ip >>> 24) & 255;
    var cls = first < 128 ? 'A' : first < 192 ? 'B' : first < 224 ? 'C' : first < 240 ? 'D' : 'E';
    /* 255.255.255.255 sits inside 240/4, so check the exact match first. */
    var hit = null;
    for (var i = 0; i < SPECIAL.length; i++) {
      if (inRange(ip, SPECIAL[i].base, SPECIAL[i].prefix)) {
        if (!hit || SPECIAL[i].prefix > hit.prefix) hit = SPECIAL[i];
      }
    }
    return {
      classful: cls,
      kind: hit ? hit.kind : 'public',
      note: hit ? hit.note : 'Globally routable — an ordinary public address',
      range: hit ? formatIPv4(hit.base) + '/' + hit.prefix : null,
      isPrivate: !!hit && hit.kind === 'private'
    };
  }

  /* ---------- one subnet ---------- */

  function subnet(ip, prefix) {
    if (!Number.isInteger(prefix) || prefix < 0 || prefix > 32) return null;
    ip = ip >>> 0;
    var mask = maskFromPrefix(prefix);
    var wildcard = (~mask) >>> 0;
    var network = (ip & mask) >>> 0;
    var broadcast = (network | wildcard) >>> 0;
    var total = Math.pow(2, 32 - prefix);
    var first, last, usable, note = null;
    if (prefix === 32) {
      first = last = network; usable = 1;
      note = 'A host route. There is no network or broadcast address here — the whole "subnet" is one device, which is exactly why loopbacks and router IDs use /32.';
    } else if (prefix === 31) {
      first = network; last = broadcast; usable = 2;
      note = 'RFC 3021 point-to-point link: both addresses go to devices, because on a wire with exactly two ends a broadcast address has nobody extra to reach.';
    } else {
      first = (network + 1) >>> 0; last = (broadcast - 1) >>> 0; usable = total - 2;
    }
    if (prefix === 0) note = 'The whole IPv4 internet. A router writes this as the default route — "if nothing more specific matches, send it this way."';
    return {
      ip: ip, prefix: prefix, mask: mask, wildcard: wildcard,
      network: network, broadcast: broadcast, first: first, last: last,
      total: total, usable: usable,
      hostBits: 32 - prefix,
      /* Where this subnet sits inside its classful parent is a question
         exams still ask, so answer it when the question makes sense. */
      subnetsInClassful: null,
      classification: classify(ip),
      isNetworkAddress: prefix < 31 && ip === network,
      isBroadcastAddress: prefix < 31 && ip === broadcast,
      note: note,
      cidr: formatIPv4(network) + '/' + prefix
    };
  }

  /* How many subnets of this size fit in a larger block, and which one
     we're looking at. Returns null when the parent isn't larger. */
  function positionIn(net, parentPrefix) {
    if (parentPrefix >= net.prefix) return null;
    var count = Math.pow(2, net.prefix - parentPrefix);
    var parent = subnet(net.network, parentPrefix);
    var index = Math.floor((net.network - parent.network) / net.total);
    return { parent: parent.cidr, count: count, index: index };
  }

  function binaryOctets(n) {
    n = n >>> 0;
    return [24, 16, 8, 0].map(function (s) {
      return ((n >>> s) & 255).toString(2).padStart(8, '0');
    });
  }

  /* ---------- VLSM ---------- */

  /* Smallest prefix that still holds `hosts` devices. Two hosts get a
     /31 only when the caller asks for point-to-point sizing, because a
     two-host LAN in an exam still expects a /30. */
  function prefixForHosts(hosts, pointToPoint) {
    if (!Number.isInteger(hosts) || hosts < 1) return null;
    if (hosts === 1) return 32;
    if (hosts === 2 && pointToPoint) return 31;
    for (var p = 30; p >= 0; p--) {
      if (Math.pow(2, 32 - p) - 2 >= hosts) return p;
    }
    return null;
  }

  /* Classic largest-first VLSM. Requirements keep the caller's names and
     come back in allocation order, with the original index attached so a
     table can show either order honestly. Failures are data, not
     exceptions: a plan that doesn't fit should say which requirement ran
     out of room and by how much. */
  function vlsm(baseIp, basePrefix, requirements, options) {
    options = options || {};
    var base = subnet(baseIp, basePrefix);
    if (!base) return { ok: false, error: 'That base network isn\'t valid.' };
    if (basePrefix >= 31) return { ok: false, error: 'A /' + basePrefix + ' has nothing left to carve up. Start from a larger block.' };
    var reqs = (requirements || []).map(function (r, i) {
      return { name: String(r.name || ('Network ' + (i + 1))), hosts: r.hosts, index: i };
    });
    if (!reqs.length) return { ok: false, error: 'Add at least one network with the hosts it needs.' };
    for (var i = 0; i < reqs.length; i++) {
      if (!Number.isInteger(reqs[i].hosts) || reqs[i].hosts < 1) {
        return { ok: false, error: '"' + reqs[i].name + '" needs a whole number of hosts, at least 1.' };
      }
      reqs[i].prefix = prefixForHosts(reqs[i].hosts, options.pointToPoint);
      if (reqs[i].prefix === null) return { ok: false, error: '"' + reqs[i].name + '" asks for more hosts than IPv4 has.' };
      if (reqs[i].prefix < basePrefix) {
        return { ok: false, error: '"' + reqs[i].name + '" alone needs a /' + reqs[i].prefix + ', which is larger than the whole ' + base.cidr + ' block.' };
      }
    }
    /* Largest first is what stops the plan fragmenting itself. Ties keep
       the caller's order, so the table doesn't shuffle on a re-render. */
    var order = reqs.slice().sort(function (a, b) {
      return a.prefix - b.prefix || a.index - b.index;
    });
    var cursor = base.network;
    var end = base.broadcast;
    var allocations = [];
    for (var j = 0; j < order.length; j++) {
      var r = order[j];
      var size = Math.pow(2, 32 - r.prefix);
      /* Align up. Largest-first means the cursor is usually aligned
         already, but /31s and /32s in the mix can break that. */
      var aligned = Math.ceil(cursor / size) * size;
      if (aligned + size - 1 > end) {
        var left = Math.max(0, end - cursor + 1);
        return {
          ok: false,
          error: '"' + r.name + '" doesn\'t fit. It needs ' + size + ' addresses (a /' + r.prefix + '), and ' +
            left + (left === 1 ? ' address is' : ' addresses are') + ' left in ' + base.cidr + ' after the larger networks.',
          allocations: allocations, base: base
        };
      }
      var s = subnet(aligned >>> 0, r.prefix);
      allocations.push({
        name: r.name, hosts: r.hosts, index: r.index, subnet: s,
        wasted: s.usable - r.hosts,
        efficiency: s.usable ? r.hosts / s.usable : 0
      });
      cursor = aligned + size;
    }
    var used = allocations.reduce(function (t, a) { return t + a.subnet.total; }, 0);
    /* What's left over, expressed as the largest clean blocks a human
       could still hand out — far more useful than "37 addresses". */
    var free = [];
    var c = cursor;
    while (c <= end) {
      var maxByAlign = c === 0 ? 32 : Math.min(32, (c & -c) === 0 ? 32 : Math.log2((c & -c) >>> 0));
      var remaining = end - c + 1;
      var bits = Math.min(maxByAlign, Math.floor(Math.log2(remaining)));
      var block = subnet(c >>> 0, 32 - bits);
      free.push(block);
      c += block.total;
      if (free.length > 64) break;
    }
    return {
      ok: true, base: base, allocations: allocations,
      used: used, freeAddresses: base.total - used, free: free,
      utilisation: used / base.total
    };
  }

  /* ---------- conversions ---------- */

  function convert(value, base) {
    var text = String(value).trim().toLowerCase().replace(/^0x/, '').replace(/^0b/, '').replace(/[\s_]/g, '');
    if (!text) return null;
    var valid = base === 2 ? /^[01]+$/ : base === 16 ? /^[0-9a-f]+$/ : /^\d+$/;
    if (!valid.test(text)) return null;
    var n = parseInt(text, base);
    if (!Number.isSafeInteger(n) || n < 0 || n > 0xFFFFFFFF) return null;
    return {
      decimal: n,
      binary: n.toString(2),
      binaryPadded: n.toString(2).padStart(Math.max(8, Math.ceil(n.toString(2).length / 8) * 8), '0'),
      hex: n.toString(16).toUpperCase(),
      octal: n.toString(8),
      asIPv4: formatIPv4(n)
    };
  }

  /* ---------- ports ---------- */

  /* The set a CCNA student is actually examined on, plus the handful
     they'll meet in their first month of real work. `why` is the line
     that makes the number stick. */
  var PORTS = [
    [20, 'FTP data', 'TCP', 'The file itself travels here; port 21 only carries the conversation about it.'],
    [21, 'FTP control', 'TCP', 'Logins and commands, in plain text — which is why SFTP exists.'],
    [22, 'SSH', 'TCP', 'Encrypted remote shell. SFTP and SCP ride inside this one port.'],
    [23, 'Telnet', 'TCP', 'Remote shell with no encryption at all. Know it for the exam, avoid it at work.'],
    [25, 'SMTP', 'TCP', 'Servers handing mail to each other.'],
    [53, 'DNS', 'UDP + TCP', 'UDP for ordinary lookups, TCP when the answer is big or a zone is transferring.'],
    [67, 'DHCP server', 'UDP', 'The server half of DORA. A client with no address yet can only shout.'],
    [68, 'DHCP client', 'UDP', 'Where the offer and the acknowledgement land.'],
    [69, 'TFTP', 'UDP', 'No login, no encryption, tiny — still how plenty of switches take a new image.'],
    [80, 'HTTP', 'TCP', 'The web without encryption.'],
    [110, 'POP3', 'TCP', 'Downloads mail and usually deletes it from the server.'],
    [123, 'NTP', 'UDP', 'Time. Logs from ten devices only line up if all ten agree what time it is.'],
    [161, 'SNMP', 'UDP', 'Polling devices for counters and health.'],
    [162, 'SNMP trap', 'UDP', 'The device speaking first, because something just went wrong.'],
    [179, 'BGP', 'TCP', 'The routing protocol of the internet itself, and it chose reliability over speed.'],
    [389, 'LDAP', 'TCP', 'Directory lookups — who is this user, and what may they do?'],
    [443, 'HTTPS', 'TCP', 'HTTP inside TLS. Most of the internet arrives here now.'],
    [514, 'Syslog', 'UDP', 'Devices streaming their logs somewhere safer than themselves.'],
    [587, 'SMTP submission', 'TCP', 'Your mail client handing mail in, with a login.'],
    [636, 'LDAPS', 'TCP', 'LDAP with TLS around it.'],
    [853, 'DNS over TLS', 'TCP', 'Lookups nobody on the path can read.'],
    [993, 'IMAPS', 'TCP', 'Mail that stays on the server and syncs everywhere.'],
    [995, 'POP3S', 'TCP', 'POP3 with TLS.'],
    [1812, 'RADIUS authentication', 'UDP', 'AAA for network access — the switch asking "may this person in?"'],
    [1813, 'RADIUS accounting', 'UDP', 'The record of who did come in, and for how long.'],
    [3306, 'MySQL', 'TCP', 'A database port that should never face the internet.'],
    [3389, 'RDP', 'TCP', 'Windows remote desktop.'],
    [5060, 'SIP', 'UDP + TCP', 'Setting up voice calls; the voice itself travels elsewhere.'],
    [5061, 'SIP over TLS', 'TCP', 'Call setup, encrypted.'],
    [8080, 'HTTP alternate', 'TCP', 'Proxies and second web servers live here.'],
    [8443, 'HTTPS alternate', 'TCP', 'Management interfaces, often — check before you expose one.']
  ].map(function (p) {
    return {
      port: p[0], service: p[1], protocol: p[2], why: p[3],
      range: p[0] < 1024 ? 'Well-known (0–1023)' : p[0] < 49152 ? 'Registered (1024–49151)' : 'Dynamic (49152–65535)'
    };
  });

  function searchPorts(query) {
    var q = String(query || '').trim().toLowerCase();
    if (!q) return PORTS.slice();
    if (/^\d+$/.test(q)) {
      var n = Number(q);
      var exact = PORTS.filter(function (p) { return p.port === n; });
      if (exact.length) return exact;
      return PORTS.filter(function (p) { return String(p.port).indexOf(q) === 0; });
    }
    return PORTS.filter(function (p) {
      return (p.service + ' ' + p.protocol + ' ' + p.why).toLowerCase().indexOf(q) !== -1;
    });
  }

  /* ---------- Cisco snippets ---------- */

  /* Interface numbering is a placeholder and says so in a comment.
     Pasting somebody else's interface name into a live switch is a
     lesson nobody needs twice. */
  function ciscoInterface(net, iface) {
    iface = iface || 'GigabitEthernet0/0';
    if (net.prefix === 32) {
      return ['! Host route — a loopback is the usual home for a /32',
        'interface Loopback0',
        ' ip address ' + formatIPv4(net.network) + ' 255.255.255.255'].join('\n');
    }
    var gateway = net.prefix === 31 ? net.network : net.first;
    return ['! Check the interface name against your own device first',
      'interface ' + iface,
      ' description ' + net.cidr,
      ' ip address ' + formatIPv4(gateway) + ' ' + formatIPv4(net.mask),
      ' no shutdown',
      '!',
      '! The same block as an ACL line (wildcard mask, not subnet mask):',
      'access-list 10 permit ' + formatIPv4(net.network) + ' ' + formatIPv4(net.wildcard)].join('\n');
  }

  function ciscoDhcp(net, name) {
    if (net.prefix >= 31) return '! No DHCP pool here — a /' + net.prefix + ' has no addresses to hand out.';
    name = (name || 'LAN').replace(/[^A-Za-z0-9_-]/g, '-') || 'LAN';
    return ['ip dhcp excluded-address ' + formatIPv4(net.first) + ' ' + formatIPv4(Math.min(net.first + 9, net.last) >>> 0),
      'ip dhcp pool ' + name,
      ' network ' + formatIPv4(net.network) + ' ' + formatIPv4(net.mask),
      ' default-router ' + formatIPv4(net.first),
      ' dns-server 1.1.1.1'].join('\n');
  }

  /* ---------- practice questions ---------- */

  /* Questions are generated, then answered by the same tested code the
     calculator uses — so a question can never disagree with the tool
     sitting above it on the page. `random` is injectable for tests. */
  function makeQuestion(random, level) {
    random = random || Math.random;
    level = level === 'hard' ? 'hard' : level === 'easy' ? 'easy' : 'medium';
    var pick = function (a) { return a[Math.floor(random() * a.length)]; };
    var rnd = function (lo, hi) { return lo + Math.floor(random() * (hi - lo + 1)); };
    var prefixes = level === 'easy' ? [8, 16, 24, 25, 26]
      : level === 'hard' ? [13, 17, 19, 21, 22, 23, 27, 28, 29, 30]
      : [16, 18, 20, 24, 25, 26, 27, 28];
    var prefix = pick(prefixes);
    /* Private space, because that's where students will subnet for real,
       and a host address rather than a tidy network address. */
    var bases = [[10, rnd(0, 255), rnd(0, 255)], [172, rnd(16, 31), rnd(0, 255)], [192, 168, rnd(0, 255)]];
    var b = pick(bases);
    var ip = parseIPv4(b[0] + '.' + b[1] + '.' + b[2] + '.' + rnd(1, 254));
    var net = subnet(ip, prefix);
    if (net.isNetworkAddress || net.isBroadcastAddress) {
      ip = net.first; net = subnet(ip, prefix);
    }
    var kinds = level === 'easy'
      ? ['network', 'broadcast', 'usable', 'mask']
      : ['network', 'broadcast', 'usable', 'mask', 'first', 'last', 'wildcard', 'sameSubnet', 'prefixFor'];
    var kind = pick(kinds);
    var shown = formatIPv4(ip) + '/' + prefix;
    var q = { kind: kind, level: level, shown: shown, net: net };
    if (kind === 'network') { q.prompt = 'What is the network address of ' + shown + '?'; q.answer = formatIPv4(net.network); q.type = 'ip'; }
    else if (kind === 'broadcast') { q.prompt = 'What is the broadcast address of ' + shown + '?'; q.answer = formatIPv4(net.broadcast); q.type = 'ip'; }
    else if (kind === 'first') { q.prompt = 'What is the first usable host address in ' + shown + '?'; q.answer = formatIPv4(net.first); q.type = 'ip'; }
    else if (kind === 'last') { q.prompt = 'What is the last usable host address in ' + shown + '?'; q.answer = formatIPv4(net.last); q.type = 'ip'; }
    else if (kind === 'mask') { q.prompt = 'Write /' + prefix + ' as a subnet mask.'; q.answer = formatIPv4(net.mask); q.type = 'ip'; }
    else if (kind === 'wildcard') { q.prompt = 'What wildcard mask would an ACL use for ' + shown + '?'; q.answer = formatIPv4(net.wildcard); q.type = 'ip'; }
    else if (kind === 'usable') { q.prompt = 'How many usable host addresses does a /' + prefix + ' have?'; q.answer = String(net.usable); q.type = 'number'; }
    else if (kind === 'prefixFor') {
      var hosts = pick([10, 25, 50, 60, 100, 120, 200, 500, 1000]);
      q.prompt = 'A network needs ' + hosts + ' hosts. What is the longest prefix (smallest subnet) that still fits? Answer like /26.';
      q.answer = '/' + prefixForHosts(hosts); q.type = 'prefix'; q.hosts = hosts;
    } else {
      /* Half the time the second host really is a neighbour; a question
         whose answer is always "no" teaches guessing, not subnetting. */
      var inside = random() < 0.5;
      var other = inside
        ? (net.first + Math.floor(random() * Math.max(1, Math.min(net.usable, 200)))) >>> 0
        : (net.broadcast + rnd(1, 40)) >>> 0;
      if (inside && other > net.last) other = net.last;
      q.other = formatIPv4(other);
      q.prompt = 'Are ' + shown + ' and ' + q.other + ' in the same subnet? Answer yes or no.';
      q.answer = inRange(other, net.network, prefix) ? 'yes' : 'no';
      q.type = 'yesno';
    }
    q.explain = explain(q);
    return q;
  }

  function explain(q) {
    var net = q.net;
    if (q.kind === 'prefixFor') {
      var p = Number(q.answer.slice(1));
      return 'A /' + p + ' leaves ' + (32 - p) + ' host bits, so 2^' + (32 - p) + ' − 2 = ' +
        (Math.pow(2, 32 - p) - 2) + ' usable addresses. One bit shorter would waste a whole block; one bit longer wouldn\'t hold ' + q.hosts + ' hosts.';
    }
    if (q.kind === 'usable') {
      return net.hostBits + ' host bits give 2^' + net.hostBits + ' = ' + net.total +
        ' addresses, minus the network and broadcast addresses: ' + net.usable + '.';
    }
    var block = 'The /' + net.prefix + ' block runs ' + formatIPv4(net.network) + ' to ' +
      formatIPv4(net.broadcast) + ', with hosts from ' + formatIPv4(net.first) + ' to ' + formatIPv4(net.last) + '.';
    if (q.kind === 'sameSubnet') {
      return block + ' ' + q.other + (q.answer === 'yes' ? ' falls inside it.' : ' falls outside it.');
    }
    if (q.kind === 'mask' || q.kind === 'wildcard') {
      return '/' + net.prefix + ' means ' + net.prefix + ' ones then ' + net.hostBits + ' zeros: ' +
        formatIPv4(net.mask) + '. The wildcard is that mask flipped bit for bit: ' + formatIPv4(net.wildcard) + '.';
    }
    return block;
  }

  /* Forgiving about presentation, strict about the answer. "192.168.1.0/24"
     counts when the address is right; "192.168.1.1" doesn't. */
  function checkAnswer(q, given) {
    var text = String(given || '').trim().toLowerCase();
    if (!text) return false;
    if (q.type === 'ip') {
      var parsed = parseCIDR(text);
      return !!parsed && formatIPv4(parsed.ip) === q.answer;
    }
    if (q.type === 'number') return text.replace(/[,\s]/g, '') === q.answer;
    if (q.type === 'prefix') return text.replace(/\s/g, '').replace(/^(?!\/)/, '/') === q.answer;
    if (q.type === 'yesno') {
      if (/^(y|yes|ඔව්)/.test(text)) text = 'yes';
      else if (/^(n|no|නැහැ|නෑ)/.test(text)) text = 'no';
      return text === q.answer;
    }
    return text === q.answer.toLowerCase();
  }

  return {
    parseIPv4: parseIPv4, formatIPv4: formatIPv4, parseCIDR: parseCIDR,
    maskFromPrefix: maskFromPrefix, prefixFromMask: prefixFromMask,
    classify: classify, subnet: subnet, positionIn: positionIn,
    binaryOctets: binaryOctets, prefixForHosts: prefixForHosts, vlsm: vlsm,
    convert: convert, PORTS: PORTS, searchPorts: searchPorts,
    ciscoInterface: ciscoInterface, ciscoDhcp: ciscoDhcp,
    makeQuestion: makeQuestion, checkAnswer: checkAnswer, inRange: inRange
  };
});
