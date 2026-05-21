import uuid
from pathlib import Path

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles

import database as db
from face_service import extract_embedding, find_best_match, init_models

UPLOAD_DIR = Path(__file__).parent / "data" / "uploads"
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

app = FastAPI(title="Face Detection Access API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.mount("/uploads", StaticFiles(directory=str(UPLOAD_DIR)), name="uploads")


@app.on_event("startup")
def startup() -> None:
    try:
        db.init_db()
    except Exception as e:
        raise RuntimeError(
            f"MongoDB connection failed ({db.MONGODB_URI}). "
            "Start MongoDB and check backend/.env"
        ) from e
    init_models()


async def _read_image(file: UploadFile) -> bytes:
    if not file.content_type or not file.content_type.startswith("image/"):
        raise HTTPException(400, "File must be an image")
    data = await file.read()
    if len(data) == 0:
        raise HTTPException(400, "Empty image file")
    return data


def _save_image(data: bytes, ext: str = ".jpg") -> str:
    filename = f"{uuid.uuid4().hex}{ext}"
    path = UPLOAD_DIR / filename
    path.write_bytes(data)
    return filename


@app.get("/api/health")
def health():
    mongo = db.mongo_status()
    return {
        "status": "ok" if mongo.get("connected") else "degraded",
        "mongodb": mongo,
    }


@app.get("/api/users")
def list_users():
    return db.list_users()


@app.get("/api/users/{user_id}")
def get_user(user_id: str):
    user = db.get_user(user_id)
    if not user:
        raise HTTPException(404, "User not found")
    return user


@app.post("/api/users")
async def create_user(
    name: str = Form(...),
    image: UploadFile = File(...),
):
    name = name.strip()
    if not name:
        raise HTTPException(400, "Name is required")
    if db.get_user_by_name(name):
        raise HTTPException(409, f"User '{name}' already exists")

    data = await _read_image(image)
    try:
        embedding, landmark_count = extract_embedding(data)
    except ValueError as e:
        raise HTTPException(400, str(e)) from e

    ext = Path(image.filename or "face.jpg").suffix or ".jpg"
    saved = _save_image(data, ext)
    user = db.create_user(name, embedding, saved)
    return {**user, "landmark_count": landmark_count}


@app.put("/api/users/{user_id}")
async def update_user(
    user_id: str,
    name: str | None = Form(None),
    image: UploadFile | None = File(None),
):
    user = db.get_user(user_id)
    if not user:
        raise HTTPException(404, "User not found")

    embedding = None
    image_path = None

    if name and name.strip() != user["name"]:
        if db.get_user_by_name(name.strip()):
            raise HTTPException(409, f"User '{name}' already exists")

    if image and image.filename:
        data = await _read_image(image)
        try:
            embedding, _ = extract_embedding(data)
        except ValueError as e:
            raise HTTPException(400, str(e)) from e
        ext = Path(image.filename).suffix or ".jpg"
        image_path = _save_image(data, ext)
        old = db.get_user(user_id)
        if old and old.get("image_url"):
            old_file = UPLOAD_DIR / Path(old["image_url"]).name
            if old_file.exists():
                old_file.unlink()

    updated = db.update_user(user_id, name, embedding, image_path)
    return updated


@app.delete("/api/users/{user_id}")
def delete_user(user_id: str):
    user = db.get_user(user_id)
    if not user:
        raise HTTPException(404, "User not found")
    if user.get("image_url"):
        img = UPLOAD_DIR / Path(user["image_url"]).name
        if img.exists():
            img.unlink()
    db.delete_user(user_id)
    return {"deleted": True, "id": user_id}


@app.post("/api/verify")
async def verify_access(image: UploadFile = File(...)):
    """User access: match live/uploaded face against registered embeddings."""
    data = await _read_image(image)
    try:
        embedding, landmark_count = extract_embedding(data)
    except ValueError as e:
        return JSONResponse(
            status_code=200,
            content={
                "access": False,
                "matched": False,
                "reason": str(e),
                "landmark_count": 0,
            },
        )

    known = db.get_all_embeddings()
    result = find_best_match(embedding, known)

    return {
        "access": result["matched"],
        "matched": result["matched"],
        "user_id": result.get("user_id"),
        "name": result.get("name"),
        "distance": result.get("distance"),
        "threshold": result.get("threshold"),
        "reason": result.get("reason"),
        "landmark_count": landmark_count,
        "registered_users": len(known),
    }
