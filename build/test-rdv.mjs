import nkn from "nkn-sdk";
import crypto from "node:crypto";

const seed = crypto.createHash("sha256").update("dandelion-bbs/v1/rendezvous/test-" + Date.now()).digest("hex");
const mkClient = (opt) => new Promise((res, rej) => {
  const c = new nkn.Client(opt);
  c.onConnect(() => res(c));
  c.onConnectFailed(() => rej(new Error("connect failed")));
});
const mkMulti = (id) => new Promise((res) => { const c = new nkn.MultiClient({ identifier: id, numSubClients: 4 }); c.onConnect(() => res(c)); });

const sender1 = await mkMulti("s1");
const sender2 = await mkMulti("s2");
const rKey = new nkn.Wallet({ seed });
const rAddr = "r." + rKey.getPublicKey();
console.log("rendezvous", rAddr.slice(0, 20));
await sender1.send(rAddr, JSON.stringify({ hi: sender1.addr }), { noReply: true, msgHoldingSeconds: 3600 });
await sender2.send(rAddr, JSON.stringify({ hi: sender2.addr }), { noReply: true, msgHoldingSeconds: 3600 });
console.log("announced 2 peers to offline rendezvous");
await new Promise((r) => setTimeout(r, 3000));

const got1 = [];
const x1 = await new Promise((res) => { const c = new nkn.MultiClient({ seed, identifier: "r", numSubClients: 4 }); c.onConnect(() => res(c)); });
x1.onMessage(({ payload }) => { got1.push(String(payload)); return false; });
await new Promise((r) => setTimeout(r, 6000));
console.log("reader1 drained:", got1.length, got1.map((s) => s.slice(0, 30)));

// two clients holding the same address simultaneously
let x1closed = false;
const got2 = [];
const x2 = await new Promise((res) => { const c = new nkn.MultiClient({ seed, identifier: "r", numSubClients: 4 }); c.onConnect(() => res(c)); });
x2.onMessage(({ payload }) => { got2.push(String(payload)); return false; });
await new Promise((r) => setTimeout(r, 3000));
await sender1.send(rAddr, "live-while-both", { noReply: true, msgHoldingSeconds: 3600 });
await new Promise((r) => setTimeout(r, 4000));
console.log("after dual connect: x1 isReady", x1.isReady, "x2 isReady", x2.isReady, "x1 got", got1.length, "x2 got", got2.length);
await x1.close(); await x2.close(); await sender1.close(); await sender2.close();
process.exit(0);
