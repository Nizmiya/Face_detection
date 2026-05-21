import { useEffect, useRef, useState } from "react";

export default function CameraCapture({ onCapture, mirrored = true, label = "Camera" }) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const [active, setActive] = useState(false);
  const [error, setError] = useState("");

  const startCamera = async () => {
    setError("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setActive(true);
    } catch {
      setError("Camera access denied or unavailable.");
    }
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) videoRef.current.srcObject = null;
    setActive(false);
  };

  const capturePhoto = () => {
    const video = videoRef.current;
    if (!video || !active) return;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    if (mirrored) {
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(video, 0, 0);
    canvas.toBlob(
      (blob) => {
        if (blob && onCapture) onCapture(blob, canvas.toDataURL("image/jpeg", 0.92));
      },
      "image/jpeg",
      0.92
    );
  };

  useEffect(() => () => stopCamera(), []);

  return (
    <div className="camera-box">
      <div className={`video-wrap ${mirrored ? "mirrored" : ""}`}>
        {!active && (
          <div className="video-placeholder">
            <span>{label}</span>
            <p>Click Start Camera to begin</p>
          </div>
        )}
        <video ref={videoRef} playsInline muted className={active ? "visible" : ""} />
      </div>
      {error && <p className="error-text">{error}</p>}
      <div className="camera-actions">
        {!active ? (
          <button type="button" className="btn btn-primary" onClick={startCamera}>
            Start Camera
          </button>
        ) : (
          <>
            <button type="button" className="btn btn-accent" onClick={capturePhoto}>
              Capture Photo
            </button>
            <button type="button" className="btn btn-ghost" onClick={stopCamera}>
              Stop
            </button>
          </>
        )}
      </div>
    </div>
  );
}
