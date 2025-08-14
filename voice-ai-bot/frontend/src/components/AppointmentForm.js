// components/AppointmentForm.js
import React, { useState } from "react";
import axios from "axios";
import { API_BASE_URL } from "../config";

export default function AppointmentForm({ onClose }) {
  const [form, setForm] = useState({ name: "", age: "", address: "", datetime: "", doctor: "", blood_group: "" });
  const [files, setFiles] = useState([]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const fd = new FormData();
    fd.append("name", form.name);
    fd.append("age", form.age);
    fd.append("address", form.address);
    fd.append("datetime", form.datetime);
    fd.append("doctor", form.doctor);
    fd.append("blood_group", form.blood_group);
    for (let f of files) fd.append("files", f);

    try {
      const res = await axios.post(`${API_BASE_URL}/appointments`, fd);
      alert("Appointment recorded (demo).");
      onClose();
    } catch (err) {
      alert("Failed to create appointment: " + err.message);
    }
  };

  return (
    <div className="modal">
      <div className="modal-content">
        <h2>Book Appointment</h2>
        <form onSubmit={handleSubmit}>
          <input placeholder="Full name" value={form.name} onChange={e=>setForm({...form, name: e.target.value})} required/>
          <input placeholder="Age" value={form.age} onChange={e=>setForm({...form, age: e.target.value})} required/>
          <input placeholder="Address" value={form.address} onChange={e=>setForm({...form, address: e.target.value})} />
          <input type="datetime-local" value={form.datetime} onChange={e=>setForm({...form, datetime: e.target.value})} />
          <input placeholder="Doctor's name" value={form.doctor} onChange={e=>setForm({...form, doctor: e.target.value})} />
          <input placeholder="Blood group" value={form.blood_group} onChange={e=>setForm({...form, blood_group: e.target.value})} />
          <label>Upload previous documents</label>
          <input type="file" multiple onChange={(e)=>setFiles(e.target.files)} />
          <div style={{display:"flex", gap:8}}>
            <button type="submit">Submit</button>
            <button type="button" onClick={onClose}>Cancel</button>
          </div>
        </form>
      </div>
    </div>
  );
}
