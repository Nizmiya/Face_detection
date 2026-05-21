import { useState } from "react";
import AdminPanel from "./components/AdminPanel";
import UserAccess from "./components/UserAccess";

const TABS = [
  { id: "admin", label: "Admin" },
  { id: "users", label: "Users" },
];

export default function App() {
  const [tab, setTab] = useState("admin");

  return (
    <div className="app">
      <header className="app-header">
        <div className="brand">
          <span className="logo">◉</span>
          <div>
            <h1>Face Access System</h1>
            <p>Dlib 68-point landmarks · ResNet face recognition</p>
          </div>
        </div>
        <nav className="tabs">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              className={`tab ${tab === t.id ? "active" : ""}`}
              onClick={() => setTab(t.id)}
            >
              {t.label}
            </button>
          ))}
        </nav>
      </header>

      <main className="app-main">
        {tab === "admin" ? <AdminPanel /> : <UserAccess />}
      </main>
    </div>
  );
}
