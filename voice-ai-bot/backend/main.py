# backend/main.py
from fastapi import FastAPI, File, UploadFile, Form, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, StreamingResponse
from dotenv import load_dotenv
import openai
import os
import io
import tempfile
import requests
from typing import Optional
from cachetools import TTLCache, cached
from reportlab.lib.pagesizes import letter
from reportlab.pdfgen import canvas
import datetime
import json

load_dotenv()

OPENAI_API_KEY = os.getenv("OPENAI_API_KEY")
GOOGLE_MAPS_API_KEY = os.getenv("GOOGLE_MAPS_API_KEY")

if OPENAI_API_KEY:
    openai.api_key = OPENAI_API_KEY

app = FastAPI(title="Voice AI Hospital Backend (extended)")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # for dev; restrict in production
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Simple in-memory cache for drug lookups (10 min)
drug_cache = TTLCache(maxsize=200, ttl=600)

@app.get("/")
def root():
    return {"status": "ok", "message": "Voice AI Bot backend running"}


@app.get("/health")
def health():
    return {
        "status": "ok",
        "openai_configured": bool(OPENAI_API_KEY),
        "google_maps_configured": bool(GOOGLE_MAPS_API_KEY),
    }


@app.post("/process-audio")
async def process_audio(file: UploadFile = File(...)):
    """
    Accepts form-file 'file' (audio Blob).
    Returns: { text, reply } where reply is AI response.
    """
    try:
        content = await file.read()
        # save to temp file
        with tempfile.NamedTemporaryFile(delete=False, suffix=".webm") as tmp:
            tmp.write(content)
            tmp_path = tmp.name

        # If OpenAI key configured -> call transcription + chat
        if OPENAI_API_KEY:
            # Transcription (Whisper/OpenAI Audio API)
            try:
                with open(tmp_path, "rb") as audio_file:
                    transcript_resp = None
                    try:
                        # newer SDK style
                        transcript_resp = openai.Audio.transcriptions.create(
                            model="whisper-1", file=audio_file
                        )
                    except Exception:
                        audio_file.seek(0)
                        transcript_resp = openai.Transcription.create(model="whisper-1", file=audio_file)

                    text = transcript_resp.get("text") if isinstance(transcript_resp, dict) else getattr(transcript_resp, "text", None)
                    if not text:
                        text = transcript_resp.get("transcription") if isinstance(transcript_resp, dict) else ""
            except Exception as e:
                try: os.remove(tmp_path)
                except: pass
                return JSONResponse({"error": f"Transcription failed: {str(e)}"}, status_code=500)

            # Prepare prompt for health assistant (safe/simple)
            prompt = f"You are a cautious, helpful health assistant. The user said: \"{text}\". Provide general, non-diagnostic advice and tell them to consult a doctor for any serious concerns."

            try:
                chat_resp = openai.ChatCompletion.create(
                    model="gpt-3.5-turbo",
                    messages=[
                        {"role": "system", "content": "You are a cautious medical assistant. Don't provide diagnoses; suggest seeing professionals."},
                        {"role": "user", "content": prompt},
                    ],
                    max_tokens=300,
                )
                reply = chat_resp.choices[0].message["content"].strip()
            except Exception as e:
                reply = f"(OpenAI chat failed: {str(e)})"

            # cleanup
            try:
                os.remove(tmp_path)
            except Exception:
                pass

            return {"text": text, "reply": reply}

        # Fallback demo mode
        try:
            os.remove(tmp_path)
        except Exception:
            pass
        demo_text = "This is a demo transcript (OpenAI not configured)."
        demo_reply = f"(Demo) I received: \"{demo_text}\". For medical concerns, consult a physician."
        return {"text": demo_text, "reply": demo_reply}

    except Exception as e:
        return JSONResponse({"error": str(e)}, status_code=500)


@app.post("/chat")
async def chat_handler(text: str = Form(...)):
    # text-based chat endpoint
    if not OPENAI_API_KEY:
        return {"reply": "(Demo) OpenAI not configured. Please set OPENAI_API_KEY."}
    try:
        resp = openai.ChatCompletion.create(
            model="gpt-3.5-turbo",
            messages=[{"role": "user", "content": text}],
            max_tokens=300,
        )
        return {"reply": resp.choices[0].message["content"].strip()}
    except Exception as e:
        return {"reply": f"Error: {str(e)}"}


@app.post("/appointments")
async def create_appointment(
    name: str = Form(...),
    age: str = Form(""),
    address: str = Form(""),
    datetime: str = Form(""),
    doctor: str = Form(""),
    blood_group: str = Form(""),
    files: list[UploadFile] | None = None,
):
    """Accept appointment form and optional file uploads"""
    os.makedirs("uploads", exist_ok=True)
    saved_files = []
    if files:
        for f in files:
            try:
                path = os.path.join("uploads", f.filename)
                with open(path, "wb") as out:
                    out.write(await f.read())
                saved_files.append(path)
            except Exception:
                pass
    return {
        "status": "ok",
        "message": "Appointment recorded (demo).",
        "data": {"name": name, "age": age, "address": address, "datetime": datetime, "doctor": doctor, "blood_group": blood_group, "saved_files": saved_files},
    }


@app.get("/nearby")
def nearby(lat: float, lng: float, radius: int = 5000):
    """
    Returns a Google Maps search URL for hospitals near lat,lng.
    """
    query = f"https://www.google.com/maps/search/hospital/@{lat},{lng},13z"
    return {"maps_search_url": query, "google_key_present": bool(GOOGLE_MAPS_API_KEY)}


# -------------------
# New endpoints added
# -------------------

# Basic red-flag triage rules
RED_FLAGS = [
    "chest pain", "difficulty breathing", "shortness of breath", "severe bleeding", "loss of consciousness",
    "sudden severe headache", "sudden weakness", "slurred speech"
]

def assess_triage(symptoms_text: str, duration_days: Optional[int] = None, severity: Optional[int] = None):
    text = symptoms_text.lower()
    reasons = []
    for rf in RED_FLAGS:
        if rf in text:
            reasons.append(f"Red flag symptom detected: {rf}")
    if reasons:
        return {"triage_level": "emergency", "reasons": reasons, "advice": "This looks like a potentially serious condition. Seek emergency care immediately."}

    # severity-based
    if severity and severity >= 8:
        return {"triage_level": "see_gp", "reasons": ["High self-reported severity"], "advice": "Please consult a general practitioner as soon as possible."}

    # duration-based
    if duration_days and duration_days >= 7:
        return {"triage_level": "see_gp", "reasons": [f"Symptoms persisting for {duration_days} days"], "advice": "Consider seeing a doctor for evaluation."}

    return {"triage_level": "selfcare", "reasons": [], "advice": "Self-care at home is reasonable. If symptoms worsen, see a doctor."}


@app.post("/triage")
async def triage_endpoint(symptoms: str = Form(...), duration_days: Optional[int] = Form(None), severity: Optional[int] = Form(None), consent: Optional[bool] = Form(False)):
    """
    Basic triage endpoint.
    Requires 'consent' (boolean) to accept symptom submission.
    Returns triage_level in {selfcare, see_gp, emergency}
    """
    if not consent:
        raise HTTPException(status_code=400, detail="Consent required to perform triage.")
    try:
        result = assess_triage(symptoms, duration_days=int(duration_days) if duration_days else None, severity=int(severity) if severity else None)
        # Add references (static list) for selfcare or see_gp
        references = [
            {"title": "Self-care guidance (example)", "url": "https://www.nhs.uk/live-well/"},
            {"title": "When to get medical help", "url": "https://www.cdc.gov/"}
        ]
        result["references"] = references
        return result
    except Exception as e:
        return JSONResponse({"error": str(e)}, status_code=500)


# Drug info using RxNav + openFDA (best-effort)
RXNAV_BASE = "https://rxnav.nlm.nih.gov/REST"
OPENFDA_LABEL = "https://api.fda.gov/drug/label.json"

@cached(drug_cache)
def lookup_drug_rxnav(q: str):
    try:
        r = requests.get(f"{RXNAV_BASE}/rxcui.json", params={"name": q}, timeout=6)
        data = r.json()
        rxcui = data.get("idGroup", {}).get("rxnormId", [None])[0]
        return rxcui
    except Exception:
        return None

@cached(drug_cache)
def lookup_openfda(q: str):
    try:
        resp = requests.get(OPENFDA_LABEL, params={"search": f"openfda.substance_name:{q}", "limit": 1}, timeout=6)
        return resp.json().get("results", [None])[0]
    except Exception:
        return None

@app.get("/drug-info")
def drug_info(q: str):
    """
    Returns basic drug info summary.
    NOTE: This is informational only and not a prescription.
    """
    q = q.strip()
    if not q:
        raise HTTPException(status_code=400, detail="Query empty")
    rxcui = lookup_drug_rxnav(q)
    openfda = lookup_openfda(q)
    result = {"query": q, "rxcui": rxcui, "openfda_snippet": None, "notes": "Informational only. Not medical advice."}
    if openfda:
        snippet = {
            "indications_and_usage": openfda.get("indications_and_usage", "N/A") if isinstance(openfda, dict) else None,
            "warnings": openfda.get("warnings", "N/A") if isinstance(openfda, dict) else None,
            "openfda": openfda.get("openfda", {})
        }
        result["openfda_snippet"] = snippet
    return result


@app.get("/doctor-search")
def doctor_search(lat: float, lng: float, specialty: Optional[str] = None, radius: int = 5000):
    """
    Basic server endpoint to construct Google Maps Places search URL.
    If GOOGLE_MAPS_API_KEY present, could call Places API server-side (not implemented to avoid key exposure).
    """
    q = "hospital" if not specialty else specialty + " near me"
    maps_url = f"https://www.google.com/maps/search/{requests.utils.quote(specialty or 'hospital')}/@{lat},{lng},13z"
    return {"maps_search_url": maps_url, "note": "Use Google Maps or Places client-side for detailed listings."}


@app.post("/generate-summary")
async def generate_summary(patient_name: str = Form(""), age: str = Form(""), transcript: str = Form(""), triage_json: str = Form("{}"), drugs: str = Form(""), nearby_url: str = Form("")):
    """
    Generate a PDF summary (patient-friendly) with transcript, triage outcome, drug info snapshot, and nearby clinic link.
    Returns: application/pdf stream.
    """
    try:
        buffer = io.BytesIO()
        c = canvas.Canvas(buffer, pagesize=letter)
        width, height = letter
        x_margin = 40
        y = height - 40
        # Header
        c.setFont("Helvetica-Bold", 16)
        c.drawString(x_margin, y, "CareConnect - Patient Summary")
        c.setFont("Helvetica", 10)
        y -= 18
        c.drawString(x_margin, y, f"Generated: {datetime.datetime.utcnow().isoformat()} UTC")
        y -= 20
        # Patient info
        c.setFont("Helvetica-Bold", 12)
        c.drawString(x_margin, y, "Patient:")
        c.setFont("Helvetica", 10)
        c.drawString(x_margin+60, y, f"{patient_name or '—'}  |  Age: {age or '—'}")
        y -= 18
        # Triage
        try:
            tri = json.loads(triage_json) if triage_json else {}
        except Exception:
            tri = {}
        c.setFont("Helvetica-Bold", 12)
        c.drawString(x_margin, y, "Triage:")
        c.setFont("Helvetica", 10)
        y -= 14
        tri_text = f"Level: {tri.get('triage_level','—')}. Advice: {tri.get('advice','—')}"
        for line in tri_text.splitlines():
            c.drawString(x_margin, y, line)
            y -= 12
        y -= 4
        # Transcript
        c.setFont("Helvetica-Bold", 12)
        c.drawString(x_margin, y, "Transcript:")
        c.setFont("Helvetica", 10)
        y -= 14
        for line in transcript.splitlines():
            # wrap text
            while len(line) > 120:
                c.drawString(x_margin, y, line[:120])
                line = line[120:]
                y -= 12
            c.drawString(x_margin, y, line)
            y -= 12
            if y < 80:
                c.showPage()
                y = height - 40
        y -= 6
        # Drug snapshot
        c.setFont("Helvetica-Bold", 12)
        c.drawString(x_margin, y, "Drug snapshot:")
        c.setFont("Helvetica", 10)
        y -= 14
        for line in drugs.splitlines():
            if y < 80:
                c.showPage()
                y = height - 40
            c.drawString(x_margin, y, line)
            y -= 12
        y -= 6
        # Nearby link
        c.setFont("Helvetica-Bold", 12)
        c.drawString(x_margin, y, "Nearby clinic (open in browser):")
        y -= 12
        c.setFont("Helvetica", 10)
        c.drawString(x_margin, y, nearby_url or "—")
        y -= 20
        # Disclaimer
        c.setFont("Helvetica-Bold", 11)
        c.drawString(x_margin, y, "Disclaimer:")
        y -= 12
        c.setFont("Helvetica", 9)
        disc = "This summary is informational only and not a diagnosis. For medical advice, see a licensed healthcare professional."
        c.drawString(x_margin, y, disc)
        # finish
        c.showPage()
        c.save()
        buffer.seek(0)
        return StreamingResponse(buffer, media_type="application/pdf", headers={"Content-Disposition":"attachment; filename=careconnect_summary.pdf"})
    except Exception as e:
        return JSONResponse({"error": str(e)}, status_code=500)


@app.post("/escalate")
async def escalate(name: str = Form(...), contact: str = Form(...), message: str = Form(...)):
    """
    Demo escalate endpoint: log user request for clinician review.
    In production, this would integrate with a telemedicine provider or email/SMS system.
    """
    os.makedirs("escalations", exist_ok=True)
    stamp = datetime.datetime.utcnow().strftime("%Y%m%d%H%M%S")
    path = os.path.join("escalations", f"escalation_{stamp}.json")
    record = {"name": name, "contact": contact, "message": message, "ts": stamp}
    with open(path, "w", encoding="utf-8") as f:
        json.dump(record, f, ensure_ascii=False, indent=2)
    return {"status":"ok", "message":"Escalation recorded (demo).", "file": path}
