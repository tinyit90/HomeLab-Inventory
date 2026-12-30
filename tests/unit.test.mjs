import test from "node:test";
import assert from "node:assert/strict";
import { parseCidr, inCidr, normalizeMac, nextFree, isPrivateIp, ipToInt } from "../src/lib/ip.js";
import { compareHosts } from "../src/lib/fritz-merge.js";
import { fetchHosts, FritzError } from "../src/lib/fritz.js";
import { startFritz } from "./fake-fritz.mjs";

test("Netze und Adressen", () => {
  assert.equal(parseCidr("192.168.178.5/24").cidr, "192.168.178.0/24");
  for (const bad of ["192.168.178.0", "300.1.1.0/24", "1.2.3.4/33", "", null, "1.2.3.0/24/1"]) assert.equal(parseCidr(bad), null);
  assert.ok(inCidr("192.168.178.254", "192.168.178.0/24"));
  assert.ok(!inCidr("192.168.178.255", "192.168.178.0/24"));
  assert.ok(!inCidr("192.168.179.1", "192.168.178.0/24"));
  assert.equal(ipToInt("1.2.3"), null);
  assert.equal(normalizeMac("aa-bb-cc-11-22-33"), "AA:BB:CC:11:22:33");
  assert.equal(normalizeMac("aabbcc"), null);
  assert.ok(isPrivateIp("172.20.20.4") && !isPrivateIp("8.8.8.8") && !isPrivateIp("127.0.0.1"));
});

test("nächste freie IP meidet Gateway und DHCP-Bereich", () => {
  const net = { cidr: "192.168.178.0/24", gateway: "192.168.178.1", dhcpFrom: "192.168.178.3", dhcpTo: "192.168.178.200" };
  assert.equal(nextFree(net, []), "192.168.178.2");
  assert.equal(nextFree(net, [{ ip: "192.168.178.2" }]), "192.168.178.201");
});

test("Vergleich mit dem Bestand", () => {
  const h = (mac, ip) => ({ mac, ip });
  const stock = [
    { id: "1", mac: "A", ip: "10.0.0.5", assign: "dhcp" },
    { id: "2", mac: "B", ip: "10.0.0.6", assign: "static" },
    { id: "3", mac: null, ip: "10.0.0.7", assign: "static" },
  ];
  const s = (host) => compareHosts([host], stock, "10.0.0.0/24")[0].status;
  assert.equal(s(h("A", "10.0.0.5")), "known");
  assert.equal(s(h("A", "10.0.0.9")), "moved");
  assert.equal(s(h("A", null)), "known");
  assert.equal(s(h("B", "10.0.0.9")), "conflict");
  assert.equal(s(h("X", "10.0.0.6")), "conflict");
  assert.equal(s(h("X", "10.0.0.7")), "known");
  assert.equal(s(h("X", "10.0.0.8")), "new");
  assert.equal(s(h("X", "10.0.1.8")), "outside");
});

test("FRITZ!Box abfragen", async (t) => {
  const box = await startFritz({ port: 0 }); t.after(() => box.close());
  const opts = { host: "127.0.0.1", port: box.address().port, user: "hauslab", password: "geheim" };
  const hosts = await fetchHosts(opts);
  assert.equal(hosts.length, 9);
  assert.deepEqual(hosts[0], { ip: "192.168.178.10", mac: "52:54:00:AA:00:10", name: "proxmox & co", active: true, label: "LAN" });
  await assert.rejects(fetchHosts({ ...opts, password: "falsch" }), (e) => e instanceof FritzError && /Passwort/.test(e.message));
  await assert.rejects(fetchHosts({ ...opts, port: 1 }), (e) => e instanceof FritzError && /nicht erreichbar/.test(e.message));
});
