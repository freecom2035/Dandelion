import nkn from "nkn-sdk";

const opts = { numSubClients: 4, originalClient: false };
const mk = (id, seed) =>
  new Promise((res) => {
    const c = new nkn.MultiClient({ ...opts, identifier: id, seed });
    c.onConnect(() => res(c));
  });

const t0 = Date.now();
const a = await mk("dba1");
const b = await mk("dbb1");
console.log("connected in", Date.now() - t0, "ms", a.addr, b.addr);
b.onMessage(({ src, payload }) => {
  console.log("b got", String(payload).slice(0, 40), "from", src.slice(0, 12));
  return JSON.stringify({ t: "pong", n: String(payload).length });
});
const t1 = Date.now();
const r = await a.send(b.addr, "ping:" + "x".repeat(200000), { responseTimeout: 10000 });
console.log("reply", String(r), "rtt", Date.now() - t1, "ms");

// offline holding test
const bSeed = b.getSeed();
const bAddr = b.addr;
await b.close();
await new Promise((r) => setTimeout(r, 2000));
await a.send(bAddr, "held-message", { noReply: true, msgHoldingSeconds: 3600 });
console.log("sent held message while b offline");
await new Promise((r) => setTimeout(r, 3000));
const b2 = new nkn.MultiClient({ ...opts, identifier: "dbb1", seed: bSeed });
const got = new Promise((res) => b2.onMessage(({ payload }) => { res(String(payload)); }));
await new Promise((res) => b2.onConnect(res));
const v = await Promise.race([got, new Promise((r) => setTimeout(() => r("TIMEOUT"), 15000))]);
console.log("b2 after reconnect got:", v);
await a.close(); await b2.close();
process.exit(0);
