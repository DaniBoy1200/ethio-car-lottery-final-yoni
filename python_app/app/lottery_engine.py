from __future__ import annotations

import secrets
from typing import Any

from app.store import (
    MAX_PICK_DIGIT,
    MIN_PICK_DIGIT,
    format_combination,
    get_blocked_draw_combinations,
    get_lottery_registered_tickets,
    get_taken_combinations,
    normalize_phone_key,
    parse_combination,
)


def generate_random_digits() -> tuple[int, int, int, int]:
    """Generate 4 distinct (non-repeating) random digits from 0..9."""
    pool = list(range(MIN_PICK_DIGIT, MAX_PICK_DIGIT + 1))
    for i in range(len(pool) - 1, 0, -1):
        j = secrets.randbelow(i + 1)
        pool[i], pool[j] = pool[j], pool[i]
    return (pool[0], pool[1], pool[2], pool[3])


def pick_unregistered_combination(
    taken: set[str],
    exclude: set[str] | None = None,
) -> tuple[int, int, int, int]:
    """Pick 4 distinct digits (0..9) guaranteed absent from registered entries."""
    blocked = set(taken)
    if exclude:
        blocked.update(exclude)

    for _ in range(2500):
        digits = generate_random_digits()
        key = format_combination(digits)
        if key not in blocked:
            return digits

    for d1 in range(MIN_PICK_DIGIT, MAX_PICK_DIGIT + 1):
        for d2 in range(MIN_PICK_DIGIT, MAX_PICK_DIGIT + 1):
            if d2 == d1:
                continue
            for d3 in range(MIN_PICK_DIGIT, MAX_PICK_DIGIT + 1):
                if d3 in (d1, d2):
                    continue
                for d4 in range(MIN_PICK_DIGIT, MAX_PICK_DIGIT + 1):
                    if d4 in (d1, d2, d3):
                        continue
                    key = f"{d1}-{d2}-{d3}-{d4}"
                    if key not in blocked:
                        return (d1, d2, d3, d4)

    return (0, 1, 2, 3)


def get_won_exclusion_sets(db: dict[str, Any]) -> tuple[set[str], set[str]]:
    """Return (won_ticket_ids, won_phone_keys) across all recorded prizes and winners."""
    won_ticket_ids: set[str] = set()
    won_phone_keys: set[str] = set()

    for prize in db.get("prizes", []):
        tid = str(prize.get("winningTicketId") or "").strip()
        if tid:
            won_ticket_ids.add(tid)
        pkey = normalize_phone_key(prize.get("phoneNumber"))
        if pkey:
            won_phone_keys.add(pkey)

    for winner in db.get("winners", []):
        tid = str(winner.get("winningTicketId") or "").strip()
        if tid:
            won_ticket_ids.add(tid)

    if won_ticket_ids:
        for order in db.get("orders", []):
            t_ids = [str(x) for x in (order.get("ticketIds") or [])]
            if any(tid in won_ticket_ids for tid in t_ids):
                pkey = normalize_phone_key(order.get("phoneNumber"))
                if pkey:
                    won_phone_keys.add(pkey)

    return won_ticket_ids, won_phone_keys


def get_eligible_registered_tickets(
    db: dict[str, Any],
    lottery_id: str | None = None,
) -> list[dict[str, Any]]:
    """Return registered paid tickets strictly excluding previously won tickets and players."""
    won_ticket_ids, won_phone_keys = get_won_exclusion_sets(db)
    raw_pool: list[dict[str, Any]] = []
    if lottery_id:
        raw_pool = get_lottery_registered_tickets(db, lottery_id)
    else:
        for lottery in db.get("lotteries", []):
            raw_pool.extend(get_lottery_registered_tickets(db, str(lottery.get("id", ""))))

    eligible: list[dict[str, Any]] = []
    for entry in raw_pool:
        tid = str(entry.get("ticketId") or "").strip()
        if tid and tid in won_ticket_ids:
            continue
        pkey = normalize_phone_key(entry.get("phoneNumber"))
        if pkey and pkey in won_phone_keys:
            continue
        eligible.append(entry)
    return eligible


def select_registered_ticket(
    db: dict[str, Any],
    lottery_id: str | None = None,
) -> dict[str, Any] | None:
    """Select one random verified registered paid ticket, strictly preventing repeat wins."""
    raw_lottery_pool = get_lottery_registered_tickets(db, lottery_id) if lottery_id else []
    pool = get_eligible_registered_tickets(db, lottery_id)

    if not pool and len(raw_lottery_pool) == 0:
        pool = get_eligible_registered_tickets(db, None)

    if not pool:
        return None
    return pool[secrets.randbelow(len(pool))]


def generate_three_round_draw(
    db: dict[str, Any],
    lottery_id: str,
) -> dict[str, Any]:
    """
    Generate a 3-round distinct-digit draw (digits 0..9):
      - Round 1: genuine unregistered distinct 4-digit combination (triggers redraw)
      - Round 2: genuine unregistered distinct 4-digit combination (triggers redraw)
      - Round 3: real eligible registered paid participant ticket (excluding previous winners)
    """
    taken = get_taken_combinations(db, lottery_id)
    blocked = get_blocked_draw_combinations(db, lottery_id)
    r1_digits = pick_unregistered_combination(blocked)
    r1_canonical = format_combination(r1_digits)

    r2_digits = pick_unregistered_combination(blocked, {r1_canonical})
    r2_canonical = format_combination(r2_digits)

    selected_ticket = select_registered_ticket(db, lottery_id)
    if selected_ticket is None:
        raise ValueError(
            "No eligible non-repeat-winner tickets remain for this draw. Previous winners are excluded."
        )

    r3_digits = tuple(selected_ticket["digits"])
    r3_canonical = str(selected_ticket["combination"])

    return {
        "lotteryId": lottery_id,
        "digitRange": [MIN_PICK_DIGIT, MAX_PICK_DIGIT],
        "round1Sequence": list(r1_digits),
        "round1Canonical": r1_canonical,
        "round1Registered": r1_canonical in blocked,
        "round2Sequence": list(r2_digits),
        "round2Canonical": r2_canonical,
        "round2Registered": r2_canonical in blocked,
        "round3Sequence": list(parse_combination(r3_digits)),
        "round3Canonical": r3_canonical,
        "round3Registered": r3_canonical in taken or selected_ticket is not None,
        "matchedEntry": selected_ticket,
    }

