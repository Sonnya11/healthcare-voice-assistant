// src/App.js
import React, { useState } from "react";
import Recorder from "./components/Recorder";
import ChatPane from "./components/ChatPane";
import Avatar from "./components/Avatar";
import AppointmentForm from "./components/AppointmentForm";
import FindClinic from "./components/FindClinic";
import TriageForm from "./components/TriageForm";
import DrugLookup from "./components/DrugLookup";
import ShareSummary from "./components/ShareSummary";
import axios from "axios";
import { API_BASE_URL } from "./config";

export default function App() {
  const [messages, setMessages] = useState([]);
  const [speaking, setSpeaking] = useState(false);
  const [showAppointment, setShowAppointment] = useState(false);
  const [showMap, setShowMap] = useState(false);
  const [showTriage, setShowTriage] = useState(false);
  const [showDrug, setShowDrug] = useState(false);

  const onAudioRecorded = async (blob) => {
    setMessages(prev => [...prev, { role: "user", text: "(processing...)" }]);
    try {
      const fd = new FormData();
      fd.append("file", blob, "recording.webm");

      const res = await axios.post(`${API_BASE_URL}/process-audio`, fd, { headers: { "Content-Type": "multipart/form-data" }});
      const text = res.data.text || res.data.user_text || "";
      const reply = res.data.reply || res.data.reply_text || "";

      setMessages(prev => {
        const copy = [...prev];
        const idx = copy.map(m=>m.text).lastIndexOf("(processing...)");
        if (idx >= 0) copy[idx] = { role: "user", text };
        else copy.push({ role: "user", text });
        copy.push({ role: "bot", text: reply });
        return copy;
      });

      speakReply(reply);

    } catch (e) {
      setMessages(prev => [...prev, { role: "bot", text: "Server error: " + (e?.response?.data?.error || e.message) }]);
    }
  };

  const speakReply = (text) => {
    if (!text) return;
    const ut = new SpeechSynthesisUtterance(text);
    ut.lang = "en-US";
    ut.onstart = () => setSpeaking(true);
    ut.onend = () => setSpeaking(false);
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(ut);
  };

  return (
    <div className="page">
      <header className="header">
        <div className="brand">
          <div className="logo">🏥</div>
          <div>
            <h1>CareConnect</h1>
            <div className="sub">Talk to a health assistant</div>
          </div>
        </div>

        <div style={{display:"flex", gap:8}}>
          <button onClick={()=>setShowAppointment(true)} className="btn small">Book Appointment</button>
          <button onClick={()=>setShowMap(true)} className="btn small">Find Clinic</button>
          <button onClick={()=>setShowTriage(true)} className="btn small">Triage</button>
          <button onClick={()=>setShowDrug(true)} className="btn small">Drug Lookup</button>
        </div>
      </header>

      <main className="main-grid">
        <aside className="left">
          <div className="card">
            <Avatar speaking={speaking} />
            <Recorder onAudioRecorded={onAudioRecorded} />
            <div style={{marginTop:12}}>
              <small>Tip: Allow mic, press Start Recording, describe symptoms, Stop.</small>
            </div>
            <div style={{ marginTop: 12 }}>
              <ShareSummary />
            </div>
          </div>
        </aside>

        <section className="center">
          <div className="panel">
            <h2>Talk to CareConnect</h2>
            <ChatPane messages={messages} />
          </div>
        </section>

        <aside className="right">
          <div className="card">
            <h3>Quick Health Tips</h3>
            <ul>
              <li>Drink water</li>
              <li>Seek emergency care for chest pain</li>
              <li>Consult doctor for prolonged symptoms</li>
            </ul>
          </div>
        </aside>
      </main>

      {showAppointment && <AppointmentForm onClose={()=>setShowAppointment(false)} />}
      {showMap && <FindClinic onClose={()=>setShowMap(false)} />}
      {showTriage && <TriageForm onClose={()=>setShowTriage(false)} />}
      {showDrug && <DrugLookup onClose={()=>setShowDrug(false)} />}
    </div>
  );
}
