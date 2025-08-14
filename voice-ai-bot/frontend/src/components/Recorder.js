// components/Recorder.js
import React, { useRef, useState } from "react";

export default function Recorder({ onAudioRecorded }) {
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);
  const [recording, setRecording] = useState(false);

  const start = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mr = new MediaRecorder(stream);
      mediaRecorderRef.current = mr;
      audioChunksRef.current = [];
      mr.ondataavailable = (e) => { if (e.data.size > 0) audioChunksRef.current.push(e.data); };
      mr.onstop = () => {
        const blob = new Blob(audioChunksRef.current, { type: "audio/webm" });
        onAudioRecorded(blob);
        try { stream.getTracks().forEach(t=>t.stop()); } catch {}
      };
      mr.start();
      setRecording(true);
    } catch (e) {
      alert("Microphone access denied or unavailable.");
    }
  };

  const stop = () => {
    try { if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") mediaRecorderRef.current.stop(); }
    catch (e) { console.warn(e); }
    setRecording(false);
  };

  return (
    <div className="recorder">
      <button className={`btn ${recording ? "btn-stop" : "btn-record"}`} onClick={() => (recording ? stop() : start())}>
        {recording ? "Stop Recording" : "Start Recording"}
      </button>
    </div>
  );
}
