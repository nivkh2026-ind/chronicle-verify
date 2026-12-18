import base64
import os
from pathlib import Path
from typing import Optional

from dotenv import load_dotenv

ROOT = Path(__file__).resolve().parent.parent
load_dotenv(ROOT / ".env")

from fastapi import FastAPI, File, Form, UploadFile  # noqa: E402
from fastapi.responses import JSONResponse  # noqa: E402
from fastapi.staticfiles import StaticFiles  # noqa: E402

from ai import analyze_evidence, generate_queries  # noqa: E402
from search import search_web  # noqa: E402

app = FastAPI(title="ChronicleVerify")

VERDICTS = ["Verified", "False", "Misleading", "Inconclusive"]
ALLOWED = {"image/png", "image/jpeg", "image/jpg", "image/webp", "image/gif"}
MAX_BYTES = 5 * 1024 * 1024


def err(msg: str, code: int = 400):
    return JSONResponse({"error": msg}, status_code=code)


@app.post("/api/verify")
async def verify(claim: str = Form(""), image: Optional[UploadFile] = File(None)):
    try:
        claim = claim.strip()
        if len(claim) < 10:
            return err("Please enter a claim (at least 10 characters).")
        if len(claim) > 1500:
            return err("Claim is too long (max 1500 characters).")
        if not os.getenv("GEMINI_API_KEY") or not os.getenv("TAVILY_API_KEY"):
            return err("Server is missing GEMINI_API_KEY or TAVILY_API_KEY in .env", 500)

        img = None
        if image is not None and image.filename:
            if image.content_type not in ALLOWED:
                return err("Only PNG, JPG, WEBP or GIF images are allowed.")
            data = await image.read()
            if len(data) > MAX_BYTES:
                return err("Image is larger than 5 MB.")
            img = {"mime": image.content_type, "b64": base64.b64encode(data).decode()}

        # Step 2: AI analyses the claim
        plan = await generate_queries(claim, img)
        # Step 3: live web search
        sources = await search_web(plan["queries"])
        # Step 4 + 5: compare evidence + generate report
        report = await analyze_evidence(claim, plan["context"], sources, img)

        verdict = next(
            (v for v in VERDICTS if v.lower() == str(report.get("verdict", "")).strip().lower()),
            "Inconclusive",
        )
        try:
            confidence = max(0, min(100, int(float(report.get("confidence", 0)))))
        except (TypeError, ValueError):
            confidence = 0

        findings = report.get("findings")
        return {
            "verdict": verdict,
            "confidence": confidence,
            "summary": report.get("summary", ""),
            "findings": findings if isinstance(findings, list) else [],
            "image_analysis": report.get("image_analysis", ""),
            "explanation": report.get("explanation", ""),
            "keywords": plan["keywords"],
            "context": plan["context"],
            "queries": plan["queries"],
            "sources": sources,
        }
    except Exception as e:  # noqa: BLE001
        print("ERROR:", repr(e))
        return err(str(e) or "Investigation failed.", 500)


# Serve the frontend (must be mounted last)
app.mount("/", StaticFiles(directory=ROOT / "frontend", html=True), name="frontend")