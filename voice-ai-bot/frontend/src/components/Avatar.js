// components/Avatar.js
import React from "react";

export default function Avatar({ speaking = false }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
      <div style={{ width: 90, height: 90, borderRadius: 20, background: "linear-gradient(135deg,#60a5fa,#7dd3fc)", display: "flex", alignItems: "center", justifyContent: "center", color: "white", fontSize: 36 }}>
        🤖
      </div>
      <div>
        <div style={{ fontWeight: 700 }}>CareBot</div>
        <div style={{ height: 12, marginTop: 6 }}>
          <div style={{
            width: 60,
            height: 8,
            borderRadius: 8,
            background: "#00000008",
            transformOrigin: "center",
            display: "inline-block",
            transition: "transform 80ms linear",
            transform: `scaleY(${speaking ? 1.6 : 1})`,
          }} />
        </div>
      </div>
    </div>
  );
}
