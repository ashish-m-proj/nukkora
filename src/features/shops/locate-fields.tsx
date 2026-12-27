"use client";
import { useState } from "react";

export function LocateFields() {
  const [spot, setSpot] = useState({ lat: "", lng: "" });
  const [note, setNote] = useState("Only if the shop has moved: stand at the new spot and press the button.");
  return (
    <div className="space-y-2">
      <p role="status" className="text-sm">{note}</p>
      <button type="button" className="button-quiet" onClick={() => navigator.geolocation.getCurrentPosition(
        ({ coords }) => { setSpot({ lat: coords.latitude.toFixed(6), lng: coords.longitude.toFixed(6) }); setNote(`New location captured, accurate to about ${Math.round(coords.accuracy)} m.`); },
        () => setNote("Could not get your location. Allow location access and try again."),
        { enableHighAccuracy: true, timeout: 15000 })}>Use my current location</button>
      <input type="hidden" name="lat" value={spot.lat} /><input type="hidden" name="lng" value={spot.lng} />
    </div>
  );
}
