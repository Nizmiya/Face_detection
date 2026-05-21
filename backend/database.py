import os
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from bson import ObjectId
from dotenv import load_dotenv
from pymongo import ASCENDING, MongoClient
from pymongo.collection import Collection
from pymongo.database import Database

load_dotenv(Path(__file__).parent / ".env")

MONGODB_URI = os.getenv("MONGODB_URI", "mongodb://localhost:27017")
MONGODB_DB = os.getenv("MONGODB_DB", "face_detection")
MONGODB_COLLECTION = os.getenv("MONGODB_COLLECTION", "users")

_client: MongoClient | None = None


def get_client() -> MongoClient:
    global _client
    if _client is None:
        _client = MongoClient(MONGODB_URI, serverSelectionTimeoutMS=5000)
    return _client


def get_db() -> Database:
    return get_client()[MONGODB_DB]


def get_collection() -> Collection:
    return get_db()[MONGODB_COLLECTION]


def init_db() -> None:
    client = get_client()
    client.admin.command("ping")
    col = get_collection()
    col.create_index([("name", ASCENDING)], unique=True)
    col.create_index([("created_at", ASCENDING)])


def mongo_status() -> dict[str, Any]:
    try:
        get_client().admin.command("ping")
        count = get_collection().count_documents({})
        return {"connected": True, "database": MONGODB_DB, "users_count": count}
    except Exception as e:
        return {"connected": False, "error": str(e)}


def _parse_id(user_id: str) -> ObjectId:
    try:
        return ObjectId(user_id)
    except Exception as e:
        raise ValueError("Invalid user id") from e


def doc_to_dict(doc: dict[str, Any]) -> dict[str, Any]:
    return {
        "id": str(doc["_id"]),
        "name": doc["name"],
        "has_face": bool(doc.get("embedding")),
        "image_url": f"/uploads/{Path(doc['image_path']).name}" if doc.get("image_path") else None,
        "created_at": doc.get("created_at"),
        "updated_at": doc.get("updated_at"),
    }


def list_users() -> list[dict[str, Any]]:
    docs = get_collection().find().sort("created_at", -1)
    return [doc_to_dict(d) for d in docs]


def get_user(user_id: str) -> dict[str, Any] | None:
    doc = get_collection().find_one({"_id": _parse_id(user_id)})
    return doc_to_dict(doc) if doc else None


def get_user_by_name(name: str) -> dict[str, Any] | None:
    doc = get_collection().find_one({"name": name.strip()})
    return doc_to_dict(doc) if doc else None


def get_all_embeddings() -> list[tuple[str, str, list[float]]]:
    docs = get_collection().find({}, {"name": 1, "embedding": 1})
    return [(str(d["_id"]), d["name"], d["embedding"]) for d in docs]


def create_user(name: str, embedding: list[float], image_path: str | None) -> dict[str, Any]:
    now = datetime.now(timezone.utc).isoformat()
    doc = {
        "name": name.strip(),
        "embedding": embedding,
        "image_path": image_path,
        "created_at": now,
        "updated_at": now,
    }
    result = get_collection().insert_one(doc)
    doc["_id"] = result.inserted_id
    return doc_to_dict(doc)


def update_user(
    user_id: str,
    name: str | None,
    embedding: list[float] | None,
    image_path: str | None,
) -> dict[str, Any] | None:
    oid = _parse_id(user_id)
    existing = get_collection().find_one({"_id": oid})
    if not existing:
        return None

    updates: dict[str, Any] = {"updated_at": datetime.now(timezone.utc).isoformat()}
    if name:
        updates["name"] = name.strip()
    if embedding is not None:
        updates["embedding"] = embedding
    if image_path is not None:
        updates["image_path"] = image_path

    get_collection().update_one({"_id": oid}, {"$set": updates})
    return get_user(user_id)


def delete_user(user_id: str) -> bool:
    result = get_collection().delete_one({"_id": _parse_id(user_id)})
    return result.deleted_count > 0
