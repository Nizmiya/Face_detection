import { useCallback, useEffect, useState } from "react";
import { createUser, deleteUser, fetchUsers, updateUser } from "../api";
import CameraCapture from "./CameraCapture";

const EMPTY_FORM = { name: "", mode: "capture", preview: null, blob: null };

export default function AdminPanel() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({ ...EMPTY_FORM });
  const [editingId, setEditingId] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [message, setMessage] = useState({ type: "", text: "" });
  const [submitting, setSubmitting] = useState(false);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      setUsers(await fetchUsers());
    } catch (e) {
      setMessage({ type: "error", text: e.message });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const resetForm = () => {
    setForm({ ...EMPTY_FORM });
    setEditingId(null);
    setShowForm(false);
  };

  const openAdd = () => {
    setForm({ ...EMPTY_FORM });
    setEditingId(null);
    setShowForm(true);
    setMessage({ type: "", text: "" });
  };

  const openEdit = (user) => {
    setForm({
      name: user.name,
      mode: "upload",
      preview: user.image_url || null,
      blob: null,
    });
    setEditingId(user.id);
    setShowForm(true);
    setMessage({ type: "", text: "" });
  };

  const handleCapture = (_blob, previewUrl) => {
    setForm((f) => ({ ...f, blob: _blob, preview: previewUrl }));
  };

  const handleUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setForm((f) => ({
      ...f,
      blob: file,
      preview: URL.createObjectURL(file),
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) {
      setMessage({ type: "error", text: "Name is required" });
      return;
    }
    if (!editingId && !form.blob) {
      setMessage({ type: "error", text: "Capture or upload a face image" });
      return;
    }

    setSubmitting(true);
    setMessage({ type: "", text: "" });
    try {
      if (editingId) {
        await updateUser(editingId, form.name, form.blob || null);
        setMessage({ type: "success", text: "User updated" });
      } else {
        await createUser(form.name, form.blob);
        setMessage({ type: "success", text: "User registered with face keypoints" });
      }
      resetForm();
      loadUsers();
    } catch (err) {
      setMessage({ type: "error", text: err.message });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id, name) => {
    if (!confirm(`Delete user "${name}"?`)) return;
    try {
      await deleteUser(id);
      setMessage({ type: "success", text: "User deleted" });
      loadUsers();
    } catch (err) {
      setMessage({ type: "error", text: err.message });
    }
  };

  return (
    <div className="panel admin-panel">
      <div className="panel-header">
        <div>
          <h2>Admin — User Management</h2>
          <p>Register users with name and face (68 landmark keypoints stored)</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={openAdd}>
          + Add User
        </button>
      </div>

      {message.text && (
        <div className={`alert alert-${message.type}`}>{message.text}</div>
      )}

      {showForm && (
        <form className="user-form card" onSubmit={handleSubmit}>
          <h3>{editingId ? "Edit User" : "Add User"}</h3>

          <label className="field">
            <span>Name</span>
            <input
              type="text"
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              placeholder="Enter full name"
              required
            />
          </label>

          <div className="field">
            <span>Face Image</span>
            <div className="mode-toggle">
              <button
                type="button"
                className={`mode-btn ${form.mode === "capture" ? "active" : ""}`}
                onClick={() => setForm((f) => ({ ...f, mode: "capture" }))}
              >
                Capture
              </button>
              <button
                type="button"
                className={`mode-btn ${form.mode === "upload" ? "active" : ""}`}
                onClick={() => setForm((f) => ({ ...f, mode: "upload" }))}
              >
                Upload
              </button>
            </div>
          </div>

          {form.mode === "capture" ? (
            <CameraCapture
              mirrored={false}
              label="Registration camera"
              onCapture={handleCapture}
            />
          ) : (
            <div className="upload-zone">
              <input
                type="file"
                accept="image/*"
                id="face-upload"
                onChange={handleUpload}
              />
              <label htmlFor="face-upload" className="upload-label">
                Choose image file
              </label>
              <p className="hint">JPG or PNG with one clear front face</p>
            </div>
          )}

          {form.preview && (
            <div className="preview-box">
              <img src={form.preview} alt="Face preview" />
            </div>
          )}

          <div className="form-actions">
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? "Saving…" : editingId ? "Update" : "Create"}
            </button>
            <button type="button" className="btn btn-ghost" onClick={resetForm}>
              Cancel
            </button>
          </div>
        </form>
      )}

      <div className="users-table card">
        <h3>Registered Users ({users.length})</h3>
        {loading ? (
          <p className="muted">Loading…</p>
        ) : users.length === 0 ? (
          <p className="muted">No users yet. Add one to enable access control.</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>ID</th>
                <th>Name</th>
                <th>Face</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id}>
                  <td>{u.id}</td>
                  <td>{u.name}</td>
                  <td>
                    {u.image_url ? (
                      <img src={u.image_url} alt={u.name} className="thumb" />
                    ) : (
                      <span className="badge">Keypoints stored</span>
                    )}
                  </td>
                  <td className="actions">
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => openEdit(u)}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-danger"
                      onClick={() => handleDelete(u.id, u.name)}
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
