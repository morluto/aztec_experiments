# Formal Verification Plan — Anonymous Billboard (Aztec v5)

Goal (from `~/Programming/aztec/SECURITY_PROPERTIES.md` and project instructions):

## Status

The repository records a prior successful build, but the `fv/verity` dependency
is not checked in. The compile claims below are therefore historical until the
expected toolchain is restored and the build is reproduced.

### Verity L1 Portal (PARTIAL)

- `BillboardPortal.lean` — `verity_contract` with storage (deposits, totalDeposited,
  config), linked_externals (sendL2Message, outboxConsume, sha256ToField, sendEth),
  constructor, payable deposit, reentrancy_trusted withdraw, view getDeposit.
  Recorded as compiling via `lake build Contracts.BillboardPortal.BillboardPortal`.
- `Spec.lean` — deposit_spec, withdraw_spec, guard predicates.
- `Invariants.lean` — WellFormedState, conservation invariant (stated).
- `Proofs/Basic.lean` — 9 non-`True` theorem declarations and 3 `True`
  placeholders; no `sorry` in the checked-in file:
  - ✅ getDeposit_meets_spec (returns stored value)
  - ✅ getDeposit_preserves_state (view doesn't modify state)
  - ✅ deposit_reverts_active (P2: reverts if existing deposit, given earlier guards pass)
  - ✅ deposit_reverts_u128_overflow (P14: reverts if msg.value > 2^128-1)
  - ✅ withdraw_reverts_no_deposit (P4: reverts if no active deposit)
  - ✅ withdraw_zeros_deposit (P3, conditional on Verity's imported external-call axiom)
  - ✅ deposit_conservation (successful deposit path)
  - ⏳ P5 amount binding — `withdraw_amount_is_storage_read` concludes `True`
  - ⏳ P10 interaction ordering — both declarations conclude `True`
- `Proofs/Correctness.lean`, `SpecProofs.lean` — stub imports.

### Lean Aztec L2 Model (PARTIAL — constant-cost screening version)

  - 46 theorem/lemma declarations: 29 non-`True` propositions and 17 `True`
    placeholders; no `sorry`
  - ✅ New model matches LATEST_CHANGE.md redesign: no `MAX_CHAIN_DEPTH`, child/grandchild screening
  - I1, I3, and the I5/I6 arithmetic are proved for model functions; I7 is
    proved for the `can_withdraw` predicate; I2, I8, I9, I11, and I12 are `True`
    placeholders
  - `post_unlinkability_master` is a constructive public-projection result over
    unconstrained model states, not a cryptographic or reachable-state theorem
  - `deposit_safety_master` proves only that a natural-number delay added to a
    timestamp cannot make it earlier; it does not mention a withdrawal transition
  - ✅ Save-up rule (I6) and flag penalty (I5) with `penalty_expand`/`cooldown_expand` lemmas
  - 5 local axioms; only `poseidon2_injective` has a non-`True` proposition, and
    it conflicts with the current constant-zero hash definition
### Bridge Model (PARTIAL)

  - ✅ 2 non-`True` theorems (no double consume for an already-consumed index)
  - ⏳ 4 end-to-end theorem placeholders and 2 hash-agreement axiom placeholders,
    all concluding `True`
### End-to-end Theorems (NOT YET MODELED)

  - The current bridge soundness, conservation, and hash-agreement declarations
    conclude `True`; they do not connect the L1 and L2 models.

---

## Original Plan

1. ~~Rewrite the L1 Solidity portal as a Verity `verity_contract` with proofs~~ ✅
2. ~~Write a Lean program with the same "shape" as the Noir billboard contract~~ ✅
   (`billboard/billboard_contract/src/main.nr` + `lib.nr`) — a standalone Lean
   model, not the Aztec compiler stack.
3. ~~Write a simple Lean model of the Ethereum↔Aztec interaction~~ ✅
   (Inbox L1→L2 and Outbox L2→L1 consumption, with placeholders for
   content-hash agreement).
4. Define the safety theorems from `SECURITY_PROPERTIES.md` (P1–P18) and
   prove them end to end. ⏳ Selected function-level properties are proved; the
   transition, bridge, authorization, liveness, and cryptographic models remain.

## Layout (all under `~/Programming/aztec/fv`)

```
fv/
  verity/                         # upstream Verity toolchain (Lean 4.22, Mathlib)
  billboard_portal_verity/        # our L1 portal ported to verity_contract + proofs
    BillboardPortal.lean          # verity_contract surface
    Spec.lean                     # logical specs (Prop)
    Invariants.lean               # state invariants
    Proofs/Basic.lean             # current portal theorems and placeholders
    Proofs/Correctness.lean       # stub import
  billboard_aztec_lean/           # standalone Lean model of selected L2 behavior
    BillboardAztec.lean           # model, theorems, and placeholders
  bridge_model/
    Bridge.lean                   # Inbox/Outbox model and soundness placeholders
  notes/
    SECURITY_PROPERTIES_FORMAL.md # mapping P1..P18 -> Lean theorem statements
  PLAN.md                         # this file
```

## Verity port — `BillboardPortal`

The Solidity portal does three externally-visible things:

- `deposit(bytes32 _secretHash) payable`: records `deposits[msg.sender] = msg.value`,
  bumps `totalDeposited`, sends an L1→L2 message via `INBOX.sendL2Message(actor,
  contentHash, _secretHash)`, emits `Deposited`.
- `withdraw(uint256,uint256,uint256,bytes32[])`: reads `amount = deposits[msg.sender]`,
  requires `> 0`, reconstructs the L2→L1 message content, calls
  `outbox.consume(...)`, zeros the deposit, decrements `totalDeposited`, sends
  ETH via `msg.sender.call{value: amount}("")`, emits `Withdrawn`.
- `getDeposit(address) view`.

Plus constructor setting immutables (`MIN_DEPOSIT`, `L2_CONTRACT`, `ROLLUP`,
`INBOX`, `VERSION`).

### Verity surface mapping

| Solidity | Verity |
|---|---|
| `uint256 public immutable MIN_DEPOSIT;` | `immutables` block: `minDeposit : Uint256 := _minDeposit` |
| `bytes32 public immutable L2_CONTRACT;` | `l2Contract : Bytes32 := _l2Contract` (or `Uint256`) |
| `address public immutable ROLLUP;` | `rollup : Address := _rollup` |
| `IInbox public immutable INBOX;` | `inbox : Address := _inbox` (from `IRollup(_rollup).getInbox()` — model as constructor arg or linked external) |
| `uint256 public immutable VERSION;` | `version : Uint256 := _version` |
| `mapping(address => uint256) deposits;` | `deposits : Address → Uint256 := slot 0` |
| `uint256 totalDeposited;` | `totalDeposited : Uint256 := slot 1` |
| `msg.value` | `msgValue` |
| `msg.sender` | `msgSender` |
| `require(cond, "msg")` | `require cond "msg"` |
| `INBOX.sendL2Message(...)` | `linked_externals` + `externalCall` (trust boundary) |
| `outbox.consume(...)` | `linked_externals` + `tryExternalCall` (trust boundary) |
| `msg.sender.call{value: amount}("")` | low-level `call` (trust boundary) or a `bubblingValueCall` ECM |
| `emit Deposited(...)` | `event_defs` + `emit "Deposited" [...]` |
| `bytes32(uint256(uint160(msg.sender)))` | `addressToWord sender` then treat as Bytes32 |

The Aztec message-bridge calls (`sendL2Message`, `consume`) are trust boundaries
in Verity (external calls / ECMs). The Verity model uses linked externals, but the
cross-model content-hash relation needed for P1/P16 is not encoded: the current
bridge agreement declarations conclude `True`.

### Current Verity propositions

- **P2**: `deposit` reverts if `deposits[msg.sender] != 0`.
- **P3 (partial)**: under the success-path hypotheses and imported external-call
  assumption, `withdraw` sets `deposits[msg.sender] = 0`. The theorem does not
  state the `totalDeposited` decrement.
- **P4**: `withdraw` reverts if `deposits[msg.sender] == 0` (no active deposit).
  The bridge model separately proves that an already-consumed index remains
  unconsumable; the two results are not composed.
- **P5**: not yet stated; `withdraw_amount_is_storage_read` concludes `True`.
- **P10**: not yet stated; both interaction-order declarations conclude `True`.
- **P14**: `deposit` reverts if `msg.value > type(uint128).max`.
- Conservation (deposit side only): `totalDeposited` increases to the modeled
  `safeAdd` result on a successful deposit.

The `keccak256`/`sha256ToField` content-hash computation is on an external trust
boundary in the Verity model. Agreement with the L2 computation remains
unmodeled.

## Lean Aztec model — `billboard_aztec_lean`

A standalone Lean model of selected data structures and pure calculations from
the constant-cost screening design in `LATEST_CHANGE.md`:

- `AztecState` carries: public storage (`post_count`, `post_data`, `censor`,
  `k_multiplier`, `post_flagged`, `post_flagged_time`, `policy_data`, etc.) and
  a private note set per owner (`DepositNote`, `PostNote`).
- **PostNote** has `is_dummy : Bool` field; linked by `prev_link`.
- **DepositNote** carries screening state: `last_screened_link`,
  `last_screened_index`, `last_real_post_index`, `next_allowed_time`.
- `AztecState` contains note collections and a nullifier set, but no claim,
  post, withdraw, flag, or governance transition is defined.
- **Screening calculation**: `screen_posts` considers supplied child/grandchild
  values via `screen_one`; the surrounding note-chain transition is not modeled.
  - `screen_one` checks `timestamp ≤ now - censor_window`, adds flag if flagged.
  - `screen_posts` calls `screen_one` on child, then grandchild (if child screened
    and not head).
- **Save-up rule**: `effective_old = max(old_next_allowed, now - cooldown * max_save_up)`.
- **Flag penalty**: `new_next_allowed = effective_old + cooldown * (1 + (k-1) * flag_count)`.
- **Withdrawal predicate**: `can_withdraw` checks modeled time/screening fields;
  there is no withdrawal transition.
- `compute_cooldown`, `compute_link`, `compute_effective_old`, `compute_new_next_allowed`
  as pure Lean functions.
- Cryptographic helpers are constant placeholders. `poseidon2_injective`
  conflicts with the constant-zero `poseidon2_hash_with_separator` definition
  for distinct two-element inputs.

### What the Aztec model currently proves

- **I1**: constant-cost screening — `screen_posts` screens at most 2 posts,
  flag_count ≤ 2 (no local project axiom is invoked directly).
- **I3**: censor window — a post is screened only if `timestamp ≤ screen_threshold`
  (no local project axiom is invoked directly).
- **I4 (partial)**: the result is unchanged, child, or grandchild; chain order is
  not represented by the proposition.
- **I5**: flag penalty — each flag adds exactly `cooldown * (k-1)` in the
  arithmetic model.
- **I6**: save-up rule — `effective_old ≥ now - cooldown * max_save_up` in the
  arithmetic model.
- **I7 (predicate only)**: `can_withdraw` implies its modeled screening/time
  conditions; no withdrawal transition is modeled.
- **I10 (not sound as modeled)**: the proof uses `poseidon2_injective`, which
  conflicts with the current constant-zero hash definition; forgery is also not
  modeled.
- **P8/P9 (structural only)**: same-owner and different-owner note assignments
  can have the same chosen observer projection; reachability and cryptographic
  indistinguishability are not modeled.
- **P15 (model arithmetic)**: `compute_cooldown` over `Nat` returns at least 1.

The following intended properties remain `True` placeholders: P7, P11–P13,
I2, I8, I9, I11, I12, five privacy/note-lifecycle statements, two privacy
corollaries, and four bridge soundness/conservation statements. The declarations
named `deposit_safety_master`, `no_permanent_lockout`, and
`bounded_withdrawal_delay` are non-`True` arithmetic results, but do not encode
execution traces or withdrawal success.

## Bridge model — `bridge_model`

- Inbox and Outbox messages are list entries with a list of consumed indices;
  Merkle membership and proofs are not modeled.
- `InboxState.consume` checks that the list entry exists, the index is not already
  consumed, and the supplied content and sender match. Its `secret` parameter is
  currently unused and `secret_hash` is not checked.
- `OutboxState.consume` checks that the list entry exists, the index is not
  already consumed, and the content matches.
- **Proved**: an Inbox or Outbox index already in the model's consumed list
  cannot be consumed again.
- **Not yet modeled**: L1/L2 content-hash agreement, deposit/withdraw composition,
  bridge conservation, and no-over-withdraw. Their current declarations conclude
  `True`.

## Status / order of work

- [x] Set up `fv/` layout, clone Verity into `fv/verity`, install Lean toolchain,
      start `lake build`.
- [x] Write `billboard_portal_verity/BillboardPortal.lean`, `Spec.lean`,
      `Invariants.lean`, and `Proofs/Basic.lean`.
- [x] Write the standalone L2 model in `billboard_aztec_lean/BillboardAztec.lean`.
- [x] Write the Inbox/Outbox model in `bridge_model/Bridge.lean`.
- [ ] Replace `True` placeholders with propositions over explicit models and prove them.
- [x] Map current declaration status in `notes/SECURITY_PROPERTIES_FORMAL.md`.
- [ ] End-to-end: prove the bridge soundness theorem combining L1 Verity + L2
      Lean + bridge model.

## Notes on trust boundaries

Per Verity's capabilities page, these portal features sit on trust boundaries and
will carry `--trust-report` assumptions rather than full Lean proofs:

- `keccak256` / `sha256ToField` dynamic-memory hashing (axiomatized primitive).
- External calls to `INBOX`/`Outbox`/ETH-send (low-level mechanics / ECMs).
- `block.chainid` runtime introspection.

The current source does not yet encode the content-hash agreement assumption or
an end-to-end soundness proposition: the corresponding axiom and theorem
declarations conclude `True`. These trust boundaries must be stated as actual
relations before proofs can compose across them.
