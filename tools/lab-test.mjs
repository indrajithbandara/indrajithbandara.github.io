/* NetLab mathematics — run with `node tools/lab-test.mjs`.
   The lab teaches people, so a wrong broadcast address here is worse
   than a broken page. These tests pin the edge cases first (/0, /31,
   /32, VLSM that doesn't fit) and then sweep the ordinary ones. */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const L = createRequire(import.meta.url)('../assets/js/lab-core.js');
const ip = L.parseIPv4, f = L.formatIPv4;
let checks = 0;
const eq = (a, b, m) => { checks++; assert.deepEqual(a, b, m); };
const ok = (a, m) => { checks++; assert.ok(a, m); };

/* ---- parsing ---- */
eq(f(ip('192.168.10.55')), '192.168.10.55');
eq(ip('0.0.0.0'), 0); eq(ip('255.255.255.255'), 0xFFFFFFFF);
for (const bad of ['256.0.0.1','192.168.1','192.168.1.1.1','010.0.0.1','192.168.1.-1','a.b.c.d','','192.168.1.','192..1.1','1.2.3.4 '])
  if (bad !== '1.2.3.4 ') eq(ip(bad), null, 'should reject ' + JSON.stringify(bad));
eq(f(ip(' 1.2.3.4 ')), '1.2.3.4', 'surrounding space is fine');
eq(L.parseCIDR('10.0.0.1/24'), { ip: ip('10.0.0.1'), prefix: 24 });
eq(L.parseCIDR('10.0.0.1').prefix, null, 'no guessing a prefix');
eq(L.parseCIDR('10.0.0.1/33'), null); eq(L.parseCIDR('10.0.0.1/-1'), null);
eq(f(L.maskFromPrefix(0)), '0.0.0.0'); eq(f(L.maskFromPrefix(32)), '255.255.255.255');
eq(f(L.maskFromPrefix(27)), '255.255.255.224');
eq(L.prefixFromMask(ip('255.255.240.0')), 20);
eq(L.prefixFromMask(ip('255.0.255.0')), null, 'non-contiguous mask');

/* ---- ordinary subnet ---- */
let n = L.subnet(ip('192.168.10.55'), 26);
eq([f(n.network), f(n.broadcast), f(n.first), f(n.last)], ['192.168.10.0','192.168.10.63','192.168.10.1','192.168.10.62']);
eq([n.total, n.usable, f(n.mask), f(n.wildcard)], [64, 62, '255.255.255.192', '0.0.0.63']);
eq(n.cidr, '192.168.10.0/26');
eq(L.positionIn(n, 24), { parent: '192.168.10.0/24', count: 4, index: 0 });
eq(L.positionIn(L.subnet(ip('192.168.10.200'), 26), 24).index, 3);
eq(L.positionIn(n, 26), null);
ok(L.subnet(ip('192.168.10.0'), 24).isNetworkAddress);
ok(L.subnet(ip('192.168.10.255'), 24).isBroadcastAddress);

/* ---- the edges ---- */
n = L.subnet(ip('203.0.113.5'), 0);
eq([f(n.network), f(n.broadcast), n.total, n.usable], ['0.0.0.0','255.255.255.255', 4294967296, 4294967294]);
n = L.subnet(ip('10.0.0.1'), 31);
eq([f(n.network), f(n.first), f(n.last), n.usable, n.total], ['10.0.0.0','10.0.0.0','10.0.0.1', 2, 2], 'RFC 3021');
ok(!n.isNetworkAddress && !n.isBroadcastAddress, '/31 has no reserved ends');
n = L.subnet(ip('10.255.255.1'), 32);
eq([f(n.network), f(n.broadcast), f(n.first), n.usable], ['10.255.255.1','10.255.255.1','10.255.255.1', 1]);
eq(L.subnet(ip('10.0.0.1'), 33), null); eq(L.subnet(ip('10.0.0.1'), -1), null);
eq(L.subnet(ip('10.0.0.1'), 24.5), null);
/* Every prefix: ends stay ordered, sizes stay honest, nothing goes negative. */
for (let p = 0; p <= 32; p++) {
  const s = L.subnet(ip('172.20.130.77'), p);
  ok(s.network <= s.first && s.first <= s.last && s.last <= s.broadcast, 'ordering /' + p);
  eq(s.broadcast - s.network + 1, s.total, 'size /' + p);
  ok(s.usable >= 1 && s.usable <= s.total, 'usable /' + p);
  eq((s.network & s.wildcard) >>> 0, 0, 'network aligned /' + p);
}

/* ---- classification ---- */
eq(L.classify(ip('192.168.1.1')).kind, 'private');
eq(L.classify(ip('172.31.255.1')).kind, 'private');
eq(L.classify(ip('172.32.0.1')).kind, 'public', '172.32 is NOT private — the classic trap');
eq(L.classify(ip('100.64.5.5')).kind, 'cgnat');
eq(L.classify(ip('169.254.1.1')).kind, 'link-local');
eq(L.classify(ip('127.0.0.1')).kind, 'loopback');
eq(L.classify(ip('224.0.0.5')).kind, 'multicast');
eq(L.classify(ip('255.255.255.255')).kind, 'broadcast');
eq(L.classify(ip('8.8.8.8')).kind, 'public');
eq(L.classify(ip('10.0.0.1')).classful, 'A'); eq(L.classify(ip('192.168.1.1')).classful, 'C');
eq(L.classify(ip('224.0.0.1')).classful, 'D');

/* ---- VLSM ---- */
let plan = L.vlsm(ip('192.168.1.0'), 24, [
  { name: 'LAN A', hosts: 100 }, { name: 'LAN B', hosts: 50 },
  { name: 'LAN C', hosts: 25 }, { name: 'WAN', hosts: 2 }]);
ok(plan.ok, plan.error);
eq(plan.allocations.map(a => [a.name, a.subnet.cidr, f(a.subnet.first), f(a.subnet.broadcast)]), [
  ['LAN A', '192.168.1.0/25', '192.168.1.1', '192.168.1.127'],
  ['LAN B', '192.168.1.128/26', '192.168.1.129', '192.168.1.191'],
  ['LAN C', '192.168.1.192/27', '192.168.1.193', '192.168.1.223'],
  ['WAN', '192.168.1.224/30', '192.168.1.225', '192.168.1.227']]);
eq(plan.allocations[0].wasted, 26);
eq(plan.free.map(b => b.cidr), ['192.168.1.228/30','192.168.1.232/29','192.168.1.240/28']);
eq(plan.freeAddresses, 28);
/* Input order shouldn't change the carving — largest first, always. */
const shuffled = L.vlsm(ip('192.168.1.0'), 24, [
  { name: 'WAN', hosts: 2 }, { name: 'LAN C', hosts: 25 },
  { name: 'LAN A', hosts: 100 }, { name: 'LAN B', hosts: 50 }]);
eq(shuffled.allocations.map(a => a.subnet.cidr), plan.allocations.map(a => a.subnet.cidr));
/* Overflow is a clear sentence, not a crash or a silent overlap. */
let bad = L.vlsm(ip('192.168.1.0'), 24, [{ name: 'Big', hosts: 200 }, { name: 'Also big', hosts: 100 }]);
ok(!bad.ok && /doesn't fit/.test(bad.error) && /Also big/.test(bad.error), bad.error);
eq(bad.allocations.length, 1, 'the part that did fit is still reported');
ok(!L.vlsm(ip('192.168.1.0'), 24, [{ name: 'Huge', hosts: 500 }]).ok);
ok(!L.vlsm(ip('192.168.1.0'), 31, [{ name: 'x', hosts: 2 }]).ok);
ok(!L.vlsm(ip('192.168.1.0'), 24, []).ok);
ok(!L.vlsm(ip('192.168.1.0'), 24, [{ name: 'x', hosts: 0 }]).ok);
ok(!L.vlsm(ip('192.168.1.0'), 24, [{ name: 'x', hosts: 2.5 }]).ok);
/* Exact fit, /31 sizing, and a base given as a host address. */
plan = L.vlsm(ip('10.0.0.77'), 24, [{ name: 'All', hosts: 254 }]);
eq([plan.base.cidr, plan.allocations[0].subnet.cidr, plan.freeAddresses], ['10.0.0.0/24','10.0.0.0/24', 0]);
eq(plan.free, []);
plan = L.vlsm(ip('10.0.0.0'), 30, [{ name: 'a', hosts: 2 }, { name: 'b', hosts: 2 }], { pointToPoint: true });
eq(plan.allocations.map(a => a.subnet.cidr), ['10.0.0.0/31','10.0.0.2/31']);
eq(L.prefixForHosts(2), 30); eq(L.prefixForHosts(2, true), 31);
eq(L.prefixForHosts(62), 26); eq(L.prefixForHosts(63), 25); eq(L.prefixForHosts(1), 32);
/* No plan may ever hand out overlapping space. */
for (let seed = 1; seed < 60; seed++) {
  let s = seed * 7919;
  const rnd = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648;
  const reqs = Array.from({ length: 6 }, (_, i) => ({ name: 'n' + i, hosts: 1 + Math.floor(rnd() * 400) }));
  const p = L.vlsm(ip('172.16.0.0'), 16, reqs);
  if (!p.ok) continue;
  const seen = [];
  for (const a of p.allocations) {
    ok(a.subnet.usable >= a.hosts, 'allocation too small');
    for (const o of seen) ok(a.subnet.broadcast < o.network || a.subnet.network > o.broadcast, 'overlap!');
    seen.push(a.subnet);
  }
  eq(p.used + p.freeAddresses, p.base.total);
  eq(p.free.reduce((t, b) => t + b.total, 0), p.freeAddresses, 'free blocks must add up');
}

/* ---- conversions, ports, snippets ---- */
eq(L.convert('255', 10).binary, '11111111'); eq(L.convert('11000000', 2).decimal, 192);
eq(L.convert('0xC0', 16).decimal, 192); eq(L.convert('102', 2), null);
eq(L.convert('4294967296', 10), null, 'past 32 bits');
eq(L.convert('', 10), null);
eq(L.binaryOctets(ip('192.168.1.1')), ['11000000','10101000','00000001','00000001']);
eq(L.searchPorts('443')[0].service, 'HTTPS');
eq(L.searchPorts('dns').map(p => p.port), [53, 853]);
ok(L.searchPorts('').length >= 28);
eq(L.searchPorts('99999'), []);
const cfg = L.ciscoInterface(L.subnet(ip('192.168.10.55'), 26));
ok(cfg.includes('ip address 192.168.10.1 255.255.255.192'), cfg);
ok(cfg.includes('permit 192.168.10.0 0.0.0.63'), cfg);
ok(L.ciscoDhcp(L.subnet(ip('10.0.0.1'), 32)).includes('No DHCP pool'));

/* ---- practice questions ---- */
let seed = 42;
const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
const kinds = new Set();
for (let i = 0; i < 900; i++) {
  const q = L.makeQuestion(rnd, ['easy','medium','hard'][i % 3]);
  kinds.add(q.kind);
  ok(q.prompt && q.answer !== '' && q.explain, 'question complete');
  ok(L.checkAnswer(q, q.answer), 'its own answer must pass: ' + q.prompt + ' -> ' + q.answer);
  ok(!L.checkAnswer(q, 'definitely wrong'), 'wrong answer rejected');
  if (q.type === 'ip') ok(ip(q.answer) !== null);
}
ok(kinds.size >= 8, 'question variety: ' + [...kinds].join(','));
const q = { type: 'ip', answer: '192.168.1.0' };
ok(L.checkAnswer(q, '192.168.1.0/24')); ok(!L.checkAnswer(q, '192.168.1.1'));
ok(L.checkAnswer({ type: 'prefix', answer: '/26' }, '26'));
ok(L.checkAnswer({ type: 'yesno', answer: 'yes' }, 'ඔව්'));

console.log(`✓ NetLab core: ${checks} checks passed (parsing, /0–/32, classification, VLSM incl. overflow and overlap sweeps, ports, Cisco snippets, 900 practice questions).`);
