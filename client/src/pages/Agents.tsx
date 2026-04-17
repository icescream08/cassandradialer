import { useEffect, useState } from "react";
import { Plus, Circle, UserCog, Trash2, Pencil } from "lucide-react";
import { api } from "../lib/api";
import { useAuth } from "../stores/auth";
import { useToast } from "../stores/toast";
import { useLiveAgentStatuses } from "../hooks/useLiveStatus";
import Modal from "../components/ui/Modal";

interface User {
  id: string;
  email: string;
  fullName: string;
  role: "admin" | "supervisor" | "agent";
  status: string;
  createdAt: string;
}

const statusColors: Record<string, string> = {
  available: "text-green-500",
  on_call: "text-amber-500",
  break: "text-slate-400",
  offline: "text-slate-300",
};

const roleStyles: Record<string, string> = {
  admin: "bg-purple-100 text-purple-700",
  supervisor: "bg-blue-100 text-blue-700",
  agent: "bg-slate-100 text-slate-700",
};

export default function Agents() {
  const currentUser = useAuth((s) => s.user);
  const toast = useToast((s) => s.show);
  const liveStatuses = useLiveAgentStatuses();
  const [users, setUsers] = useState<User[]>([]);
  const [editUser, setEditUser] = useState<User | null>(null);
  const [showAdd, setShowAdd] = useState(false);

  const fetchUsers = () => {
    api
      .get<{ users: User[] }>("/users")
      .then((res) => setUsers(res.users))
      .catch(() => {});
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this user? This cannot be undone.")) return;
    try {
      await api.delete(`/users/${id}`);
      toast("User deleted", "success");
      fetchUsers();
    } catch (e: any) {
      toast(e.message || "Failed to delete", "error");
    }
  };

  const canManage = currentUser?.role === "admin";

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Agents</h2>
          <p className="text-sm text-muted mt-1">
            {users.length} team member{users.length !== 1 ? "s" : ""}
          </p>
        </div>
        {canManage && (
          <button
            onClick={() => setShowAdd(true)}
            className="flex items-center gap-2 px-4 py-2.5 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary-dark"
          >
            <Plus size={16} /> Add User
          </button>
        )}
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <table className="w-full">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50">
              <th className="text-left px-4 py-3 text-xs font-semibold text-muted uppercase tracking-wider">
                Name
              </th>
              <th className="text-left px-4 py-3 text-xs font-semibold text-muted uppercase tracking-wider">
                Email
              </th>
              <th className="text-left px-4 py-3 text-xs font-semibold text-muted uppercase tracking-wider">
                Role
              </th>
              <th className="text-left px-4 py-3 text-xs font-semibold text-muted uppercase tracking-wider">
                Status
              </th>
              {canManage && <th className="px-4 py-3"></th>}
            </tr>
          </thead>
          <tbody>
            {users.map((user) => (
              <tr
                key={user.id}
                className="border-b border-slate-100 hover:bg-slate-50"
              >
                <td className="px-4 py-3">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-600 text-xs font-semibold">
                      {user.fullName
                        .split(" ")
                        .map((n) => n[0])
                        .join("")
                        .slice(0, 2)
                        .toUpperCase()}
                    </div>
                    <span className="text-sm font-medium text-slate-900">
                      {user.fullName}
                      {user.id === currentUser?.id && (
                        <span className="ml-2 text-xs text-muted font-normal">
                          (you)
                        </span>
                      )}
                    </span>
                  </div>
                </td>
                <td className="px-4 py-3 text-sm text-slate-600">
                  {user.email}
                </td>
                <td className="px-4 py-3">
                  <span
                    className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium capitalize ${
                      roleStyles[user.role] || "bg-slate-100 text-slate-700"
                    }`}
                  >
                    {user.role}
                  </span>
                </td>
                <td className="px-4 py-3">
                  {(() => {
                    const live = liveStatuses[user.id] || user.status;
                    return (
                      <div className="flex items-center gap-2 text-sm">
                        <Circle
                          size={8}
                          className={`fill-current ${
                            statusColors[live] || "text-slate-300"
                          }`}
                        />
                        <span className="text-slate-600 capitalize">
                          {live.replace("_", " ")}
                        </span>
                      </div>
                    );
                  })()}
                </td>
                {canManage && (
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1 justify-end">
                      <button
                        onClick={() => setEditUser(user)}
                        className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500"
                        title="Edit"
                      >
                        <Pencil size={15} />
                      </button>
                      {user.id !== currentUser?.id && (
                        <button
                          onClick={() => handleDelete(user.id)}
                          className="p-1.5 rounded-lg hover:bg-red-50 text-red-500"
                          title="Delete"
                        >
                          <Trash2 size={15} />
                        </button>
                      )}
                    </div>
                  </td>
                )}
              </tr>
            ))}
            {users.length === 0 && (
              <tr>
                <td
                  colSpan={canManage ? 5 : 4}
                  className="px-4 py-12 text-center"
                >
                  <UserCog size={32} className="mx-auto text-slate-300 mb-2" />
                  <p className="text-sm text-muted">No users yet.</p>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <UserFormModal
        open={showAdd || !!editUser}
        user={editUser}
        onClose={() => {
          setShowAdd(false);
          setEditUser(null);
        }}
        onSaved={fetchUsers}
      />
    </div>
  );
}

function UserFormModal({
  open,
  user,
  onClose,
  onSaved,
}: {
  open: boolean;
  user: User | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const toast = useToast((s) => s.show);
  const [form, setForm] = useState({
    fullName: "",
    email: "",
    password: "",
    role: "agent" as "admin" | "supervisor" | "agent",
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (user) {
      setForm({
        fullName: user.fullName,
        email: user.email,
        password: "",
        role: user.role,
      });
    } else {
      setForm({ fullName: "", email: "", password: "", role: "agent" });
    }
  }, [user, open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (user) {
        const payload: any = { fullName: form.fullName, role: form.role };
        if (form.password) payload.password = form.password;
        await api.put(`/users/${user.id}`, payload);
        toast("User updated", "success");
      } else {
        await api.post("/users", form);
        toast("User created", "success");
      }
      onSaved();
      onClose();
    } catch (e: any) {
      toast(e.message || "Save failed", "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title={user ? "Edit User" : "Add User"}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">
            Full Name
          </label>
          <input
            type="text"
            value={form.fullName}
            onChange={(e) => setForm({ ...form, fullName: e.target.value })}
            className="w-full px-3 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary"
            required
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">
            Email
          </label>
          <input
            type="email"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            disabled={!!user}
            className="w-full px-3 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary disabled:bg-slate-50 disabled:text-muted"
            required
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">
            Password {user && <span className="text-muted text-xs">(leave blank to keep existing)</span>}
          </label>
          <input
            type="password"
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
            className="w-full px-3 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary"
            required={!user}
            minLength={user ? 0 : 6}
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">
            Role
          </label>
          <select
            value={form.role}
            onChange={(e) => setForm({ ...form, role: e.target.value as any })}
            className="w-full px-3 py-2.5 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-primary"
          >
            <option value="agent">Agent</option>
            <option value="supervisor">Supervisor</option>
            <option value="admin">Admin</option>
          </select>
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 bg-slate-100 text-slate-700 rounded-lg text-sm font-medium hover:bg-slate-200"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2.5 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary-dark disabled:opacity-50"
          >
            {saving ? "Saving..." : user ? "Update" : "Create User"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
