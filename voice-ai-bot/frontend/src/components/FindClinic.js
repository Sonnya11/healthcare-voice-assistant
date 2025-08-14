// components/FindClinic.js
import React, { useEffect, useState } from "react";

export default function FindClinic({ onClose }) {
  const [coords, setCoords] = useState(null);

  useEffect(() => {
    if (!navigator.geolocation) {
      alert("Geolocation not supported.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      (err) => { alert("Location error: " + err.message); setCoords({ lat: 28.6139, lng: 77.2090 }); }
    );
  }, []);

  const mapsUrl = coords ? `https://www.google.com/maps/search/hospital/@${coords.lat},${coords.lng},13z` : "https://www.google.com/maps/search/hospital";

  return (
    <div className="modal">
      <div className="modal-content" style={{ width: 700 }}>
        <h2>Nearby Hospitals</h2>
        <iframe title="nearby" src={mapsUrl} width="100%" height="450" style={{ border: 0 }}></iframe>
        <div style={{display:"flex", gap:8, marginTop:8}}>
          <button onClick={onClose}>Close</button>
          <a target="_blank" rel="noreferrer" href={mapsUrl}><button>Open in Maps</button></a>
        </div>
      </div>
    </div>
  );
}
