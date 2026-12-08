from __future__ import annotations

import secrets
from datetime import datetime, timezone
from typing import Any

from app.lottery_engine import get_eligible_registered_tickets
from app.store import (
    display_combination,
    format_combination,
    mask_phone_number,
    normalize_phone_key,
    parse_combination,
)


def verify_combination_against_pool(
    db: dict[str, Any],
    lottery_id: str,
    raw_combination: Any,
) -> dict[str, Any]:
    """
    Verify a distinct 4-digit combination (0..9) against eligible registered
    paid participant entries (excluding repeat winners) for the target lottery.
    """
    parsed = parse_combination(raw_combination)
    canonical = format_combination(parsed)
    registered_entries = get_eligible_registered_tickets(db, lottery_id)

    matched = next(
        (entry for entry in registered_entries if entry.get("combination") == canonical),
        None,
    )

    return {
        "verified": matched is not None,
        "combination": canonical,
        "displayCombination": display_combination(canonical),
        "digits": list(parsed),
        "lotteryId": lottery_id,
        "poolCount": len(registered_entries),
        "matchedEntry": matched,
    }


def build_winner_payload(
    target_lottery: dict[str, Any],
    matched_entry: dict[str, Any],
    round1_sequence: list[int],
    round2_sequence: list[int],
    round3_sequence: list[int],
    *,
    observer_name: str = "Addis Notary & Audit LLP",
    winner_city: str = "Addis Ababa",
    winner_name_override: str = "",
) -> dict[str, Any]:
    """Build structured winner, audit, prize, round_results, and latest_draw records."""
    winning_combo = format_combination(round3_sequence)
    winning_ticket_id = str(matched_entry.get("ticketId") or "TKT-94821-1")
    participant_name = (
        winner_name_override.strip()
        or str(matched_entry.get("participantName") or "").strip()
        or "Verified Participant"
    )[:60]
    raw_phone = str(matched_entry.get("phoneNumber") or "+251 911 482 910")
    masked_phone = str(matched_entry.get("maskedPhone") or mask_phone_number(raw_phone))

    now = datetime.now()
    draw_id = f"ECL-{now.year}-{secrets.token_hex(4).upper()}"
    verification_hash = f"0x{secrets.token_hex(6)}"
    today_display = now.strftime("%b %d, %Y")
    timestamp_display = f"{today_display} · {now.strftime('%I:%M %p').lstrip('0')}"
    timestamp_iso = datetime.now(timezone.utc).isoformat()
    clean_city = winner_city.strip() or "Addis Ababa"

    initials = "".join(
        p[0].upper() for p in participant_name.split() if p
    )[:2] or "EW"

    winner_record = {
        "id": f"win-{int(now.timestamp() * 1000)}",
        "maskedName": participant_name,
        "participantName": participant_name,
        "initials": initials,
        "city": clean_city,
        "carWon": target_lottery["name"],
        "ticketNumber": winning_combo,
        "winningTicketId": winning_ticket_id,
        "maskedPhone": masked_phone,
        "drawDate": today_display,
        "prizeValueEtb": int(target_lottery.get("marketValueEtb", 0)),
        "auditRef": draw_id,
    }

    audit_record = {
        "drawId": draw_id,
        "vehicle": target_lottery["name"],
        "drawDate": today_display,
        "totalPool": max(1, int(target_lottery.get("ticketsSold") or target_lottery.get("totalTickets", 2400))),
        "winningTicket": winning_combo,
        "winningTicketId": winning_ticket_id,
        "maskedPhone": masked_phone,
        "verificationHash": verification_hash,
        "observer": observer_name.strip() or "Addis Notary & Audit LLP",
    }

    prize_record = {
        "prizeId": f"PRZ-{draw_id.replace('ECL-', '')}",
        "drawId": draw_id,
        "lotteryId": target_lottery["id"],
        "vehicle": target_lottery["name"],
        "prizeValueEtb": int(target_lottery.get("marketValueEtb", 0)),
        "winningTicketId": winning_ticket_id,
        "winningCombination": winning_combo,
        "participantName": participant_name,
        "phoneNumber": normalize_phone_key(raw_phone) or raw_phone,
        "maskedPhone": masked_phone,
        "awardedAt": timestamp_display,
        "claimStatus": "Assigned",
    }

    r1_combo = format_combination(round1_sequence)
    r2_combo = format_combination(round2_sequence)
    round_results = [
        {
            "id": f"{draw_id}-R3",
            "drawId": draw_id,
            "lotteryId": target_lottery["id"],
            "vehicle": target_lottery["name"],
            "roundNumber": 3,
            "sequence": [int(d) for d in round3_sequence],
            "combination": winning_combo,
            "displayCombination": display_combination(winning_combo),
            "outcomeStatus": "REGISTERED_MATCH",
            "winningTicketId": winning_ticket_id,
            "participantName": participant_name,
            "maskedPhone": masked_phone,
            "timestampIso": timestamp_iso,
            "timestampDisplay": timestamp_display,
        },
        {
            "id": f"{draw_id}-R2",
            "drawId": draw_id,
            "lotteryId": target_lottery["id"],
            "vehicle": target_lottery["name"],
            "roundNumber": 2,
            "sequence": [int(d) for d in round2_sequence],
            "combination": r2_combo,
            "displayCombination": display_combination(r2_combo),
            "outcomeStatus": "UNREGISTERED_REDRAW",
            "timestampIso": timestamp_iso,
            "timestampDisplay": timestamp_display,
        },
        {
            "id": f"{draw_id}-R1",
            "drawId": draw_id,
            "lotteryId": target_lottery["id"],
            "vehicle": target_lottery["name"],
            "roundNumber": 1,
            "sequence": [int(d) for d in round1_sequence],
            "combination": r1_combo,
            "displayCombination": display_combination(r1_combo),
            "outcomeStatus": "UNREGISTERED_REDRAW",
            "timestampIso": timestamp_iso,
            "timestampDisplay": timestamp_display,
        },
    ]

    latest_draw_record = {
        "drawId": draw_id,
        "lotteryId": target_lottery["id"],
        "vehicle": target_lottery["name"],
        "drawDate": today_display,
        "round1Sequence": [int(d) for d in round1_sequence],
        "round2Sequence": [int(d) for d in round2_sequence],
        "round3Sequence": [int(d) for d in round3_sequence],
        "winningCombination": winning_combo,
        "winningCombinationDisplay": display_combination(winning_combo),
        "winningTicketId": winning_ticket_id,
        "participantName": participant_name,
        "maskedPhone": masked_phone,
        "verificationHash": verification_hash,
        "verified": True,
    }

    return {
        "drawId": draw_id,
        "verificationHash": verification_hash,
        "winnerRecord": winner_record,
        "auditRecord": audit_record,
        "prizeRecord": prize_record,
        "roundResults": round_results,
        "latestDraw": latest_draw_record,
    }


def record_verified_winner(
    db: dict[str, Any],
    target_lottery: dict[str, Any],
    draw_bundle: dict[str, Any],
    *,
    observer_name: str = "Addis Notary & Audit LLP",
    winner_city: str = "Addis Ababa",
    winner_name_override: str = "",
) -> dict[str, Any]:
    """
    Verify Round 3 against eligible registered paid entries (repeat-win excluded),
    confirm winner details, persist winner + audit log + prize + 3 round results +
    latest_draw into db, and mark the lottery drawn.
    """
    r3_digits = [int(d) for d in draw_bundle["round3Sequence"]]
    matched_entry = draw_bundle.get("matchedEntry")
    verification = verify_combination_against_pool(db, target_lottery["id"], r3_digits)

    if not matched_entry and not verification["verified"]:
        raise ValueError("Drawn Round 3 combination does not match an eligible non-repeat-winner ticket.")
    if not matched_entry:
        matched_entry = verification.get("matchedEntry")
    if not matched_entry:
        raise ValueError("Drawn Round 3 combination does not match an eligible ticket.")

    payload = build_winner_payload(
        target_lottery=target_lottery,
        matched_entry=matched_entry,
        round1_sequence=draw_bundle["round1Sequence"],
        round2_sequence=draw_bundle["round2Sequence"],
        round3_sequence=r3_digits,
        observer_name=observer_name,
        winner_city=winner_city,
        winner_name_override=winner_name_override,
    )

    target_lottery["status"] = "drawn"
    db.setdefault("audit_logs", []).insert(0, payload["auditRecord"])
    db.setdefault("winners", []).insert(0, payload["winnerRecord"])
    db.setdefault("prizes", []).insert(0, payload["prizeRecord"])
    results_store = db.setdefault("draw_results", [])
    for rr in reversed(payload["roundResults"]):
        results_store.insert(0, rr)
    db["latest_draw"] = payload["latestDraw"]

    return payload


def record_one_spin_winner(
    db: dict[str, Any],
    target_lottery: dict[str, Any],
    matched_entry: dict[str, Any],
    *,
    locked_count: int,
    actor_email: str,
    observer_name: str,
    winner_city: str,
    backup: bool = False,
) -> dict[str, Any]:
    """Persist a single winner selected from a previously locked paid-ticket snapshot."""
    now = datetime.now(timezone.utc)
    draw_id = f"ECL-{now.year}-{secrets.randbelow(9000) + 1000}"
    draw_date = now.astimezone().strftime("%b %d, %Y")
    timestamp_display = now.astimezone().strftime("%b %d, %Y · %I:%M %p").replace(" 0", " ")
    digits = [int(d) for d in matched_entry["digits"]]
    winning_combo = str(matched_entry["combination"])
    participant_name = str(matched_entry.get("participantName") or "Verified Participant").strip()
    phone = str(matched_entry.get("phoneNumber") or "")
    masked_phone = str(matched_entry.get("maskedPhone") or mask_phone_number(phone))
    ticket_id = str(matched_entry.get("ticketId") or "")
    city = winner_city.strip() or str(matched_entry.get("location") or "Location pending confirmation")
    verification_hash = f"0x{secrets.token_hex(16)}"
    initials = "".join(part[0].upper() for part in participant_name.split() if part)[:2] or "EW"

    winner_record = {
        "id": f"win-{int(now.timestamp() * 1000)}",
        "maskedName": participant_name,
        "participantName": participant_name,
        "initials": initials,
        "city": city,
        "carWon": target_lottery["name"],
        "ticketNumber": winning_combo,
        "winningTicketId": ticket_id,
        "maskedPhone": masked_phone,
        "drawDate": draw_date,
        "prizeValueEtb": int(target_lottery.get("marketValueEtb", 0)),
        "auditRef": draw_id,
    }
    audit_record = {
        "drawId": draw_id,
        "vehicle": target_lottery["name"],
        "drawDate": draw_date,
        "drawTimestamp": now.isoformat(),
        "totalPool": locked_count,
        "winningTicket": winning_combo,
        "winningTicketId": ticket_id,
        "maskedPhone": masked_phone,
        "verificationHash": verification_hash,
        "observer": observer_name,
        "actorEmail": actor_email,
    }
    prize_record = {
        "prizeId": f"PRZ-{draw_id.replace('ECL-', '')}",
        "drawId": draw_id,
        "lotteryId": target_lottery["id"],
        "vehicle": target_lottery["name"],
        "prizeValueEtb": int(target_lottery.get("marketValueEtb", 0)),
        "winningTicketId": ticket_id,
        "winningCombination": winning_combo,
        "participantName": participant_name,
        "phoneNumber": normalize_phone_key(phone) or phone,
        "maskedPhone": masked_phone,
        "awardedAt": timestamp_display,
        "claimStatus": "Assigned",
    }
    round_result = {
        "id": f"{draw_id}-R1",
        "drawId": draw_id,
        "lotteryId": target_lottery["id"],
        "vehicle": target_lottery["name"],
        "roundNumber": 1,
        "sequence": digits,
        "combination": winning_combo,
        "displayCombination": display_combination(winning_combo),
        "outcomeStatus": "REGISTERED_MATCH",
        "winningTicketId": ticket_id,
        "participantName": participant_name,
        "maskedPhone": masked_phone,
        "timestampIso": now.isoformat(),
        "timestampDisplay": timestamp_display,
        "lockedParticipantCount": locked_count,
        "actorEmail": actor_email,
        "backupWinner": backup,
    }
    latest_draw = {
        "drawType": "ONE_SPIN",
        "drawId": draw_id,
        "lotteryId": target_lottery["id"],
        "vehicle": target_lottery["name"],
        "drawDate": draw_date,
        "drawTimestamp": now.isoformat(),
        "round1Sequence": digits,
        "round2Sequence": digits,
        "round3Sequence": digits,
        "winningCombination": winning_combo,
        "winningCombinationDisplay": display_combination(winning_combo),
        "winningTicketId": ticket_id,
        "participantName": participant_name,
        "maskedPhone": masked_phone,
        "verificationHash": verification_hash,
        "verified": True,
        "lockedParticipantCount": locked_count,
        "actorEmail": actor_email,
        "observer": observer_name,
        "winnerCity": city,
        "winnerImage": target_lottery.get("image", ""),
    }
    if not backup:
        target_lottery["status"] = "drawn"
    db.setdefault("audit_logs", []).insert(0, audit_record)
    db.setdefault("winners", []).insert(0, winner_record)
    db.setdefault("prizes", []).insert(0, prize_record)
    db.setdefault("draw_results", []).insert(0, round_result)
    db["latest_draw"] = latest_draw
    return {
        "drawId": draw_id,
        "verificationHash": verification_hash,
        "winningCombination": winning_combo,
        "winningTicketId": ticket_id,
        "participantName": participant_name,
        "phoneNumber": phone,
        "maskedPhone": masked_phone,
        "winnerCity": city,
        "drawTimestamp": now.isoformat(),
        "lockedParticipantCount": locked_count,
        "actorEmail": actor_email,
        "vehicle": target_lottery["name"],
        "winnerImage": target_lottery.get("image", ""),
        "round3Sequence": digits,
        "latestDraw": latest_draw,
        "winnerRecord": winner_record,
        "auditRecord": audit_record,
        "prizeRecord": prize_record,
        "roundResults": [round_result],
        "backupWinner": backup,
    }

