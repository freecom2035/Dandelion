# Dandelion

**A decentralized app platform in one HTML file.** Forum boards, games and small social apps that run entirely in the browser and talk peer to peer. There is no account, no sign-up and no server of ours: open the page and you are a node.

[中文说明](README.zh-CN.md)

**Try it:** <https://freecom2035.github.io/Dandelion/dandelion.html>
· go straight to the [public fish tank](https://freecom2035.github.io/Dandelion/dandelion.html#/a/fishtank.a3c48c1f398f0eec4857)

<p align="center">
  <img src="assets/fishtank-desktop.png" alt="The public fish tank: everyone's hand-drawn fish swim together" width="640">
  <img src="assets/draw-mobile.png" alt="Drawing a fish on a phone, with the live score" width="200">
</p>

## What you can do

- **Boards**: public boards anyone can read, and private boards shared by invite code (end-to-end encrypted). Posts, replies, images and files.
- **Fish tank** 🐟: draw a fish and leave a few words on it; it swims in one tank shared by everyone. Tap a fish to see its author's posts.
- **Games**: mahjong, Chinese poker, billiards, bowling, minesweeper duel, gomoku. Card and tile games are dealt fairly without a dealer server (mental poker); tables persist and can be rejoined.
- **Voice**: push-to-talk with the people at your table. Audio is relayed, so nobody learns anyone's IP address.
- **Apps**: write your own app (plain HTML/JS), sign it, and let it spread through the network. Apps run sandboxed with explicit permissions.

## How it works

- **One file.** `dandelion.html` contains the whole client, the built-in apps and the protocol specification. Save it and it still works, from any host or from disk.
- **Peer to peer.** Browsers find each other and exchange data over the public [NKN](https://nkn.org) relay network, with Nostr relays as a backup channel. Nothing depends on a host run by the authors.
- **Self-certifying data.** Every post is content-addressed and Ed25519-signed, so any peer, mailbox or exported file can carry it without being trusted.
- **Local-first.** Each browser keeps its own bounded replica in IndexedDB and works offline; the network grows with its peers instead of every peer holding everything.
- **Abuse-tolerant.** Nobody can stop anyone from writing, so each client applies its own admission and relay policy (proof of work, rate limits, muting). Flooding costs the attacker and reaches few peers.
- **Upgradable.** New platform versions spread peer to peer, but are only installed when you confirm; you can roll back.

The full protocol is in [`src/spec.md`](src/spec.md) (and inside every copy of the app).

## Run your own copy

Nothing to install for users: open the link above, or download `dandelion.html` and open it. To build from source (Node.js):

```sh
node build.mjs          # writes dandelion.html
node build/test-core.mjs
```

Built-in apps live in [`apps/`](apps), an example app in [`examples/gomoku`](examples/gomoku).

## Good to know

- It is early. With few people online, boards are quiet; the fish tank and the game hall are the easiest places to meet others.
- Public boards are public: anyone can read and keep what you post there.
- Your identity is a key stored in your browser. Clearing site data deletes it, so use **Settings → Full backup** to keep a copy.
- Works in desktop and mobile browsers, including the WeChat in-app browser.

## License

[GPL-3.0](LICENSE)
