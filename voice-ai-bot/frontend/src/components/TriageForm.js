// components/TriageForm.js
import React, { useState } from "react";
import axios from "axios";
import { API_BASE_URL } from "../config";

export default function TriageForm({ onClose }) {
  const [consent, setConsent] = useState(false);
  const [name, setName] = useState("");
  const [age, setAge] = useState("");
  const [symptoms, setSymptoms] = useState("");
  const [duration, setDuration] = useState("");
  const [severity, setSeverity] = useState(3);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (!consent) {
      alert("Please provide consent to proceed.");
      return;
    }
    setLoading(true);
    try {
      const fd = new FormData();
      fd.append("symptoms", symptoms);
      fd.append("duration_days", duration);
      fd.append("severity", severity);
      fd.append("consent", "true");
      const res = await axios.post(`${API_BASE_URL}/triage`, fd);
      setResult(res.data);
    } catch (err) {
      alert("Triage failed: " + (err?.response?.data?.detail || err.message));
    } finally { setLoading(false); }
  };

  const downloadSummary = async () => {
    try {
      const fd = new FormData();
      fd.append("patient_name", name);
      fd.append("age", age);
      fd.append("transcript", symptoms);
      fd.append("triage_json", JSON.stringify(result || {}));
      fd.append("drugs", "");
      fd.append("nearby_url", "");
      const res = await axios.post(`${API_BASE_URL}/generate-summary`, fd, { responseType: "blob" });
      const url = window.URL.createObjectURL(new Blob([res.data], { type: "application/pdf" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = "careconnect_summary.pdf";
      document.body.appendChild(a);
      a.click();
      a.remove();
    } catch (e) {
      alert("Failed to generate summary: " + e.message);
    }
  };

  return (
    <div className="modal">
      <div className="modal-content" style={{ width: 560 }}>
        <h2>Triage (Non-diagnostic)</h2>
        <p style={{ color: "#b45309", background: "#fff7ed", padding: 8, borderRadius: 6 }}>
          Disclaimer: This tool provides general guidance only and is not a substitute for professional medical advice.
        </p>
        <form onSubmit={submit}>
          <input placeholder="Full name (optional)" value={name} onChange={e=>setName(e.target.value)} />
          <input placeholder="Age (optional)" value={age} onChange={e=>setAge(e.target.value)} />
          <textarea placeholder="Describe your symptoms (e.g., fever, cough, chest pain...)" value={symptoms} onChange={e=>setSymptoms(e.target.value)} required />
          <input placeholder="Duration in days (e.g., 3)" value={duration} onChange={e=>setDuration(e.target.value)} />
          <label>Severity (1-10):</label>
          <input type="range" min="1" max="10" value={severity} onChange={e=>setSeverity(e.target.value)} />
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)} />
            <small>I consent to submit my symptoms for non-diagnostic triage. I understand this is not medical advice.</small>
          </div>
          <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
            <button className="btn" type="submit" disabled={loading}>{loading ? "Checking..." : "Run Triage"}</button>
            <button type="button" onClick={onClose}>Close</button>
          </div>
        </form>

        {result && (
          <div style={{ marginTop: 12 }}>
            <h3>Result: {result.triage_level}</h3>
            <p><strong>Advice:</strong> {result.advice}</p>
            {result.reasons && result.reasons.length > 0 && (
              <div>
                <strong>Reasons:</strong>
                <ul>{result.reasons.map((r,i)=> <li key={i}>{r}</li>)}</ul>
              </div>
            )}
            <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
              <button onClick={downloadSummary} className="btn">Download Summary (PDF)</button>
              <button onClick={() => { navigator.clipboard.writeText(JSON.stringify(result, null, 2)); alert("Copied triage JSON"); }} className="btn">Copy JSON</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
