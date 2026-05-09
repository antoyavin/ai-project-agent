"""
Deterministic EVM calculations — no LLM involved.
All formulas follow PMI PMBOK 7th edition.
"""
from dataclasses import dataclass
from typing import Optional


@dataclass
class EVMResult:
    bac: float
    pv: float
    ev: float
    ac: float
    # Variances
    cv: Optional[float]    # Cost Variance = EV - AC
    sv: Optional[float]    # Schedule Variance = EV - PV
    # Indices
    cpi: Optional[float]   # Cost Performance Index = EV / AC
    spi: Optional[float]   # Schedule Performance Index = EV / PV
    # Forecast
    eac: Optional[float]   # Estimate at Completion
    etc: Optional[float]   # Estimate to Complete = EAC - AC
    vac: Optional[float]   # Variance at Completion = BAC - EAC
    tcpi: Optional[float]  # To-Complete Performance Index = (BAC - EV) / (BAC - AC)
    eac_method: str
    # Status flags
    warnings: list[str]


def compute_evm(
    bac: float,
    pv: float,
    ev: float,
    ac: float,
    eac_method: str = "cpi",
) -> EVMResult:
    """
    Compute full EVM metrics.

    eac_method options:
      - "cpi"       : EAC = BAC / CPI  (assumes future work at same efficiency)
      - "remaining" : EAC = AC + (BAC - EV)  (remaining at planned rate)
      - "tcpi"      : EAC = AC + (BAC - EV) / TCPI_target=1  (composite)
    """
    warnings: list[str] = []

    # Guard basic inputs
    if bac <= 0:
        warnings.append("BAC must be > 0")
    if pv < 0:
        warnings.append("PV cannot be negative")
    if ev < 0:
        warnings.append("EV cannot be negative")
    if ac < 0:
        warnings.append("AC cannot be negative")
    if ev > bac:
        warnings.append("EV exceeds BAC — check % complete input")

    # Core variances
    cv = ev - ac
    sv = ev - pv

    # Performance indices
    cpi = (ev / ac) if ac != 0 else None
    spi = (ev / pv) if pv != 0 else None

    if cpi is None:
        warnings.append("AC is 0 — CPI undefined")
    if spi is None:
        warnings.append("PV is 0 — SPI undefined")

    # EAC
    eac: Optional[float] = None
    if eac_method == "cpi":
        if cpi and cpi != 0:
            eac = bac / cpi
        else:
            warnings.append("CPI is 0 or undefined — EAC(CPI) cannot be computed")
    elif eac_method == "remaining":
        eac = ac + (bac - ev)
    elif eac_method == "tcpi":
        # EAC = AC + (BAC - EV) / 1.0  (targeting CPI=1 for remainder)
        eac = ac + (bac - ev)
    else:
        warnings.append(f"Unknown EAC method: {eac_method}. Using 'remaining'.")
        eac = ac + (bac - ev)

    etc = (eac - ac) if eac is not None else None
    vac = (bac - eac) if eac is not None else None

    # TCPI (targeting BAC)
    denom = bac - ac
    tcpi = ((bac - ev) / denom) if denom != 0 else None
    if tcpi is None:
        warnings.append("BAC - AC is 0 — TCPI undefined (budget fully spent)")

    return EVMResult(
        bac=bac, pv=pv, ev=ev, ac=ac,
        cv=cv, sv=sv,
        cpi=cpi, spi=spi,
        eac=eac, etc=etc, vac=vac, tcpi=tcpi,
        eac_method=eac_method,
        warnings=warnings,
    )


def evm_narrative(result: EVMResult) -> str:
    """Generate plain-English diagnosis from EVM metrics."""
    lines = []

    if result.cpi is not None:
        if result.cpi >= 1.0:
            lines.append(f"Cost performance is **on or under budget** (CPI={result.cpi:.2f}).")
        elif result.cpi >= 0.9:
            lines.append(
                f"Cost performance is **slightly over budget** (CPI={result.cpi:.2f}). "
                "Monitor closely and apply corrective action if trend continues."
            )
        else:
            lines.append(
                f"Cost performance is **significantly over budget** (CPI={result.cpi:.2f}). "
                "Immediate corrective action required — review scope, resources, and estimates."
            )

    if result.spi is not None:
        if result.spi >= 1.0:
            lines.append(f"Schedule performance is **on or ahead of schedule** (SPI={result.spi:.2f}).")
        elif result.spi >= 0.9:
            lines.append(
                f"Schedule performance is **slightly behind** (SPI={result.spi:.2f}). "
                "Consider fast-tracking or crashing critical activities."
            )
        else:
            lines.append(
                f"Schedule performance is **significantly behind** (SPI={result.spi:.2f}). "
                "Escalate to sponsor; re-baseline may be needed."
            )

    if result.vac is not None:
        if result.vac >= 0:
            lines.append(
                f"Forecast: project will finish **under/at budget** by ${abs(result.vac):,.2f} (VAC={result.vac:,.2f})."
            )
        else:
            lines.append(
                f"Forecast: project will finish **over budget** by ${abs(result.vac):,.2f} (VAC={result.vac:,.2f}). "
                "EAC of ${result.eac:,.2f} exceeds BAC of ${result.bac:,.2f}."
            )

    if result.tcpi is not None:
        if result.tcpi > 1.1:
            lines.append(
                f"TCPI={result.tcpi:.2f} — remaining work must be done at significantly higher efficiency than current CPI. "
                "Re-baselining is recommended."
            )
        elif result.tcpi <= 1.0:
            lines.append(f"TCPI={result.tcpi:.2f} — remaining work is achievable at current or lower efficiency.")

    if result.warnings:
        lines.append("**Warnings:** " + "; ".join(result.warnings))

    return "\n\n".join(lines)
