// components/ShareSummary.js
import React, { useState } from "react";
import axios from "axios";
import { API_BASE_URL } from "../config";

export default function ShareSummary() {
  const [name, setName] = useState("");
  const [age, setAge] = useState("");
  const [transcript, setTranscript] = useState("");

  const download = async () => {
    try {
      const fd = new FormData();
      fd.append("patient_name", name);
      fd.append("age", age);
      fd.append("transcript", transcript);
      fd.append("triage_json", "{}");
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
      alert("Failed: " + e.message);
    }
  };

  return (
    <div className="card">
      <h3>Quick share summary</h3>
      <input placeholder="Name" value={name} onChange={e=>setName(e.target.value)} />
      <input placeholder="Age" value={age} onChange={e=>setAge(e.target.value)} />
      <textarea placeholder="Transcript / notes" value={transcript} onChange={e=>setTranscript(e.target.value)} />
      <button className="btn" onClick={download}>Generate PDF</button>
    </div>
  );
}
