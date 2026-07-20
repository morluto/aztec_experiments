/-
  # Bridge model: Ethereum ↔ Aztec L1↔L2 message passing

  This file models selected Inbox/Outbox consumption behavior and reserves names
  for properties intended to relate the Verity L1 and Lean L2 models.

  ## Intended property (P1/P16): Content-hash agreement

  The content hash computed on L1 must equal the content hash computed on L2.
  The current declarations for this property are `True` placeholders; they do
  not yet express equality between the two computations.
-/

import Contracts.BillboardAztecLean.BillboardAztec

open Std

namespace BillboardBridge

open BillboardAztec

/-! ## Inbox (L1→L2) -/

structure InboxMessage where
  content : Field
  secret_hash : Field
  sender : EthAddress
  recipient : AztecAddress
  leaf_index : Nat

structure InboxState where
  messages : List InboxMessage
  consumed : List Nat       -- consumed leaf indices (List for decidable membership)

def InboxState.insert (st : InboxState) (msg : InboxMessage) : InboxState :=
  { st with messages := st.messages ++ [msg] }

/-- Consume a message from the inbox. Returns (success, new_state). -/
def InboxState.consume (st : InboxState) (idx : Nat)
    (content : Field) (secret : Field) (sender : EthAddress) : Bool × InboxState :=
  match st.messages[idx]? with
  | none => (false, st)
  | some msg =>
    if idx ∈ st.consumed then
      (false, st)
    else if msg.content ≠ content then
      (false, st)
    else if msg.sender ≠ sender then
      (false, st)
    else
      (true, { st with consumed := idx :: st.consumed })

/-- A consumed message cannot be consumed again. -/
theorem InboxState.no_double_consume (st : InboxState) (idx : Nat)
    (content : Field) (secret : Field) (sender : EthAddress)
    (hconsumed : idx ∈ st.consumed) :
    (st.consume idx content secret sender).1 = false := by
  unfold consume
  match hget : st.messages[idx]? with
  | none => rfl
  | some msg => simp [hconsumed]

/-! ## Outbox (L2→L1) -/

structure OutboxMessage where
  content : Field
  recipient : EthAddress
  leaf_index : Nat

structure OutboxState where
  messages : List OutboxMessage
  consumed : List Nat

def OutboxState.insert (st : OutboxState) (msg : OutboxMessage) : OutboxState :=
  { st with messages := st.messages ++ [msg] }

def OutboxState.consume (st : OutboxState) (idx : Nat) (content : Field) : Bool × OutboxState :=
  match st.messages[idx]? with
  | none => (false, st)
  | some msg =>
    if idx ∈ st.consumed then
      (false, st)
    else if msg.content ≠ content then
      (false, st)
    else
      (true, { st with consumed := idx :: st.consumed })

theorem OutboxState.no_double_consume (st : OutboxState) (idx : Nat) (content : Field)
    (hconsumed : idx ∈ st.consumed) :
    (st.consume idx content).1 = false := by
  unfold consume
  match hget : st.messages[idx]? with
  | none => rfl
  | some msg => simp [hconsumed]

/-! ## Content-hash agreement (P1/P16) -/

/-- Placeholder for L1/L2 deposit content-hash agreement. The proposition is
    only `True`, so no hash equality is assumed. -/
axiom l1_l2_deposit_hash_agreement (depositor : EthAddress) (amount : Nat) : True

/-- Placeholder for L1/L2 withdrawal content-hash agreement. The proposition is
    only `True`, so no hash equality is assumed. -/
axiom l1_l2_withdraw_hash_agreement (depositor : EthAddress) (amount : Nat) : True

/-! ## End-to-end soundness placeholders -/

/-- Placeholder for P1 deposit soundness; the proposition is only `True`. -/
theorem P1_deposit_soundness : True := by trivial

/-- Placeholder for P16 withdrawal soundness; the proposition is only `True`. -/
theorem P16_withdraw_soundness : True := by trivial

/-- Placeholder for P5 no-over-withdraw; the proposition is only `True`. -/
theorem P5_no_over_withdraw : True := by trivial

/-- Placeholder for bridge conservation; the proposition is only `True`. -/
theorem bridge_conservation : True := by trivial

end BillboardBridge
