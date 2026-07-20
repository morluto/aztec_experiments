# Formal Verification Status — Security Properties Mapping

## How to read this status

Lean checks the proposition written after a declaration's final `:`. A declaration
whose conclusion is `True` proves only `True`; an implication such as
`sender ≠ censor → True` is true for every sender and does not encode access
control. Likewise, an `axiom ... : True` does not encode the trust assumption
described by its name or comment.

This document uses four status labels:

- **Proved in model** — the declaration states a non-`True` proposition about a
  modeled function or state and Lean checks its proof.
- **Model-only structural result** — the proposition is non-vacuous, but its scope
  is narrower than the named end-to-end security property.
- **Placeholder (`True`)** — the declaration compiles but does not state the
  described property.
- **Unmodeled** — no proposition currently connects the intended behavior to the
  model.

`Proved in model` is not a claim that the standalone Lean model is equivalent to
the Noir/Solidity implementation. No refinement or compiler-correctness proof
connects them.

## Declaration inventory

The checked-in Lean sources contain no `sorry`. Direct source counts are:

| Component | Non-`True` theorem/lemma declarations | `True` theorem placeholders | Local axioms |
|---|---:|---:|---:|
| L2 model (`BillboardAztec.lean`) | 29 | 17 | 5 (4 conclude `True`) |
| L1 model (`Proofs/Basic.lean`) | 9 | 3 | 0 locally declared |
| Bridge model (`Bridge.lean`) | 2 | 4 | 2 (both conclude `True`) |
| **Total** | **40** | **24** | **7 (6 conclude `True`)** |

The L1 proofs also use Verity's imported `externalCallStubBool_true` axiom for
external-call results. It is not declared in this repository.

These counts are declaration counts, not security-property coverage. The 40
non-`True` declarations include projection lemmas and arithmetic facts whose
names or comments may describe a broader intended result.

## Property status

| Property | Intended property | Current formal status | Evidence |
|---|---|---|---|
| P1 | L1 deposit and L2 claim agree on amount/content | **Placeholder (`True`)** | `P1_deposit_soundness`, `l1_l2_deposit_hash_agreement`, `deposit_hash_agreement` |
| P2 | A second active deposit reverts | **Proved in L1 model** | `deposit_reverts_active`, subject to its stated earlier-guard hypotheses |
| P3 | Withdrawal clears the stored deposit | **Proved in L1 model with imported external-call assumption** | `withdraw_zeros_deposit` |
| P4 | Withdrawal without an active deposit fails | **Proved in L1 model** | `withdraw_reverts_no_deposit`; bridge no-double-consume is separate, not an end-to-end composition |
| P5 | Payout cannot exceed the stored deposit | **Placeholder (`True`)** | `withdraw_amount_is_storage_read`, `P5_no_over_withdraw` |
| P6 | Deposit-backed rate limiting and bounded withdrawal | **Partial, model-only arithmetic** | cooldown/screening arithmetic is proved; `deposit_safety_master` does not mention execution or withdrawal |
| P7 | Posting is atomic | **Placeholder (`True`)** | `post_atomicity` |
| P8/P9 | Posts do not reveal or link their author | **Model-only structural result** | `post_unlinkability_master` constructs equal projections of unconstrained model states; cryptographic and reachable-state claims are unmodeled |
| P10 | External interactions cannot reenter before effects | **Placeholder (`True`)** | `deposit_effects_before_interactions`, `withdraw_effects_before_interactions` |
| P11–P13 | Only the censor can flag, transfer, or set policy | **Placeholder (`True`)** | each access-control conclusion is `sender ≠ censor → True`; transfer-rights also concludes `True` |
| P14 | Deposits above `u128` fail | **Proved in L1 model** | `deposit_reverts_u128_overflow`, subject to its stated min-deposit hypothesis |
| P15 | Cooldown arithmetic is safe | **Partial, model-only arithmetic** | `compute_cooldown_pos` proves a positive `Nat` result; implementation-width equivalence is unmodeled |
| P16 | L1 and L2 withdrawal content hashes agree | **Placeholder (`True`)** | `P16_withdraw_soundness`, `l1_l2_withdraw_hash_agreement`, `withdraw_hash_agreement` |
| P17 | Claim/withdrawal requires the intended secret | **Unmodeled end to end** | no theorem connects secret validation across the portal, bridge, and L2 model |

### Constant-cost screening invariants

| Invariant | Current formal status | Evidence |
|---|---|---|
| I1 | **Proved in model** | `screen_one_flag_count_bounded`, `screen_posts_flag_count_bounded`, `screening_is_constant_cost` |
| I2 | **Placeholder (`True`)** | `sequential_screening_enforced` |
| I3 | **Proved in model** | `screen_one_respects_censor_window` |
| I4 | **Partial structural result** | `screen_posts_advances_monotonically` proves that the result is old/child/grandchild; chain ordering itself is not modeled |
| I5 | **Proved arithmetic in model** | `flag_penalty_exact`, `marginal_censor_cost`, `censor_delay_hard_cap_per_call` |
| I6 | **Proved arithmetic in model** | `effective_old_lower_bound`, `effective_old_at_most_old` |
| I7 | **Proved for the `can_withdraw` predicate** | `can_withdraw_requires_full_screening`, `can_withdraw_no_real_posts`; no contract transition is modeled |
| I8 | **Placeholder (`True`)** | `dummy_posts_advance_screening` |
| I9 | **Placeholder (`True`)** | `poster_liveness` |
| I10 | **Not sound as modeled** | `link_injectivity_prevents_substitution` uses `poseidon2_injective`, but the modeled hash is constant `0`, so the axiom conflicts with the definition for distinct two-element inputs; secret knowledge and forgery are also unmodeled |
| I11 | **Placeholder (`True`)** | `post_notes_append_only` |
| I12 | **Placeholder (`True`)** | `flag_penalty_applies_to_next_post` |

## What the non-`True` declarations establish

### L1 portal model — 9 declarations

- `getDeposit_meets_spec`, `getDeposit_preserves_state`
- `deposit_reverts_active`, `deposit_reverts_u128_overflow`
- `withdraw_reverts_no_deposit`, `withdraw_zeros_deposit`
- `deposit_conservation`
- `outboxConsume_stub_true`, `sendEth_stub_true` (derived from Verity's imported
  external-call stub axiom)

The following three L1 declarations are placeholders:
`withdraw_amount_is_storage_read`, `deposit_effects_before_interactions`, and
`withdraw_effects_before_interactions`.

### L2 standalone model — 29 declarations

- 3 `ScreeningResult` projection lemmas and `compute_cooldown_pos`
- 5 screening propositions covering flag-count bounds, censor-window behavior,
  and result alternatives
- 10 arithmetic lemmas for save-up and flag-penalty calculations
- 2 propositions about the `can_withdraw` predicate
- `link_injectivity_prevents_substitution`, dependent on the inconsistent
  `poseidon2_injective`/constant-hash combination
- 4 arithmetic scaffolding results currently named as deposit-safety/liveness
  results; none mentions a withdrawal transition or execution trace
- `observer_view_independent_of_private_notes`
- `post_unlinkability_master` and `post_content_does_not_reveal_author`, which
  construct equal public projections from unconstrained states

The 17 L2 theorem placeholders are:

- `poster_liveness`, `sequential_screening_enforced`, `post_notes_append_only`,
  `dummy_posts_advance_screening`, `flag_penalty_applies_to_next_post`
- `observer_view_has_no_post_owner`, `links_not_in_observer_view`,
  `cooldown_not_observable`, `post_notes_no_nullifier`,
  `deposit_note_anti_forking`
- `link_not_computable`, `nullifiers_dont_reveal_owner`, `post_atomicity`
- `declare_immoral_access_control`, `transfer_censor_access_control`,
  `set_policy_access_control`, `transfer_censor_transfers_rights`

### Bridge model — 2 declarations

`InboxState.no_double_consume` and `OutboxState.no_double_consume` prove that a
leaf already present in the model's consumed list cannot be consumed again. The
four end-to-end declarations (`P1_deposit_soundness`, `P16_withdraw_soundness`,
`P5_no_over_withdraw`, and `bridge_conservation`) are `True` placeholders.

## Axioms and trust boundaries

Only one locally declared axiom states a non-`True` proposition:

- `poseidon2_injective` — assumes equality of two modeled hash outputs, for
  two-element inputs, implies equality of those inputs. The modeled hash is
  defined as the constant function `0`, so this axiom conflicts with the
  definition for distinct inputs. Any result depending on it lacks a consistent
  interpretation until the hash is modeled opaquely or the assumption changes.

Six local axiom declarations conclude `True` and therefore do not encode their
named trust assumptions:

- L2: `nhk_app_opacity`, `nullifier_unlinkability`,
  `deposit_hash_agreement`, `withdraw_hash_agreement`
- Bridge: `l1_l2_deposit_hash_agreement`,
  `l1_l2_withdraw_hash_agreement`

The L1 model additionally depends on the imported Verity axiom
`externalCallStubBool_true` when proving success paths through external calls.
Use Lean's `#print axioms <declaration>` in a configured checkout to audit a
specific theorem's transitive assumptions.

## Known proof gaps

The following require models and propositions before they can be described as
verified:

1. L1/L2 hash equality and deposit/withdraw composition (P1, P5, P16).
2. Censor authorization transitions (P11–P13).
3. Reachable post/deposit-note lifecycle, atomicity, and ordering (P7, I2, I8,
   I11, I12).
4. Trace-based liveness connecting screening calls to a successful withdrawal
   (P6/I9); the current arithmetic statements alone do not establish it.
5. A cryptographic observational model for opacity and unlinkability (P8/P9).
6. A consistent abstract model for cryptographic functions; the current
   constant-zero Poseidon placeholder conflicts with its injectivity axiom.
7. A refinement argument tying the standalone Lean model to the current Noir and
   Solidity implementations.

## Build instructions

The repository records a successful 2125-job build for the original proof tree.
To reproduce it, provide the Verity checkout/toolchain expected at `fv/verity`
and run:

```bash
cd fv/verity
lake build Contracts.BillboardPortal.BillboardPortal \
          Contracts.BillboardPortal.Spec \
          Contracts.BillboardPortal.Invariants \
          Contracts.BillboardPortal.Proofs.Basic \
          Contracts.BillboardPortal.Proofs.Correctness \
          Contracts.BillboardPortal.SpecProofs \
          Contracts.BillboardAztecLean.BillboardAztec \
          Contracts.BridgeModel.Bridge
```

The checked-in source tree does not include `fv/verity`; the build claim should
be treated as historical until reproduced with that dependency.
