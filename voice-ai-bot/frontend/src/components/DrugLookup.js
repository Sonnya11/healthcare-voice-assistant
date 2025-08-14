import React, { useState } from "react";
import axios from "axios";
import { API_BASE_URL } from "../config";

export default function DrugLookup({ onClose }) {
  const [q, setQ] = useState("");
  const [info, setInfo] = useState(null);
  const [loading, setLoading] = useState(false);

  const search = async () => {
    if (!q.trim()) return;
    setLoading(true);
    try {
      const res = await axios.get(`${API_BASE_URL}/drug-info`, { params: { q } });
      setInfo(res.data);
    } catch (e) {
      alert("Drug lookup failed: " + (e?.response?.data?.detail || e.message));
    } finally { setLoading(false); }
  };

  const Section = ({ title, text }) => (
    <div style={{marginTop:8}}>
      <strong>{title}:</strong>
      <div style={{whiteSpace:"pre-wrap"}}>{text || "—"}</div>
    </div>
  );

  return (
    <div className="modal">
      <div className="modal-content" style={{ width: 720 }}>
        <h2>Drug Lookup (Informational)</h2>
        <p style={{ color: "#854d0e", background: "#fff7ed", padding: 8, borderRadius: 6 }}>
          Not a prescription. For suitability/dosage, consult a clinician or pharmacist.
        </p>
        <div style={{ display: "flex", gap: 8 }}>
          <input value={q} onChange={e=>setQ(e.target.value)} placeholder="e.g., paracetamol" />
          <button className="btn" onClick={search} disabled={loading}>{loading ? "Searching..." : "Search"}</button>
          <button onClick={onClose}>Close</button>
        </div>

        {info && (
          <div style={{ marginTop: 12 }}>
            <div><strong>Query:</strong> {info.query} &nbsp; <strong>RxCUI:</strong> {info.rxcui || "N/A"}</div>
            <Section title="Indications / Uses" text={info.indications} />
            <Section title="Common Side Effects" text={info.common_side_effects} />
            <Section title="Warnings" text={info.warnings} />
            {info.boxed_warning && <Section title="Boxed Warning" text={info.boxed_warning} />}
            <div style={{ marginTop: 8 }}>
              <a href={`https://dailymed.nlm.nih.gov/dailymed/search.cfm?searchterm=${encodeURIComponent(info.query)}`} target="_blank" rel="noreferrer">
                See official labeling (DailyMed)
              </a>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
