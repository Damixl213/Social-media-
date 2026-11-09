"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

type UserRow = {
  id: number;
  username: string;
  email: string;
  is_active: boolean;
  is_staff: boolean;
};

export default function AdminPage() {
  const router = useRouter();
  const [users, setUsers] = useState<UserRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) {
      router.push("/login");
      return;
    }

    fetch("http://localhost:8000/api/users/admin/users/", {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    })
      .then(async (res) => {
        if (res.status === 403) {
          router.push("/login");
          return;
        }
        if (!res.ok) throw new Error("Not authorized");
        return res.json();
      })
      .then((data) => {
        setUsers(data);
      })
      .catch(() => {
        router.push("/login");
      })
      .finally(() => setLoading(false));
  }, [router]);

  const toggleUser = async (userId: number) => {
    const token = localStorage.getItem("token");
    const res = await fetch(`http://localhost:8000/api/users/admin/users/${userId}/toggle-status/`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
    });
    const data = await res.json();
    if (res.ok) {
      setUsers((prev) =>
        prev.map((user) =>
          user.id === userId ? { ...user, is_active: data.is_active } : user
        )
      );
    }
  };

  if (loading) return <div className="p-10">Loading admin dashboard...</div>;

  return (
    <div className="min-h-screen bg-slate-100 p-6">
      <div className="max-w-6xl mx-auto">
        <h1 className="text-3xl font-bold mb-6">Admin Dashboard</h1>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
          <div className="bg-white rounded-xl p-5 shadow">
            <p className="text-slate-500">Total users</p>
            <h2 className="text-3xl font-bold">{users.length}</h2>
          </div>

          <div className="bg-white rounded-xl p-5 shadow">
            <p className="text-slate-500">Active users</p>
            <h2 className="text-3xl font-bold">
              {users.filter((u) => u.is_active).length}
            </h2>
          </div>

          <div className="bg-white rounded-xl p-5 shadow">
            <p className="text-slate-500">Admins</p>
            <h2 className="text-3xl font-bold">
              {users.filter((u) => u.is_staff).length}
            </h2>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow overflow-hidden">
          <table className="w-full text-left">
            <thead className="bg-slate-100">
              <tr>
                <th className="p-3">Username</th>
                <th className="p-3">Email</th>
                <th className="p-3">Status</th>
                <th className="p-3">Admin</th>
                <th className="p-3">Action</th>
              </tr>
            </thead>
            <tbody>
              {users.map((user) => (
                <tr key={user.id} className="border-t">
                  <td className="p-3">{user.username}</td>
                  <td className="p-3">{user.email}</td>
                  <td className="p-3">{user.is_active ? "Active" : "Disabled"}</td>
                  <td className="p-3">{user.is_staff ? "Yes" : "No"}</td>
                  <td className="p-3">
                    <button
                      onClick={() => toggleUser(user.id)}
                      className={`px-3 py-2 rounded text-white ${
                        user.is_active ? "bg-red-600 hover:bg-red-700" : "bg-green-600 hover:bg-green-700"
                      }`}
                    >
                      {user.is_active ? "Disable" : "Restore"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}