"use client";

import * as React from "react";
import { UserPlus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Label, Select } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { ROLE_LABELS, type UserRole } from "@/lib/constants";

interface StaffRow {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
  staff_role: UserRole;
  title: string | null;
  is_active: boolean;
}

export default function StaffPage() {
  const { showToast } = useToast();
  const [staff, setStaff] = React.useState<StaffRow[]>([]);
  const [error, setError] = React.useState<string | null>(null);
  const [showInvite, setShowInvite] = React.useState(false);
  const [form, setForm] = React.useState({
    fullName: "",
    phone: "",
    email: "",
    staffRole: "receptionist",
    title: "Front Desk Coordinator",
  });

  const load = React.useCallback(async () => {
    const res = await fetch("/api/staff");
    const json = await res.json();
    if (!res.ok) {
      setError(json.error || "Only Clinic Owners can manage staff accounts.");
      return;
    }
    setStaff(json.staff || []);
  }, []);

  React.useEffect(() => {
    load();
  }, [load]);

  async function handleInvite(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/staff", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const json = await res.json();
    if (!res.ok) {
      showToast(json.error || "Could not add staff member.", "error");
      return;
    }
    showToast("Staff account created and assigned role.", "success");
    setShowInvite(false);
    setForm({
      fullName: "",
      phone: "",
      email: "",
      staffRole: "receptionist",
      title: "Front Desk Coordinator",
    });
    load();
  }

  async function toggleActive(id: string, isActive: boolean) {
    const res = await fetch("/api/staff", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ staffId: id, isActive }),
    });
    if (res.ok) {
      showToast(isActive ? "Staff account activated." : "Staff account deactivated.", "success");
      load();
    }
  }

  if (error) {
    return (
      <Card>
        <CardContent className="p-8 text-center text-sm text-slate-600">{error}</CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Staff & Roles</h1>
          <p className="text-sm text-slate-500">
            Invite doctors and receptionists with least-privilege access.
          </p>
        </div>
        <Button onClick={() => setShowInvite((v) => !v)}>
          <UserPlus className="h-4 w-4" />
          Invite Staff
        </Button>
      </div>

      {showInvite && (
        <Card>
          <CardContent className="p-5">
            <form onSubmit={handleInvite} className="grid gap-4 sm:grid-cols-3">
              <div>
                <Label>Full Name *</Label>
                <Input required value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} />
              </div>
              <div>
                <Label>Mobile Number (OTP Login) *</Label>
                <Input type="tel" required placeholder="+91 98XXXXXXXX" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
              </div>
              <div>
                <Label>Role *</Label>
                <Select value={form.staffRole} onChange={(e) => setForm({ ...form, staffRole: e.target.value })}>
                  <option value="receptionist">Receptionist (no clinical notes)</option>
                  <option value="doctor">Doctor</option>
                  <option value="clinic_owner">Clinic Owner</option>
                </Select>
              </div>
              <div>
                <Label>Email (optional)</Label>
                <Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
              </div>
              <div>
                <Label>Title</Label>
                <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
              </div>
              <div className="flex justify-end gap-2 sm:col-span-3">
                <Button type="button" variant="outline" onClick={() => setShowInvite(false)}>Cancel</Button>
                <Button type="submit">Create Staff Account</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Mobile (Login ID)</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {staff.map((s) => (
                <tr key={s.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3">
                    <p className="font-medium text-slate-900">{s.full_name}</p>
                    <p className="text-xs text-slate-500">{s.title || "—"}</p>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-600">{s.phone ? `+${s.phone}` : s.email}</td>
                  <td className="px-4 py-3">
                    <Badge className="border-sky-200 bg-sky-50 text-sky-800">
                      {ROLE_LABELS[s.staff_role]}
                    </Badge>
                  </td>
                  <td className="px-4 py-3">
                    <Badge
                      className={
                        s.is_active
                          ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                          : "border-slate-200 bg-slate-100 text-slate-600"
                      }
                    >
                      {s.is_active ? "Active" : "Deactivated"}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Button
                      size="sm"
                      variant={s.is_active ? "outline" : "secondary"}
                      onClick={() => toggleActive(s.id, !s.is_active)}
                    >
                      {s.is_active ? "Deactivate" : "Activate"}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
