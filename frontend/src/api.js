const API = "/api";

function formatError(data) {
  const d = data?.detail;
  if (typeof d === "string") return d;
  if (Array.isArray(d)) return d.map((x) => x.msg).join(", ");
  return "Request failed";
}

export async function fetchUsers() {
  const res = await fetch(`${API}/users`);
  if (!res.ok) throw new Error("Failed to load users");
  return res.json();
}

export async function createUser(name, imageBlob) {
  const form = new FormData();
  form.append("name", name);
  form.append("image", imageBlob, "face.jpg");
  const res = await fetch(`${API}/users`, { method: "POST", body: form });
  const data = await res.json();
  if (!res.ok) throw new Error(formatError(data));
  return data;
}

export async function updateUser(id, name, imageBlob) {
  const form = new FormData();
  if (name) form.append("name", name);
  if (imageBlob) form.append("image", imageBlob, "face.jpg");
  const res = await fetch(`${API}/users/${id}`, { method: "PUT", body: form });
  const data = await res.json();
  if (!res.ok) throw new Error(formatError(data));
  return data;
}

export async function deleteUser(id) {
  const res = await fetch(`${API}/users/${id}`, { method: "DELETE" });
  if (!res.ok) throw new Error("Delete failed");
  return res.json();
}

export async function verifyFace(imageBlob) {
  const form = new FormData();
  form.append("image", imageBlob, "verify.jpg");
  const res = await fetch(`${API}/verify`, { method: "POST", body: form });
  return res.json();
}
