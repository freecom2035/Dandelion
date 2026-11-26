# Dandelion BBS Protocol — `dandelion/1`

Status: v1 (stable core, extensible). This document is embedded in the reference
client (`dandelion-bbs.html`) so that every copy of the app carries the full
specification needed to build a compatible client.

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

Reserved for future use: `edit`, `poll`, `vote`, `report`, `link`, `key`.

### 4.1 Attachment reference `Att`

```json
{ "h": "<hex64 H(blob bytes)>", "n": "file name", "m": "mime/type", "s": 123456, "iw": 1600, "ih": 900 }
```

- `s` = exact blob byte length. `iw`/`ih` optional (images).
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

## 8. Wire messages

Every message is `{"dp": 1, "t": "<type>", ...}`. `dp` is the wire major
version. Receivers MUST answer an unknown `t` with `{dp:1,t:"err",e:"unknown"}`
and an unsupported `dp` with `{dp:1,t:"err",e:"dp"}`. Unknown fields MUST be ignored.

| request | reply | notes |
|---|---|---|
| `hello {app, caps[], peers[], cnt}` | `hello {...}` | handshake + peer exchange. `caps` e.g. `ev1 sum2 blob1 pex1 rdv1` |
| `push {evs[] ≤300}` | `ok {n}` | new events. MAY be sent with `noReply` and holding |
| `sum {bs[] ≤300, all?}` | `sum {v:2, d: {scope: [count, xor, hz]}}` | digest per **scope** (§9) the responder holds, for the scopes in `bs`; with `all: true` also for its other scopes (≤ 300 total) |
| `dsum {b, from}` | `dsum {d: {day: [count, xor]}}` | per-day digests of scope `b` for days ≥ `from` |
| `ids {q: [[scope, day, prefix]] ≤40}` | `ids {d: {"scope\|day\|prefix": [id...]}}` | ids of that day whose hex starts with `prefix` (0–2 hex chars). ≤ 5000 ids per reply; omitted keys = not answered |
| `get {ids[] ≤200}` | `evs {evs[]}` | reply SHOULD be ≤ 512 KiB; truncated replies are fine |
| `bget {h, o, l ≤131072}` | `bdat {h, o, s, d:b64}` or `bno {h}` | `s` = total blob size |
| `peers {}` | `peers {peers[]}` | |
| `ann {peers[], evs[]?}` | none | announcement, mainly for mailboxes (§10.3) |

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
   each differing day, `ids`. Days with more than 2000 ids are split by 1 or 2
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
  (recent peers + up to ~40 recent events ≤ 200 KiB) so the next visitor finds
  it. Mailbox contents are untrusted hints: peers are verified by `hello`,
  events by §3.1.

### 10.4 Other layers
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
