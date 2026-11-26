import nkn from "nkn-sdk";

const topic = "dandelion-bbs-v1-probe";
const w = new nkn.Wallet({ rpcServerAddr: "https://mainnet-rpc-node-0001.nkn.org/mainnet/api/wallet" });
console.log("pubkey", w.getPublicKey());
for (const dur of [400000, 100000, 65535]) {
  try {
    const h = await w.subscribe(topic, dur, "probe", "m", { fee: "0" });
    console.log("subscribe ok dur", dur, h);
    break;
  } catch (e) {
    console.log("subscribe fail dur", dur, String(e && (e.message || e)).slice(0, 300));
  }
}
for (let i = 0; i < 3; i++) {
  await new Promise((r) => setTimeout(r, 4000));
  const s = await nkn.Wallet.getSubscribers(topic, { meta: true, txPool: true, rpcServerAddr: w.options.rpcServerAddr });
  console.log("subs", JSON.stringify(s));
}
