# ChronicleVerify

AI-Powered Digital Fact & Evidence Verification Platform (TATVA 2026 · Track 03).

Flow: Claim → Search → Evidence → Comparison → Findings → Report

## Stack
HTML, CSS, JavaScript · Python FastAPI · Gemini API · Tavily API · httpx · python-dotenv

## Run locally
1. Install Python 3.9+
2. Copy `.env.example` to `.env` and add your `GEMINI_API_KEY` and `TAVILY_API_KEY`
3. Then:
```
cd backend
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```
4. Open http://localhost:8000

## Verdicts
- **Verified**: credible evidence supports the claim
- **False**: credible evidence contradicts the claim
- **Misleading**: information lacks proper context
- **Inconclusive**: not enough evidence

## Limitations
No reverse image search, pixel-level forensics, AI-image detection or video analysis. Image analysis is a Gemini visual description, not proof of authenticity.