import glob
import os
from pathlib import Path

import cv2
import dlib
import numpy as np

BASE_DIR = Path(__file__).resolve().parent.parent
WEIGHTS_DIR = BASE_DIR / "Dlib" / "dlibTest" / "weights"
PREDICTOR_PATH = WEIGHTS_DIR / "shape_predictor_68_face_landmarks.dat"
RECOGNIZER_PATH = WEIGHTS_DIR / "dlib_face_recognition_resnet_model_v1.dat"

MATCH_THRESHOLD = 0.6

_detector = None
_predictor = None
_recognizer = None


def join_weight_parts(base_path: Path) -> None:
    if base_path.exists():
        return
    pattern = f"{base_path}.part*"
    parts = sorted(
        glob.glob(pattern),
        key=lambda x: int(x.rsplit(".", 1)[-1].replace("part", "")),
    )
    if not parts:
        raise FileNotFoundError(f"Missing model weights: {base_path}")
    with open(base_path, "wb") as outfile:
        for part in parts:
            with open(part, "rb") as infile:
                outfile.write(infile.read())
            os.remove(part)


def init_models() -> None:
    global _detector, _predictor, _recognizer
    if _detector is not None:
        return

    join_weight_parts(PREDICTOR_PATH)
    if not RECOGNIZER_PATH.exists():
        raise FileNotFoundError(f"Missing recognizer model: {RECOGNIZER_PATH}")

    _detector = dlib.get_frontal_face_detector()
    _predictor = dlib.shape_predictor(str(PREDICTOR_PATH))
    _recognizer = dlib.face_recognition_model_v1(str(RECOGNIZER_PATH))


def _decode_image(image_bytes: bytes) -> np.ndarray:
    arr = np.frombuffer(image_bytes, dtype=np.uint8)
    image = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    if image is None:
        raise ValueError("Invalid image data")
    return cv2.cvtColor(image, cv2.COLOR_BGR2RGB)


def extract_embedding(image_bytes: bytes) -> tuple[list[float], int]:
    """Returns (128-d embedding, landmark count) or raises."""
    init_models()
    rgb = _decode_image(image_bytes)

    faces = _detector(rgb, 1)
    if len(faces) == 0:
        raise ValueError("No face detected. Please use a clear front-facing photo.")
    if len(faces) > 1:
        raise ValueError("Multiple faces detected. Use an image with only one face.")

    face = faces[0]
    landmarks = _predictor(rgb, face)
    descriptor = _recognizer.compute_face_descriptor(rgb, landmarks)
    return list(descriptor), len(landmarks.parts())


def euclidean_distance(a: list[float], b: list[float]) -> float:
    return float(np.linalg.norm(np.array(a) - np.array(b)))


def find_best_match(
    probe_embedding: list[float],
    known: list[tuple[str, str, list[float]]],
) -> dict:
    if not known:
        return {"matched": False, "reason": "No registered users"}

    best_id, best_name, best_dist = None, None, float("inf")
    for user_id, name, emb in known:
        dist = euclidean_distance(probe_embedding, emb)
        if dist < best_dist:
            best_id, best_name, best_dist = user_id, name, dist

    matched = best_dist < MATCH_THRESHOLD
    return {
        "matched": matched,
        "user_id": best_id,
        "name": best_name if matched else None,
        "distance": round(best_dist, 4),
        "threshold": MATCH_THRESHOLD,
        "reason": None if matched else "Face not recognized. Access denied.",
    }
