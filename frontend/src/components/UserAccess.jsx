import { useRef, useState } from "react";
import { verifyFace } from "../api";
import CameraCapture from "./CameraCapture";

export default function UserAccess() {
  const [preview, setPreview] = useState(null);
  const [result, setResult] = useState(null);
  const [verifying, setVerifying] = useState(false);
  const blobRef = useRef(null);

  const handleCapture = async (blob, previewUrl) => {
    blobRef.current = blob;
    setPreview(previewUrl);
    setResult(null);
    await runVerify(blob);
  };

  const runVerify = async (blob) => {
    setVerifying(true);
    setResult(null);
    try {
      const data = await verifyFace(blob);
      setResult(data);
    } catch (e) {
      setResult({ access: false, matched: false, reason: e.message });
    } finally {
      setVerifying(false);
    }
  };

  const retry = () => {
    if (blobRef.current) runVerify(blobRef.current);
  };

  return (
    <div className="panel user-panel">
      <div className="panel-header">
        <div>
          <h2>User Access</h2>
          <p>
            Position your face in front of the camera. Only registered faces are
            granted access.
          </p>
        </div>
      </div>

      <div className="access-layout">
        <div className="access-camera card">
          <h3>Face Capture</h3>
          <p className="hint mirror-hint">Mirror view — face forward like a selfie</p>
          <CameraCapture mirrored onCapture={handleCapture} label="Access camera" />

          {preview && (
            <div className="preview-box small">
              <img src={preview} alt="Last capture" />
            </div>
          )}

          {preview && (
            <button
              type="button"
              className="btn btn-ghost"
              onClick={retry}
              disabled={verifying}
            >
              Verify Again
            </button>
          )}
        </div>

        <div className="access-result card">
          <h3>Access Status</h3>
          {verifying && (
            <div className="status-box status-pending">
              <span className="status-icon">◌</span>
              <p>Verifying face against registered keypoints…</p>
            </div>
          )}

          {!verifying && !result && (
            <div className="status-box status-idle">
              <span className="status-icon">◎</span>
              <p>Capture your face to check access</p>
            </div>
          )}

          {!verifying && result && (
            <div
              className={`status-box ${result.access ? "status-granted" : "status-denied"}`}
            >
              <span className="status-icon">{result.access ? "✓" : "✕"}</span>
              {result.access ? (
                <>
                  <h4>Access Granted</h4>
                  <p>
                    Welcome, <strong>{result.name}</strong>
                  </p>
                  <ul className="meta">
                    <li>Distance: {result.distance}</li>
                    <li>Threshold: {result.threshold}</li>
                    <li>Landmarks: {result.landmark_count}</li>
                  </ul>
                </>
              ) : (
                <>
                  <h4>Access Denied</h4>
                  <p>{result.reason || "Face not recognized"}</p>
                  {result.distance != null && (
                    <ul className="meta">
                      <li>Closest match distance: {result.distance}</li>
                      <li>Required below: {result.threshold}</li>
                      <li>Registered users: {result.registered_users ?? 0}</li>
                    </ul>
                  )}
                  <p className="reject-note">
                    Unregistered or unknown faces are rejected automatically.
                  </p>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
