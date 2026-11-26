import nkn from "nkn-sdk";
const opts = { numSubClients: 4, originalClient: false };
const mk = (id) => new Promise((res) => { const c = new nkn.MultiClient({ ...opts, identifier: id }); c.onConnect(() => res(c)); });
const a = await mk("dca2"), b = await mk("dcb2");
b.onMessage(({ payload }) => "ok" + String(payload).length);
await new Promise((r) => setTimeout(r, 5000));
console.log("ready a", a.readyClientIDs(), "b", b.readyClientIDs());
const time = async (label, fn) => {
  const t = Date.now();
  try { await fn(); return `${label} ${Date.now() - t}ms`; } catch (e) { return `${label} FAIL(${Date.now() - t}ms ${String(e.message).slice(0, 40)})`; }
};
for (const size of [16000, 48000, 96000]) {
  const s = "y".repeat(size);
  const r1 = await time("send", () => a.send(b.addr, s, { responseTimeout: 20000 }));
  const r2 = await time("sendWithClient", () => a.sendWithClient(a.readyClientIDs()[0], b.addr, s, { responseTimeout: 20000 }));
  const r3 = await time("4xparallel", () => Promise.all([0, 1, 2, 3].map(() => a.send(b.addr, s, { responseTimeout: 20000 }))));
  console.log(size, "|", r1, "|", r2, "|", r3);
}
await a.close(); await b.close(); process.exit(0);
