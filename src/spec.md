# Dandelion Protocol — `dandelion/1`

Status: v1 (stable core, extensible). Dandelion is a decentralized application
platform: a forum (§3–§13) plus signed, sandboxed plugin apps (§17). This document
is embedded in the reference client (`dandelion.html`) so that every copy of the
app carries the full specification needed to build a compatible client or app.
Source code: <https://github.com/freecom2035/Dandelion>.

Dandelion 2.x is the same protocol as Dandelion BBS 1.x. The app platform only
*adds* an event kind, two wire messages and a capability. 1.x clients keep
working on the same network and relay app data without understanding it (§18).

Key words MUST / SHOULD / MAY are used as in RFC 2119.

## 0. Design goals

1. **No servers of our own.** Peers are browsers. Transport is the public NKN
   relay network. Nothing in the protocol depends on a host run by the authors.
2. **Local-first, bounded.** Every client keeps a replica of the boards it
   cares about (IndexedDB in the reference client) and works offline. Replicas
   are partial by design: each client chooses its own storage budget (§16.1),
   so the network scales with the number of peers instead of every peer
   holding everything.
3. **Survive sparse networks.** Data is self-certifying (content-addressed and
   signed) so any peer, mailbox or file can carry it without being trusted.
4. **Redundant bootstrap.** Several independent discovery layers (§10). Losing
   any one of them must not stop the network.
5. **Upgradeable.** Versioned envelopes, capability negotiation, and a rule
   that unknown data is stored and forwarded, not dropped (§14).
6. **Abuse-tolerant.** Nobody can forbid anyone from writing, so every client
   applies a local admission and relay policy (§13.1). Flooding costs the
   attacker PoW and reaches few peers, and it never makes honest clients slow.

## 1. Conventions

- `hex`: lowercase hexadecimal. `hex64` = 32 bytes, `hex128` = 64 bytes.
- `b64`: standard base64 (RFC 4648 §4) with padding.
- `b64url`: URL-safe base64 without padding (only used in share codes).
- `H(x)`: SHA-256. Strings are hashed as UTF-8.
- Signatures: Ed25519 (RFC 8032).
- Symmetric encryption: NaCl `secretbox` (XSalsa20-Poly1305), 24-byte nonce.
- Time: Unix epoch **milliseconds**, integer.
- `day(t) = floor(t / 86400000)`.

### 1.1 Canonical JSON

Used for hashing. Implementations MUST reproduce it byte-for-byte:

- Objects: keys sorted by UTF-16 code unit order (all protocol keys are ASCII,
  so this equals byte order); no whitespace; members whose value is
  `undefined` are omitted (JSON has no such value anyway).
- Arrays: in order, no whitespace.
- Numbers: **integers only**, within ±(2^53−1), base-10, no exponent, no `-0`.
  Floats MUST NOT appear in events.
- Strings: as ECMAScript `JSON.stringify` (ES2019+): escape `"` `\`; `\b \f \n
  \r \t`; other code points < U+0020 as `\u00xx` (lowercase hex); lone
  surrogates as `\udxxx` (lowercase); everything else literal (no `\/`, no
  escaping of non-ASCII).
- `true`, `false`, `null` as literals.

## 2. Identity and addressing

- An identity is a 32-byte Ed25519 **seed**. The public key `pk` (hex64) is the
  author id. NKN uses the same key type, so `pk` is also the NKN public key.
- Recovery code (reference client UI): `DBBS1-<hex seed>-<first 4 hex of H(seed bytes)>`.
- A device connects to NKN with identifier `id` and therefore has the NKN
  **base address** `id.pk`. The reference client uses `d1-<8 hex>` per device
  (stable). Extra browser tabs of the same profile do not connect at all; they
  relay through the connected tab (§16.1). One identity MAY have many
  devices, each with its own base address.
- Identifiers MUST match `[A-Za-z0-9_-]{1,32}` and MUST NOT match `^__\d+__$`.

## 3. Events

All content is a stream of immutable, signed events:

```json
{
  "v": 1,
  "k": "post",
  "b": "<board id hex64 or empty>",
  "a": "<author pk hex64>",
  "t": 1764123456789,
  "p": "<parent event id hex64 or empty>",
  "c": { "...kind specific..." },
  "w": 123456,
  "id": "<hex64>",
  "s": "<hex128>"
}
```

| field | type | meaning |
|---|---|---|
| `v` | int | event format version. `1` fixes the id/sig/PoW rules below |
| `k` | string | kind, `[a-z0-9_-]{1,16}` (§4) |
| `b` | string | board id, or `""` for global kinds |
| `a` | hex64 | author public key |
| `t` | int | creation time (ms), author's clock |
| `p` | string | parent event id, or `""` |
| `c` | object | content, schema depends on `k` |
| `w` | int | proof-of-work nonce |
| `id` | hex64 | `H(canonical(event without "id" and "s"))` |
| `s` | hex128 | `Ed25519.sign(seed, bytes(id))` (the 32 raw id bytes are signed) |

### 3.1 Validation (MUST, in this order is fine)

1. Exactly the ten top-level fields above, with the stated types.
   (Extensions go inside `c`, never at top level.)
2. `v == 1`. Events with other `v` MUST be ignored by v1 clients.
3. `t <= now + 3600000` (one hour clock-skew tolerance).
4. UTF-8 length of `canonical(event without id,s)` ≤ 65536 bytes.
5. Recomputed id equals `id`.
6. Proof of work: the number of leading zero **bits** of the id ≥ `POW(k)`.
7. `s` verifies against `a`.

Kind-specific content rules (§4) are applied at **interpretation** time, not at
storage time: a structurally valid event with a strange `c` is still stored
and forwarded; it just isn't displayed.

### 3.2 Proof of work

| kind | bits | | kind | bits |
|---|---|---|---|---|
| `board` | 18 | | `profile` | 14 |
| `post` | 16 | | `del` | 11 |
| `reply` | 15 | | `mod` | 11 |
| `react` | 12 | | `x` | 16 |
| any other kind | 15 | | | |

Miners increment `w` and recompute the id until the target is met. Because
`w` is the last key in canonical order, miners can hash the constant prefix
once and only re-hash the tail (`<w>}`) per attempt.

## 4. Kinds

Unknown kinds MUST be stored and forwarded if valid (§3.1) and admitted by the
local policy (§13.1, §16.1) exactly like known kinds, and MAY be ignored
for display. Strings below are limits on what clients display; clients SHOULD
truncate rather than reject.

| kind | `b` | `p` | `c` |
|---|---|---|---|
| `board` | `""` | `""` | `{name ≤60, desc ≤500}` creates a **public** board; board id = event id; owner = `a` |
| `post` | board | `""` | `{title ≤200, body ≤20000, att?: [Att] ≤10}` thread root |
| `reply` | board | root post id | `{body ≤20000, att?: [Att], re?: reply id being answered}` |
| `react` | board | target id | `{e: emoji ≤16 chars}`. One per (author, target, e) |
| `del` | board | target id | `{}`. Hides target if `a` = target author or board owner |
| `mod` | board | `""` | `{op, target}` from board owner only. `op` ∈ `ban`,`unban` (target = pk), `pin`,`unpin` (target = post id), `vouch`,`unvouch` (target = pk, approved member), `mode` (target = `open` \| `members`, §13). Ops are applied in `t` order; the last one per (op-pair, target) wins |
| `profile` | `""` | `""` | `{name ≤40, bio ≤300}`. Latest `t` per author wins |
| `x` | private board | `""` | encrypted inner event, §5.2 |
| `app` | app scope (§17.3) | `""` | `{app: app key, type ≤24, d: any canonical JSON}` app data, ≤ 24 KiB. PoW = default 15 bits |

Reserved for future use: `edit`, `poll`, `vote`, `report`, `link`, `key`.

### 4.1 Attachment reference `Att`

```json
{ "h": "<hex64 H(blob bytes)>", "n": "file name", "m": "mime/type", "s": 123456, "iw": 1600, "ih": 900 }
```

- `s` = exact blob byte length. `iw`/`ih` optional (images).
- `o` (optional): up to 2 NKN addresses of the uploader at the time of posting
  (`<identifier>.<pk64>`). Only a hint of where to fetch the blob (§6); old
  clients ignore it.
- `app` (optional, `.dapp` files): `{k: app key, v: version, p?: parent key,
  t: title, d?: description, i?: icon, f?: inherits}` copied from the package when it is
  attached (`t`/`d` keep the package's locale map, each text ≤ 60 / ≤ 160
  chars). It is an untrusted hint that lets clients show the app's name and
  "installed / update / older" without downloading. The package itself is
  still verified (§17.1) when fetched. Clients name such attachments
  `<name>-<version>.dapp`, and show the title rather than the file name.
- Reference client limits: ≤ 5 MiB per blob, ≤ 10 MiB per event, ≤ 10 blobs.
- Images are re-encoded client-side (WebP/JPEG, ≤1600 px) which also strips
  EXIF/GPS metadata. Only `image/{webp,jpeg,png,gif,avif}` are shown inline;
  every other type MUST be offered as a download (never rendered in-origin).

## 5. Boards

### 5.1 Public boards

- Created by a `board` event. Board id = that event's id. Owner = its author.
- The **Lobby** is built in: id = `H("dandelion-bbs/v1/board/lobby")`, no owner.

### 5.2 Private boards

- Creator draws a random 32-byte key `K`. Owner = creator pk `o`.
- Board id = `H("dandelion-bbs/v1/private-board/" + hex(K) + "/" + o)`.
  The id binds the owner, so members cannot claim ownership.
- Every event of the board is an outer event `k = "x"`, `b = board id`,
  `p = ""`, `c = {n: b64(nonce24), d: b64(secretbox(canonical(inner), nonce, K))}`
  with `inner = {k, p, c}` using the public kind semantics of §4
  (`a` and `t` are taken from the outer event).
- The first inner `board` event by `o` gives the name/description.
- Blobs of private boards are stored as `nonce24 || secretbox(plain, nonce, K)`;
  `Att.h` and `Att.s` refer to the encrypted bytes.
- Anyone holding `K` can read and write. Revocation = create a new board.
- Metadata that remains visible to everyone: board id, author pk, time, size.
- Peers MAY store and relay `x` events of boards they cannot read (blind
  replication, within their storage budget) to keep private boards alive in
  sparse networks; only members can read them. Members always keep them.

## 6. Blobs

- Content-addressed by `H(bytes)`. Transferred in ranges via `bget` (§8).
- Receivers MUST verify the full hash before storing or displaying.
- Peers SHOULD keep blobs they authored (pinned) and cache blobs they fetched.
  The reference client also pre-fetches attachments of boards the user joined.
- Sources, in order: hinted peers we are connected to (the attachment's `o`,
  the peer that delivered the event, the author's known addresses
  `*.<author pk>`), other connected
  peers, then hints we are not connected to. When none holds the blob, a
  user-initiated fetch asks up to 24 recently seen, unconnected peers in
  parallel (`bget` with `l = 1`) and downloads from those answering `bdat`.
  Background pre-fetch does not do this.
- A peer answering `bno` MAY add `alt`: up to 6 addresses it believes hold the
  blob (the `o`, delivering peer and author addresses of events it has that
  reference it). The asker adds them to its sources. A `bno` does not count as
  a failed try, so many peers without the blob cannot exhaust the retries.
- NKN cannot always deliver between two given peers. A peer that lacks a blob
  but has `alt` for it MAY fetch it itself (a pull-through cache, unpinned)
  and answer `bno {h, alt, f: 1}`: the asker SHOULD ask that peer again a few
  seconds later instead of dropping it. The reference client relays at most 3
  blobs per 30 s and retries a failed relay after 60 s.

## 7. Transport (NKN)

- Clients use the NKN SDK `MultiClient` with **4 sub-clients**, `originalClient = false`.
  Physical addresses are `__0__.<base>` … `__3__.<base>`.
- A minimal implementation MAY use a single NKN `Client` with identifier
  `__0__.<id>`; it MUST send to `__0__.<peer base>` (the SDK MultiClient does
  this automatically for all sub-client indices).
- Payloads are UTF-8 JSON text. NKN end-to-end encryption SHOULD stay enabled.
- Request/response uses NKN's reply mechanism: the handler's return value is
  sent back as reply to the request's message id.
- NKN max message size is 4 MiB; implementations SHOULD keep messages ≤ 1 MiB.
- **Store-and-forward**: senders MAY set `msgHoldingSeconds` so NKN nodes keep
  the message for an offline destination. Holding is best-effort; nodes may
  shorten it.

### 7.1 Second transport: Nostr relays (capability `nos1`)

Public [Nostr](https://github.com/nostr-protocol/nips) relays (plain WebSocket
servers that forward small signed events) are a second, independent path. They
keep a client usable when NKN is slow, blocked or down, lower voice delay, and
make discovery faster. Clients connect to a few relays at once (reference: 4 of
a user-editable list) and advertise `nos1` in `hello.caps` and in room
`join`/`welcome` (`caps`).

- **Nostr layer**: events are signed with a random secp256k1 key per session
  (BIP-340), unrelated to the identity. Relays only route; every payload below
  carries its own end-to-end protection, so a relay can drop or delay messages
  but cannot read or forge them.
- **Peer messages** (kind 25070, ephemeral, tag `p = H("dandelion/v1/nostr/inbox/" + pk)`):
  `content = b64(sender_pk ‖ nonce24 ‖ secretbox(json, nonce, k))` with
  `k = X25519(x(sk_sender), x(pk_receiver))`, where `x()` maps the Ed25519 keys to
  X25519 (secret: first 32 bytes of SHA-512(seed); public: `u = (1+y)/(1−y)`).
  `json = {a: sender address, t: ms, p: wire message (§8) as text, i?: request id, r?: reply to id}`.
  Receivers check that `a` belongs to `sender_pk`, that `t` is within 90 s and that
  the nonce is new. The wire message is then handled exactly like one from NKN
  (source = `a`); a reply goes back with `r`. Messages > 40 000 characters are not
  sent this way (`err {e: "big"}` for replies).
- **Choosing the path**: when NKN is down, everything goes over Nostr. Otherwise
  requests go over NKN and, for peers with `nos1`, also over Nostr after 2.5 s
  without a reply; room messages (§17.7) to such peers are sent on both at once.
  Both copies carry the same `mx` (hex ≤ 16); receivers handle a given
  `(source, mx)` once and answer duplicates with the same reply.
- **Table channels** (kind 25070, tag `p = H("dandelion/v1/nostr/chan/" + nk)`): `nk` is
  a random key in the table state (`tb.nk`, never given to apps) that the host
  replaces whenever a member leaves or is kicked. `content = b64(nonce ‖ secretbox({f: pk, t, d, s}, nonce, H("dandelion/v1/nostr/chankey/" + nk)))`,
  `s = Ed25519(sk_f, "dandelion-chan/v1\n" + tag + "\n" + t + "\n" + d)`. Used for
  voice (`d = {o: "vo", q, f}`, §17.12): one event reaches every member, and
  receivers keep whichever copy of a batch (channel or host relay) arrives first.
- **Presence** (kind 30078, `d = "dandelion/v1/presence"`, tag
  `p = H("dandelion/v1/nostr/presence")`, NIP-40 expiration 1 h): `{a, caps, t, core?, s}` with
  `s = Ed25519(sk, "dandelion-presence/v1\n" + a + "\n" + t [+ "\n" + core.h + " " + core.v + " " + core.s])`,
  published every 20 min (`core` as in `hello`, §19).
  Clients read the last hour of presences as candidate peers (§10.4).
- **Room beacons** (kind 30078, `d = "dandelion/v1/room/" + room`, tag
  `p = H("dandelion/v1/nostr/app/" + app key)`, expiration 90 s): `{b, s}` where `b` is
  the beacon of §17.7 as text and `s = Ed25519(sk_host, "dandelion-beacon/v1\n" + b)`.
  Closing a room publishes `{…, closed: 1}`. Because relays keep these events, the
  plaza lists open rooms right away. Hidden tables are never published.
- **Privacy**: relays see the client's IP address, message sizes and timing, and
  which inbox/channel tags are used (as NKN nodes see addresses). They never see
  content. The transport can be switched off in the settings.

## 8. Wire messages

Every message is `{"dp": 1, "t": "<type>", ...}`. `dp` is the wire major
version. Receivers MUST answer an unknown `t` with `{dp:1,t:"err",e:"unknown"}`
and an unsupported `dp` with `{dp:1,t:"err",e:"dp"}`. Unknown fields MUST be ignored.

**Message size.** A browser NKN client on an https page talks to its node over
WebRTC, where one message is at most 64 KiB including NKN's own framing; larger
messages are dropped. Every message SHOULD therefore stay ≤ 56 KiB of UTF-8
JSON: batches of events are split, `ids` and `get` replies stop early, and
blobs move in chunks of ≤ 40 KiB (`bdat` carries base64). Peers that keep to
this advertise the cap `wire1`. Requesters ask in small batches (reference:
≤ 20 ids per `get`, ≤ 6 from peers without `wire1`, halved after a timeout;
~700 expected ids per `ids`) so that older peers' replies fit too.

| request | reply | notes |
|---|---|---|
| `hello {app, caps[], peers[], cnt, core?}` | `hello {...}` | handshake + peer exchange. `caps` e.g. `ev1 sum2 blob1 pex1 rdv1 app1 wire1 nos1`. `core = {v, h, s}`: the platform core the sender runs (§19) |
| `push {evs[] ≤300}` | `ok {n}` | new events. MAY be sent with `noReply` and holding |
| `sum {bs[] ≤300, all?}` | `sum {v:2, d: {scope: [count, xor, hz]}}` | digest per **scope** (§9) the responder holds, for the scopes in `bs`; with `all: true` also for its other scopes (≤ 300 total) |
| `dsum {b, from}` | `dsum {d: {day: [count, xor]}}` | per-day digests of scope `b` for days ≥ `from` |
| `ids {q: [[scope, day, prefix]] ≤40}` | `ids {d: {"scope\|day\|prefix": [id...]}}` | ids of that day whose hex starts with `prefix` (0–2 hex chars). ≤ 800 ids per reply, answering a prefix of `q`; omitted keys = not answered, ask again |
| `get {ids[] ≤200}` | `evs {evs[]}` | in the order asked, stopping at ~55 KiB; ask again for ids after the last one returned |
| `bget {h, o, l ≤131072}` (reference asks ≤ 40960) | `bdat {h, o, s, d:b64}` or `bno {h, alt?, f?}` | `s` = total blob size |
| `peers {}` | `peers {peers[]}` | |
| `ann {peers[], evs[]?}` | none | announcement, mainly for mailboxes (§10.3) |
| `beacon {...}`, `room {...}` | see §17.7 | app rooms; only sent to peers advertising `app1` |

`xor` = hex16 XOR of the first 8 bytes of the ids. `hz` = the responder's
**horizon** for that scope: the first day it still keeps (0 = everything).

Any request MAY be answered with `err {e: "busy"}` when the responder is over
its resource budget (§16.1). Requesters MUST treat `busy` as "try later"
(back off, try another peer), not as misbehaviour. `err {e: "rate"}` means the
per-source message limit was hit (reference: 240 messages / minute / source).

## 9. Synchronisation

A **scope** is a board id, or `""` for the global kinds (`board`, `profile`).
Each peer holds a set of scopes: `""`, the boards it joined, private boards it
has keys for and, optionally, other boards it helps to store. For each held
scope it may have a horizon `hz` (§16.1).

1. **Gossip with bounded fan-out**: authors push new events to at most 8 live
   peers. A receiver that admits new events relays them to at most 4 other
   live peers. Events from authors in the `new` tier (§13.1) are relayed to at
   most 2 peers after a delay. Events older than 2 days, and events that failed
   the local policy, are not relayed. Dedup by id stops loops. Cost per event is
   therefore constant, no matter how many peers exist.
2. **Store-and-forward**: authors also push their own new events, with holding,
   to a few (reference: 6) recently seen but offline peers and to one mailbox (§10.3).
3. **Anti-entropy** (periodic, and right after a handshake), hierarchical:
   `sum` for the scopes both sides care about → for each scope whose
   `[count, xor]` differs, starting from `max(hz_mine, hz_theirs)`: `dsum` → for
   each differing day, `ids`. Days with more than 600 ids are split by 1 or 2
   hex prefix characters. Then `get` what you miss and admit, and `push` what
   they miss. A scope that still differs after a full pass (for example the peer
   holds events you refused) SHOULD be skipped until either digest changes.
   Requesters SHOULD pace `get` to their own ingest budget.
4. Pending local events are retried until at least one peer acknowledges.
5. A reply whose parent is missing MAY trigger a one-level `get` of the parent
   from the peer that sent it.

Merging is a set union of valid, admitted events, so replicas of the same
scope converge regardless of order (modulo local policy).

## 10. Bootstrap and discovery (redundant layers)

### 10.1 Entering the NKN network
A client needs one reachable NKN JSON-RPC endpoint. Sources, in order:
last working endpoint → user-entered endpoints → built-in seeds
(`https://mainnet-rpc-node-0001.nkn.org/mainnet/api/wallet`) → endpoints
harvested via `getneighbor` (`http://<ip>:<jsonRpcPort>`) and cached.
Pages served over `https:` can only use `https:` endpoints; a locally opened
file can use all of them and is therefore the most robust way to run.

### 10.2 Public directory topic (free today, optional)
- NKN topic `dandelion-bbs-v1`. Clients subscribe with fee `0`, duration
  400000 blocks (fallbacks 100000, 65535), identifier = device id, meta `dp1`.
- Readers call `getsubscribers` with `txPool: true` (free read) and treat
  results as candidate peers.
- If subscribing ever requires a fee, clients MUST stop trying (reference:
  retry after 7 days) and rely on the other layers. Nothing else depends on it.

### 10.3 Rendezvous mailboxes (free, no blockchain)
- 8 well-known public identities: `seed_k = H("dandelion-bbs/v1/rendezvous/" + k)`,
  `k = 0..7`, identifier `r`, base address `r.<pk(seed_k)>`. Their keys are
  public on purpose.
- **Deposit**: send `ann {peers, evs?}` with `noReply` and
  `msgHoldingSeconds` (reference: 7 days) to a mailbox.
- **Visit**: connect briefly as the mailbox (MultiClient, same seed), collect
  held messages for ~10 s, disconnect, then **re-deposit** a merged digest
  (recent peers + up to ~40 recent events ≤ 52 KiB) so the next visitor finds
  it. Mailbox contents are untrusted hints: peers are verified by `hello`,
  events by §3.1.

### 10.4 Other layers
- **Nostr presence** (§7.1): signed presences kept by public relays for an hour;
  also works when NKN cannot be reached at all.
- **Peer exchange**: `hello`/`peers` carry up to 20 recently live peers.
- **Local cache** of peers and NKN endpoints from previous sessions.
- **Manual**: users can paste a peer base address or an NKN endpoint.
- **Share codes** (§12) carry the sharer's address as a bootstrap peer.
- **Packs** (§11), including snapshot copies of the HTML file itself.

## 11. Packs

```json
{ "format": "dandelion-pack", "v": 1, "created": 0,
  "events": [], "blobs": { "<h>": "<b64>" }, "peers": [], "nodes": [],
  "full": false }
```

- Public packs contain public events (no `x`) and optionally their blobs. The
  reference client caps them at 8 MiB of events, in priority order: own
  content, `board`/`mod` events, joined boards (most recently active threads
  first), profiles, then the rest. Muted, blocked and deleted content is left out.
- Importers MUST validate and admit pack events like any other events.
- Full backups (`full: true`) additionally contain `identity` and private board
  keys and MUST be treated as secrets.
- A snapshot HTML is the reference client with a public pack embedded in the
  element `script#dandelion-snapshot` (type `application/json`, every `<`
  escaped as `\u003c`). It imports the pack on first open. Every copy of the
  app can therefore seed a new network by itself.

## 12. Share codes

`<prefix>` + `b64url(JSON)`:

| prefix | JSON | meaning |
|---|---|---|
| `dbbs1n_` | `{a: [base addresses]}` | peer address(es) |
| `dbbs1b_` | `{b, n?, a: []}` | public board (+ bootstrap peers) |
| `dbbs1p_` | `{k: hex K, o: owner pk, n?, a: []}` | private board invite (secret!) |

A raw base address `id.pk` is also accepted as a peer code. Hosted copies MAY
use `#join=<code>` in the URL.

## 13. Moderation

- Public boards: the owner can `del` any post, `ban`/`unban` authors and
  `pin`/`unpin` threads. The Lobby has no owner.
- The owner can `vouch` members. In `mode: members`, posts by authors who are
  neither vouched nor trusted locally are collapsed (still stored and
  synced, shown on demand). This makes a board spam-proof for its readers
  while staying open to write.
- Every user can block authors locally (hide only; still store and relay).
- Proof of work makes each event cost CPU time.

### 13.1 Local admission and relay policy (normative where marked)

There is no global authority, so each client decides locally what it stores,
shows and relays. Policies MUST be applied only to the client's own behaviour.
They MUST NOT be signalled as protocol errors, apart from `busy`.

**Tiers** (from the local point of view):
`me`; `trusted` (marked by the user, or the owner/vouched member of the event's
board); `known` (an author whom `me` or a trusted author replied to or reacted
to, or one endorsed by ≥ 2 such known authors, or vouched on a board whose owner
is trusted or known); everyone else is `new`.

**Reference policy:**

- **Quotas** per author, counted in calendar buckets of the event's own `t`, so
  every peer reaches the same decision regardless of arrival order. For `new`:
  posts 4/10 min, 10/h, 30/day; replies 12/10 min, 40/h, 150/day;
  reactions 30/10 min, 120/h, 500/day; boards 2/day; profiles 4/h, 10/day.
  `known` × 3, `trusted` × 10, `me` unlimited. Events older than 2 days are
  only checked against daily quotas, so history can be synced.
- **Burst cap**: ≤ 24 unsolicited (pushed) recent events per author per
  10 minutes (× tier multiplier).
- **Duplicate content**: the same normalised title+body (≥ 24 chars) plus the
  same attachments from more than 2 authors, or more than twice from one
  author, is refused for non-trusted authors.
- **Strikes**: ≥ 15 refusals of recent events within an hour mute a `new`
  author locally for 24 h. Their content is collapsed, not relayed, and not
  re-fetched.
- **Ranking**: threads by `new` authors are sorted as if 30 min older.
  Muted authors and unapproved authors in `members` boards are collapsed.
- **Relay**: see §9 item 1. The policy only weakens propagation. Content that one
  peer refuses can still reach readers through others, so the network can
  never be censored by a single policy.

Sybil identities are cheap but each one starts in the `new` tier. Floods are
therefore slow, reach few peers and stay collapsed. Endorsement by people you
trust is the only way up.

## 14. Versioning and extension rules

- `dp` (wire major) changes only for incompatible wire changes; new message
  types and fields are added within `dp:1` and advertised via `caps`.
- `v` (event format) changes only if hashing/signing changes. New kinds and new
  `c` fields are added within `v:1`. Clients MUST preserve events byte-exactly
  (they are stored as received) so unknown fields survive relaying.
- Unknown `c` fields MUST be ignored. Custom fields SHOULD be prefixed `x-`.
- Topic, rendezvous and board-id derivations contain `v1`. A future v2 client
  SHOULD keep serving the v1 layers during a transition period.
- Packs carry `v`; local databases carry their own schema version.

## 15. Security and privacy notes

- Event ids, author keys and timestamps are public; NKN addresses reveal which
  device a peer uses. Do not post anything you would not publish.
- Private boards hide content and attachment names, not membership metadata.
- Share codes for private boards are secrets; anyone holding one can read/write.
- Clients MUST escape all user text and never render attachments as HTML.
- The reference client stores everything locally (IndexedDB) and makes no
  network requests other than to NKN.

## 16. Reference client notes (informative)

- Single file, no external assets. Built from `nkn-sdk` 1.3.6 (Apache-2.0) and
  `tweetnacl` 1.0.3 (Unlicense), inlined.
- UI languages: zh-CN, zh-TW, en, ja, ko, es, fr, de, ru (auto-detected).
- IndexedDB `dandelion-bbs` (schema 1): `events`, `bmeta`, `bdata`, `peers`, `kv`.
  The name and the other `dandelion-bbs…` identifiers (topic, derivation strings,
  `BroadcastChannel`, Web Lock, share-code prefixes `dbbs1…`) are kept on purpose
  for compatibility. App state lives in `kv`: `apps`, `appdata:<key>`,
  `appOffers`, `appsRemoved`.

### 16.1 Resource limits (so the app can stay open for months)

- **Event budget**: 24 MiB of event JSON by default (12 MiB when
  `navigator.deviceMemory ≤ 4`), user-selectable. Over budget, the client
  first releases boards it only helps to store (and stops accepting them),
  then advances the horizon `hz` of joined boards day by day. Own events,
  `mod`/`board` events, pinned and participated threads, and threads active
  after the horizon are kept. At least the last 3 days are always kept. If the
  hard limit is still exceeded, events by `new` authors are evicted first, then
  the oldest. Evicted ids are not re-fetched.
- **Helper scopes**: other boards are only accepted while the store is below
  70 % of the budget.
- **Attachment cache**: separate LRU budget (default 512 MiB); own uploads pinned.
- **CPU**: signature checks of unsolicited events are token-bucketed
  (1800/min visible, 600/min in a background tab); sync pacing follows the
  same budget. Rendering stops while the tab is hidden.
- **Bandwidth served**: ≤ 24 MB/min (8 MB/min hidden), ≤ 40 blob chunks/min per
  peer and ≤ 240/min total (90 hidden). Beyond that the client answers `busy`.
- **Peers**: ≤ 3000 cached addresses. One peer may introduce ≤ 60 new
  addresses per day. The client keeps ≥ 6 outbound connections it dialled
  itself, chosen round-robin across discovery sources (eclipse resistance).
  Keepalives go only to outbound peers.
- **Tabs**: one tab per browser profile holds the network lock (Web Locks). The
  other tabs read the shared IndexedDB and hand their new events and blob
  requests to it over `BroadcastChannel`. They take over when it closes.
- **Extinction resistance**: if no peer has been reachable for 10 minutes, the
  UI suggests exporting a snapshot HTML (§11). The pending queue, peer cache,
  mailboxes and manual peers all persist, so a single surviving copy can
  restart the network.

## 17. App platform

Apps (plugins) are single-file web apps distributed as signed packages. They
run sandboxed inside the client and talk to it only through a message API.
The network is unchanged: app data travels as ordinary events (§3) and
packages as ordinary blobs (§6).

### 17.1 Package format (`.dapp`)

File extension `.dapp`, media type `application/vnd.dandelion.app+json`, UTF-8
JSON, ≤ 4 MiB:

```json
{ "format": "dandelion-app", "v": 1, "name": "minesweeper", "pub": "<hex64>",
  "version": "1.0.0", "api": 1, "icon": "💣",
  "title": {"en": "…", "zh-CN": "…"}, "desc": {"en": "…"},
  "parent": "<parent app key> | \"\"", "slot": "game",
  "slots": {"game": {"allow": ["storage", "rooms"]}},
  "permissions": ["storage", "rooms"], "html": "<!DOCTYPE html>…",
  "created": 0, "sig": "<hex128>" }
```

- `name` matches `^[a-z][a-z0-9-]{1,31}$`; `version` is `MAJOR.MINOR.PATCH`
  (integers ≤ 9999); `api` is the platform API level (currently 1). Clients
  MUST refuse packages with a higher `api` than they implement.
- `title`/`desc` are strings or locale → string maps; `icon` is ≤ 8 chars
  (an emoji); `html` is a complete HTML document, ≤ 3 MB. Clients accept a
  plain string, but published apps SHOULD give every UI language (`en`,
  `zh-CN`, `zh-TW`) for `title` (≤ 80), `desc` (≤ 600) and each mode's
  `title` (≤ 30) and `desc` (≤ 200); `build/pack-app.mjs` refuses packages
  that miss one.
- **App key** = `name + "." + pub[0..20]`. The key identifies the app.
  Same name with another publisher is a different app.
- `parent` (optional) is the key of the app this one installs *into*, and
  `slot` names the parent's slot. `slots` (optional, ≤ 8) declares which
  permissions sub-apps in each slot may receive. Nesting depth ≤ 3.
  `slots[s].table: true` makes the parent a *table owner* (§17.11): sub-apps in
  that slot play on tables that the parent owns.
- `modes` (optional, ≤ 12) lists the game variants of a table game:
  `{"ddz": {"title": {…}, "desc": {…}, "seats": 3, "min": 3, "bots": true}}`
  (mode id matches the slot pattern, `1 ≤ min ≤ seats ≤ 8`, `bots` defaults to true).
- **Signature**: `sig = Ed25519(sk_pub, SHA-256(utf8("dandelion-app/v1\n" + canonical(package without "sig"))))`
  (canonical JSON, §1.1). Clients MUST verify it before storing or running a package.
- **Updates** are packages with the same key (so same publisher key) and a
  higher version. Clients MUST ask the user before installing third-party
  updates. If the update requests new permissions, those MUST be confirmed
  separately. The reference client keeps one previous version for rollback.
- **Lineage** (`inherits`, optional): up to 8 app keys whose data this app can
  import, e.g. a new app built by someone else on top of an open-source or
  documented app. Only the original key can update an app, so such an app is
  always a separate app (own key, data, scope, rooms and tables) that lives side
  by side with the original. Anyone can claim `inherits`, so it grants nothing
  by itself: clients never treat it as an update and copy data only when the
  user picks the source (at install, or later from the app page). Importing
  copies `appdata` of the source into the new app (replacing what the new app
  had); the source app and its data are untouched. Clients SHOULD show related
  apps on the app page — what it inherits from, what inherits from it, and
  others inheriting the same source, installed or only seen in posts — so
  users find other branches of the same lineage. Old clients ignore the field.

### 17.2 Distribution

- **Attachments**: a post or reply with a `.dapp` attachment (or one with the media
  type above) is shown as an install card. The blob is fetched only on user
  action, then verified, then a permission dialog is shown. After installation
  a top-level app opens in the main menu and a sub-app opens inside its parent.
- **App sharing board**: a built-in ownerless public board,
  id = `H("dandelion/v1/board/apps")`, joined once by default (the user may leave).
- **Discovery**: clients MAY list `.dapp` attachments found in held posts. The
  reference client groups them by app key (from the downloaded package, else the
  attachment hint `app`, §4.1), shows the highest version, and marks updates of
  installed apps in the App Center. Installing or updating still needs a click
  and the permission dialog.
- **URL**: the user MAY install a package from an `https` link (plain `http`
  only for `localhost`). GitHub file pages `github.com/<o>/<r>/blob/<ref>/<path>`
  are fetched from `raw.githubusercontent.com`, then
  `cdn.jsdelivr.net/gh/<o>/<r>@<ref>/<path>`. The download is anonymous
  (no credentials, no referrer), ≤ 4 MiB, and verified like any package. The
  client remembers the link as the app's source (`src`) and re-fetches it at most
  once a day; a newer package with the same app key becomes an offer (see Packs),
  never an automatic install. A link that serves another app key is an error.
- **Built-in apps** are part of the platform core (`apps` in §19; older files:
  a JSON array in `script#dandelion-apps`). They are installed
  or updated at start-up with their requested permissions. Uninstalling a
  built-in app is remembered (`kv appsRemoved`).
- **Packs** (§11) MAY carry `apps: [package]`. Importing a public pack MUST NOT
  install anything: the packages are only *offered* to the user. A full backup
  additionally carries `appState: {reg: {key: {grants, enabled, data}}, removed}`
  and restores apps, grants and app data. Old clients ignore both fields.

### 17.3 App events and scopes

- **App scope** = `H("dandelion/v1/app-scope/" + key)`. App events are
  `kind: "app"`, `b` = app scope, `p` = `""`, `c = {app: key, type, d}`.
  `type` matches `^[a-z0-9_-]{1,24}$`; `canonical(c)` ≤ 24 KiB.
- Receivers index an app event only if `b == H(... + c.app)`.
- A client holds (stores and syncs, §9) the scopes of the apps it has
  installed, like joined boards. Other scopes follow the helper rules of §16.1.
  1.x clients treat app events as an unknown kind (§4): they store and relay
  them when helping, under the `other` quota.
- Uninstalling an app releases its scope (§16.1 eviction).

### 17.4 Permissions

| permission | grants |
|---|---|
| `storage` | private key-value storage on this device, ≤ 1 MiB per app |
| `identity` | read the user's public key and nickname |
| `social` | read the local trust tier (§13.1) of other users |
| `publish` | publish app events in its own scope (never forum kinds) |
| `sign` | sign app statements (§17.6) |
| `rooms` | create/join real-time rooms (§17.7) |
| `children` | list and open its sub-apps |

The user picks the permissions to grant at install time and can revoke them
at any time. A grant change restarts the app. A sub-app's effective permissions
= its grants ∩ its parent's `slots[slot].allow`. Always available: app info,
toasts, title, in-app route, user names, `attest.verify`, `crypto.hash`.

### 17.5 Sandbox and API

- The app document runs in an `<iframe sandbox="allow-scripts">` (opaque origin,
  no same-origin access, no popups, no top navigation) built from `srcdoc`. The
  client prepends a `<head>` with this Content-Security-Policy:
  `default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline';
  img-src data: blob:; font-src data:; media-src data: blob:; connect-src 'none';
  worker-src 'none'; frame-src 'none'; child-src 'none'; object-src 'none';
  form-action 'none'; base-uri 'none'`, a no-referrer policy and the SDK script.
  Since this `<head>` comes first, it is in force before any app code runs.
  The SDK removes `RTCPeerConnection` and nested-frame `contentWindow` access.
  The client's own CSP is inherited as well. A second `load` of the frame
  (navigation) kills the app.
- The client sends `{t: "dapp-init", info}` plus a `MessagePort` once. Calls are
  `{id, m, p}` → `{id, r}` or `{id, e}`; notifications are `{ev, d}`
  (`ping`, which the SDK answers with `{pong}`; `route`, `visibility`, `theme`,
  `events`, `room`, `rooms`, `children`, `table`, `tmsg`).
- Methods: `app.info`; `ui.toast {text, kind}`, `ui.title {text}`,
  `ui.route {path}` (path `^[A-Za-z0-9/_.=&%-]{0,200}$`, reflected in the URL);
  `ui.openUser {pk}` (opens the platform page listing that user's posts, `#/u/<pk>`);
  `storage.get/set/del/keys`; `identity.me`; `users.info {pks}`;
  `events.publish {type, d}` → event id; `events.query {type?, since?, author?, limit ≤1000}`;
  `attest.sign {stmt}` → `{pk, sig}`; `attest.verify {items: [{pk, sig, stmt}] ≤500}` → `[bool]`;
  `crypto.hash {v}` → hex SHA-256 of canonical JSON; `rooms.create/list/join/send/leave`;
  `children.list`, `children.open {key, path}`; `platform.openApps`;
  tables (§17.11): `table.get`, `table.list`, `table.refresh`, `table.create {g, mode, name, vis, lock, pass, max}`,
  `table.join {code} | {room, host, pass}`, `table.leave`, `table.send {d, to?}`,
  `table.seat {a: sit|stand|ready, s, on}`, `table.begin`, `table.end {d, sum}`,
  `table.agree {hand, d}`, `table.stash {k, set?, v?}`;
  mental poker (§17.13): `crypto.ecPoints {label, n ≤ 512}`, `crypto.ecMul {pts, k}`,
  `crypto.ecMulEach {pts, ks}` (≤ 512 points per call, ≤ 60000 points/min per app).
- Routes: `#/apps` (App Center), `#/a/<k1>/<k2>…:<path>` (an app chain; the
  last key runs and must be a child of the previous one).
- Limits (reference): 3000 calls/min per instance, 30 publishes/min, 60
  signatures/min per app; payloads must be canonical JSON (integers only).

### 17.6 Attestations

`attest.sign` returns `Ed25519(sk_user, SHA-256(utf8("dandelion-app-attest/v1\n" + key + "\n" + canonical(stmt))))`.
The domain prefix and the app key bind the signature to one app, so it can never
be replayed as an event (§3) or for another app. Apps never see private keys.

### 17.7 Rooms (wire, capability `app1`)

Small real-time groups (≤ 16) in a star topology through the host. Messages
are sent with `noReply` except `join`. The sender identity is the public key
in the NKN source address (`id.pk`), which NKN authenticates.

- `beacon {app, room: hex16, name, n, max, meta, host: addr, hop: 0|1, tb?}` — the
  host announces an open room every 15 s to ≤ 8 peers with `app1`, and also sends
  its open-room beacons straight to an `app1` peer right after a `hello` exchange
  with it (at most once per 15 s per peer). A receiver
  with `hop: 0` (and `host` = source) MAY relay it once with `hop: 1` to ≤ 4 peers.
  Clients keep beacons ≤ 60 s.
- `room {op, app, room, …}`:
  `join` → reply `room {op: "welcome", members: [pk], meta}` or
  `room {op: "deny", e: "full" | "closed" | "noRoom"}`;
  `msg {d, to?}` (guest → host; the host delivers it and forwards to `to` or to
  all other members, adding `from`); `msg {from, d}` (host → guest);
  `peers {members}`; `leave`; `close`; `ka` (keepalive every 10 s; a member
  silent for 35 s is dropped). `canonical(d)` ≤ 32 KiB.
- Tables (§17.11) add: `tb {g, mode, seats, sat, play, lock, gt?, gi?, mt?}` in beacons
  (`gt`/`gi`/`mt`: the game's title locale map, icon and mode title, for users who lack the game);
  `join {pw?}` and `deny {e: "password"}`; `welcome {tb, chat}`;
  `tb {tb}` (host → guests, full table state on every change); `ctl {c}`
  (guest → host requests); `chat {x}` / `chat {from, x, at}`; `vo {q, f}` /
  `vo {from, q, f}` (voice, §17.12); `msg {g, …}` (game messages carry the
  table's current game key and are dropped by other games);
  `q {apps: [key ≤ 8]}` → `list {rooms: [beacon ≤ 40]}` (ask a peer which rooms
  it knows, used by the plaza's refresh).
- Room traffic has its own per-source budget (reference 900/min) instead of
  the 240/min limit of §8. Relay tabs cannot hold rooms.

### 17.8 Resource management (reference client)

Only the app on screen runs (one instance). It is stopped — iframe removed,
port closed, timers cleared, rooms closed or left, pending calls dropped —
when the user navigates away, the tab stays hidden for 2 min (10 min with an
open room), the app or one of its ancestors is updated, uninstalled or
re-permissioned, or it fails the watchdog (no `pong` 20 s after a `ping`).
Package and data caches are bounded, and beacons expire. The App Center shows
what is running.

### 17.9 Security notes

- The sandbox gives an app no direct network access. Its remaining channel is
  rooms, which reveal the user's NKN address to room members. A nested
  `about:blank` frame could still reach WebRTC in some browsers. The client
  mitigates this but cannot rule it out, so a hostile app could leak the IP
  address and whatever data it was granted.
- Apps cannot read forum data, keys, other apps' storage or the platform DOM.
  They can display misleading content: install only apps from publishers you
  trust (the publisher key is shown on install).
- Packages and app events are public. Do not put secrets in them.

### 17.10 Trustworthy scores without a server (Minesweeper reference app)

The built-in Game Hall (`games`, slot `game`) hosts *Minesweeper Duel*,
a real-time race on the same board. Its results are verifiable by anyone:

1. **Fair board**: each player sends `commit = H(canonical({r}))` for a random
   secret `r`; after all commits are in, all `r` are revealed and checked. The
   seed is `H(canonical({g: gid, r: {pk: r}}))`, so no player (including the
   host) can choose the board. Mines avoid the centre 3×3, which is opened for
   everyone at t = 0.
2. **Replayable moves**: each player's moves are a flat list
   `[cell, Δms, …]` of reveals that changed the board. Replaying them on the
   seed yields `{ok, ms, cells}` deterministically. Implausible speeds
   (> 20 actions/s) are rejected.
3. **Witnesses**: players see each other's progress live. They refuse to sign if
   a claimed time is more than 10 s earlier than the moment the moves arrived.
4. **Statement** `{g: "minesweeper", v: 1, id, lvl, w, h, m, t0, players, commits,
   reveals, res: {pk: {ok, ms, cells, mv}}, rank}` (`rank` = finishers by time,
   then others by cells, then time, ties by pk). Every player in `res` signs it
   (§17.6). Players who left are listed in `players` but not in `res`, and get
   no rating change.
5. **Publication**: every signer publishes `app` event `type: "match"`,
   `d: {stmt, sigs}`. Leaderboards dedupe by `H(stmt)`, re-verify everything
   locally (signatures, commit/reveal, replay, rank) and compute pairwise Elo
   (start 1200, K = 32/(n−1)). Each pair counts at most 5 times per UTC day.
6. **Limits**: cryptography cannot rule out bots or one person playing several
   identities. Clients therefore offer a "trust network only" view that counts
   only matches whose players are `known`/`trusted` locally (§13.1). There is no
   trusted clock either: `t0` is the host's claim.

### 17.11 Tables (persistent game rooms)

A *table* is a room (§17.7) owned by a table owner app (the Game Hall) rather
than by a game. The same group of people can switch games and modes without
leaving it. The platform, not the game, keeps everything around the game.

- **State** (host-authoritative, sent as `tb`): `g` (game app key), `mode`,
  `seats` (≤ 8; a user pk, a bot id `bot1`…`bot8`, or null), `min`, `bots`
  (id → name), `ready`, `away`, `play` (current hand number, 0 = idle), `hand`,
  `scores` (seat id → total), `rounds` (≤ 30 recent results), `voice`, `mute`,
  `name`, `vis`, `lock`, `max` (members including spectators, ≤ 16), `host`,
  `members`, `rev`, `nk` (channel key, §7.1; never given to apps), `gp`
  (`{h, s, v}`: hash, size and version of the host's package of `g`). Members who are not seated are spectators: they see the
  game and can chat and talk.
- **Requests** (`ctl.c.a`): anyone: `sit {s}`, `stand`, `ready {on}`, `voice {on}`,
  `agree {hand, h}`; host only: `bot {s, name}`, `unbot {s}`, `kick {pk}`,
  `mute {pk, on}`, `game {g, mode}`, `opts {name, vis, lock, pass, max}`, `reset`.
  Seat changes, bots and game switches are refused during a hand.
- **Switching games** (`game`): `g` must be an installed child of the owner in a
  table slot and `mode` one of its `modes`. Humans keep their seats first, then
  bots if the new mode allows them; extra players become spectators. Every
  member's client then opens the new game (`#/a/<owner>/<g>:table`). A member
  without that game installed is asked to install it: built-in games from the
  local copy, others by fetching blob `gp.h` from the host (`bget`, §8). The
  package is verified and must have key `g`; the permission dialog follows as for
  any third-party app. A member whose version is older than `gp.v` is offered the
  host's version the same way. This is how a new game spreads to everyone who
  sits at a table with someone who has it.
- **Hands**: the host's game calls `table.begin` (needs `min` seated, increments
  `hand`) and later `table.end {d, sum}`: `d` = seat id → integer score change,
  `sum` a short text. The round is stored with `players`, `h = SHA-256(canonical(d))`,
  `ok = [host]` and `bot` (true if a bot played; such rounds are for fun only).
  The reference kit (`apps/_lib/tablekit.js`) starts a hand once at least `min`
  seats are filled, one of them by a human, and every seated human is ready;
  only the filled seats play (games with a fixed player count set `min = seats`).
  Each other player's game calls `table.agree {hand, d}` after verifying the hand
  itself; the platform sends `agree` with the hash, and the host adds it to `ok`
  only if it matches. Players who leave during a hand are marked `away`; their
  seats are freed when it ends.
- **Visibility**: `vis: false` tables are never beaconed or listed; they can only be
  joined with the invite code `room@hostaddr[/pass]`. `lock: true` tables need the
  password (1–16 letters or digits, sent as `join.pw`) and are shown with a 🔒.
- **Lifetime**: a table belongs to the host's client. It closes when the host
  leaves, or when no app of the owner's chain has been running for 15 s on the
  host. Guests that stop the game stay members until they leave. One table per
  client. Chat (≤ 500 chars, last 80 kept, 30 messages/min per member) lives
  with the table; a joiner gets the last 30.
- **Stash**: `table.stash` keeps ≤ 4 MiB of app data per table in the local
  client's memory, so a game can resume after its frame is reloaded or the game
  is switched back. It is never sent anywhere.

### 17.12 Voice

Push-to-talk (default) or open mic with a level gate. Audio is Opus encoded
with WebCodecs (48 kHz mono, ~20 kbit/s). Packets are batched every ~200 ms into
`vo {q, f: [base64 packet ≤ 400 bytes] ≤ 30}` and relayed by the host to every
member in `tb.voice`. With the Nostr transport (§7.1) the same batches also go
over the table channel (one hop less); receivers play whichever
copy arrives first. Nobody connects directly, so no IP address is exposed to
other members. The host can mute members (chat and
voice). Everything (microphone, encoder, decoders, audio context) is released
when the user leaves voice or the table.

### 17.13 Fair card and tile games (mental poker)

The built-in *Chinese Poker* (Dou Dizhu, Guandan, Tractor, Find Friends) and
*Mahjong* (Tui Dao Hu) deal with the commutative SRA scheme over the Ed25519
group, so no player, the host included, can see or arrange the deck.

1. **Cards** are `N` fixed points `P_i = ecPoints("<game>/<mode>", N)`, derived by
   hashing to the curve (cofactor cleared), so nobody knows discrete logs between
   them. `ecMul(pts, k)` returns `k·P` for each point (`k` a non-zero scalar mod ℓ in
   big-endian hex; points are 32-byte canonical encodings in base64url and are
   rejected if invalid or of small order).
2. **Shuffle**: in seat order each player multiplies every point by a secret
   `a`, shuffles, and passes the deck on. **Lock**: in seat order each player
   removes `a` (`a⁻¹`) and applies a fresh key per position `k_j`. The final deck is
   `D_j = (Π k_j) · P_π(j)`. All intermediate decks are in the log, so they can be
   checked at the end.
3. **Dealing** a position `j` to seat `s`: every other seat releases its `k_j`;
   only `s` applies its own. A public card (kitty, played card, discarded tile)
   gets every key. The engine decides which positions are owed to whom; clients
   release keys only when the deterministic engine says so.
4. **Log**: the host orders actions into a log `{h, i, f, a}`; every client
   replays the log through the same deterministic engine and rejects invalid
   moves. Played cards carry the actor's keys for those positions (`a.show`).
5. **Audit**: at the end every seat reveals `a` and all `k_j`. Each client
   re-runs both passes, checks that every released key matches, that the full
   decryption is a permutation of the deck, and replays the hand with all
   cards known (follow-suit, tributes and claims are checked strictly). Only
   then does it call `table.agree`. A seat caught cheating is named; the hand is
   void if a seat stays away for 60 s.
6. **Trust model**: the host orders actions and runs bots, so it can delay or
   drop messages, but it cannot see others' cards. Log entries are not signed:
   each client checks that every entry in its own name is one it sent, and
   refuses to agree otherwise, so a forged move shows up as a missing `ok`. Collusion
   between players (sharing hands over another channel) cannot be prevented by
   cryptography. Turn timers are local: a player who runs out of time is put on
   autoplay.
7. **No hidden information**: an engine with `N = 0` (e.g. bowling, where every
   client re-simulates every roll) skips the shuffle and the keys. Its seed is
   `H(["tk/v1/nodeck", room, hand])`, public and predictable, so such games
   must not depend on it for fairness. The audit then only exchanges `a` and
   replays the log.
8. **Pacing** (reference tablekit): bots wait `botDelay` (ms, or a function of
   the state); a game may also `hold` bot and autoplay moves while the previous
   move is still animating. Both are local and not part of the protocol.

### 17.14 Fish tank (content-checked built-in app)

The built-in `fishtank` app shows every user's hand-drawn fish swimming in one
shared tank. It is the only app whose events the core inspects: since there is
no server to moderate, every client applies the same deterministic check and
an event that fails it is neither stored nor relayed (`reject` reason `content`).
The check applies to app events whose `c.app` is the key of the built-in
`fishtank` package (§17.3); a fork under another key is an ordinary app.

- Allowed types: `fish` and `del`. Anything else under that key is rejected.
- `del {id}`: the author takes one of their fish back out; clients honour it
  only when the `del` and the fish have the same author.
- `fish {v: 1, l, f, s}`: `l` is a label of at most 12 code points; `f` says which
  way the head points (1 right, −1 left; when absent, clients guess from the side
  of the eye) and does not affect the check; `s` at most 200
  strokes `[c, w, pts]` with colour index `c` 0–15, width index `w` 0–2 and `pts` the
  base64url of byte pairs `x, y` (`x` < 256, `y` < 170, the 256×170 drawing pad),
  at most 2000 points in all. The drawing needs ≥ 12 points and a bounding box
  of ≥ 40 px on its long side.
- Score: the strokes are rasterised with integer arithmetic only (bounding box
  scaled to 46 px and centred on a 56×56 grid, Bresenham lines 2 px wide, then
  2×2 sums giving a 28×28 image with values 0–4) and run through a small
  convolutional network with int8 weights (conv 3×3 1→8, ReLU, max-pool 2;
  conv 3×3 8→16, ReLU, max-pool 2; dense 784→N, ReLU; dense N→1, with N the
  length of the third bias vector). The score is the larger of the logits of the
  image and its mirror image, so a fish may face either way. Arithmetic uses
  only addition, multiplication and comparison of doubles, which every engine
  evaluates identically, so every client computes the same score. The event is
  valid when the score ≥ the model threshold `t`. The weights, scales and `t`
  are part of the reference file `apps/_lib/fishnet.js`; changing them is a
  protocol change.
- The bar is deliberately low: anything with a fish's body or tail and an eye
  should pass, including fish with legs, ears or a dog's head. What it keeps
  out is scribbles, writing and drawings of objects. The model was trained on
  the public Quick, Draw! data set: fish, shark, whale, dolphin and mermaid,
  also with legs, ears or another animal's head grafted on, against objects,
  shapes, writing and scribbles; animals are on neither side. It is a filter
  against obvious non-fish, not a judge of quality.
- The app shows at most one fish per ~26000 px² of tank (4–24). With more fish
  they take turns: a fish stays 40–85 s, swims out by the nearest edge, and the
  least recently shown fish swims in. Each author has at most 5 fish in the tank
  (the newest). The tank is always white; the viewer can only dim it (auto from
  19:00 to 7:00, or forced day / night), so a drawing looks as its author drew it.

## 18. Upgrading from Dandelion BBS 1.x

- **Compatibility**: same wire protocol (`dp: 1`), event format (`v: 1`),
  topic, rendezvous mailboxes, board ids, share codes and IndexedDB schema.
  2.x advertises `app1` in `caps`. 1.x peers ignore it and answer `beacon`/`room`
  with `err unknown`, so 2.x never sends them to peers without `app1`.
- **Same location** (same URL, or the same `file://` path in the same browser):
  open `dandelion.html` instead of the old file. It reuses the existing
  IndexedDB: identity, boards, posts and settings are all there.
- **Different location** (new folder, new host, other browser): in the old
  client use *Settings → Data → Full backup*, then *Import* it in the new one.
  Do not move it through untrusted channels: it contains the identity.
- **Spreading the upgrade**: *Share the platform* publishes a clean copy of the
  client (empty snapshot, no personal data) as an HTML attachment, by default
  in the Lobby. 1.x users see a normal downloadable file. 2.x marks
  `dandelion*.html` attachments as platform packages. Users should only run
  copies from people they trust, or build from source.
- **Downgrade** is possible too: 1.x simply ignores app data.
- **From 2.0 to 2.1**: 2.0 files have no loader (§19), so they are replaced once
  by hand (same location, as above). From 2.1 on, the platform updates itself
  through §19 and the file never needs replacing again.

## 19. Platform core and updates

The HTML file has two parts:

- the **loader** (`script#dandelion-loader`, static, about 60 lines): it never
  changes with updates;
- the **platform core**: everything else (networking, UI, i18n, this spec and
  the built-in apps). A copy is embedded as JSON in `script#dandelion-core`
  (every `<` escaped).

Users deploy the file once; later versions of the core are installed into the
browser and the loader runs them.

- **Core package**: `{format: "dandelion-core", v: 1, version, loader, api, style,
  spec, apps: [package], js: [source…]}`. `loader` is the lowest loader version
  that can run it (currently 1); `js` are scripts run in order (TweetNaCl, the
  NKN SDK, the client). The **core id** is `h = SHA-256(utf8(JSON.stringify(core)))`
  with the keys in the order above. The reference build is reproducible: anyone
  can rebuild a release from the repository and compare `h`.
- **Loader**: reads IndexedDB `dandelion-core` (store `c`, key `active`:
  `{h, version, loader, size, text}`). It runs `active` if its `version` is
  higher than the embedded one and its `loader` is supported; otherwise it runs
  the embedded core. Before running `active` it counts the attempt in
  `localStorage["dandelion-boot"]`, and the core resets the count once it has
  started. After 2 failed starts, or a script error while starting, the loader
  falls back to the embedded core and reports the failed `h`. `#safe` in the
  URL always runs the embedded core.
- **No release keys**: no single key can push code to everyone. Trust comes
  from who runs a core:
  - peers report the core they run in `hello` and in their Nostr presence
    (`core = {v, h, s}`, §8, §7.1);
  - the official repository publishes `release.json` =
    `{format: "dandelion-release", v: 1, version, h, size, file}` next to the
    built file.

  The reference client checks it via `cdn.jsdelivr.net/gh/…` and
  `raw.githubusercontent.com`, twice a day, on by default and can be switched
  off. The user sees, for each newer core, how many peers run it, which of
  their *trusted* contacts run it, and whether it is the GitHub build. Several
  different `h` with the same version number are flagged.
- **Download**: a core is a blob of size `s` and hash `h`. It is fetched with
  `bget` (§8) from online peers that run it, or from the repository (the
  embedded core of `file`, whose hash must equal `h`). Any client serves the
  cores it runs or holds. A platform HTML attached to a post (§18) or a local
  file can also be used. The reference client downloads automatically (≤ 3 a
  day) only cores that are vouched for: the GitHub build, run by a trusted
  contact, or run by ≥ 3 peers. It then reminds the user.
- **Install**: always confirmed by the user, with the evidence above and a
  warning that the core controls the identity. It writes `active` (the old one
  becomes `prev`) and takes effect on reload. The user can roll back to `prev`
  or to the embedded core. Only newer versions are offered.
- **Sharing**: exported and shared files (§11, §18) embed the *running* core,
  so every copy passed on is as new as its sender's.
- **Data**: the core and the user data live in separate databases. Cores MUST
  only make additive changes to the data schema, so that rolling back keeps
  working.
