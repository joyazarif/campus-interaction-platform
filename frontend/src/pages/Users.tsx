import { useEffect, useMemo, useState } from "react";
import {
  Mail,
  Pencil,
  Shield,
  Trash2,
  Users as UsersIcon,
} from "lucide-react";

import EmptyState from "@/components/shared/EmptyState";
import PageHeaderCard from "@/components/layout/PageHeaderCard";
import SearchInput from "@/components/shared/SearchInput";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { deleteUser, getUsers, updateUser } from "@/lib/users";
import type { CampusUser } from "@/lib/users";

const formatDate = (value: string) =>
  new Date(value).toLocaleDateString([], {
    month: "short",
    day: "numeric",
    year: "numeric",
  });

const roleLabel: Record<CampusUser["role"], string> = {
  STUDENT: "Student",
  STAFF: "Staff",
};

const roleToneClasses: Record<CampusUser["role"], string> = {
  STUDENT:
    "border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-500/30 dark:bg-sky-500/10 dark:text-sky-200",
  STAFF:
    "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200",
};

export default function UsersPage() {
  const [users, setUsers] = useState<CampusUser[]>([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editingUser, setEditingUser] = useState<CampusUser | null>(null);
  const [editName, setEditName] = useState("");
  const [editRole, setEditRole] = useState<CampusUser["role"]>("STUDENT");
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<CampusUser | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const loadUsers = async () => {
      try {
        setError(null);
        setLoading(true);
        const data = await getUsers();
        setUsers(data);
      } catch {
        setError("Failed to load users");
      } finally {
        setLoading(false);
      }
    };

    void loadUsers();
  }, []);

  const filteredUsers = useMemo(() => {
    const search = query.trim().toLowerCase();

    return users
      .filter((item) => {
        if (!search) {
          return true;
        }

        return (
          item.name.toLowerCase().includes(search) ||
          item.email.toLowerCase().includes(search) ||
          item.role.toLowerCase().includes(search)
        );
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [query, users]);

  const staffCount = useMemo(
    () => users.filter((item) => item.role === "STAFF").length,
    [users]
  );

  const studentCount = useMemo(
    () => users.filter((item) => item.role === "STUDENT").length,
    [users]
  );

  const beginEdit = (item: CampusUser) => {
    setEditingUser(item);
    setEditName(item.name);
    setEditRole(item.role);
  };

  const closeEdit = () => {
    setEditingUser(null);
    setEditName("");
    setEditRole("STUDENT");
    setSaving(false);
  };

  const saveEdit = async () => {
    if (!editingUser) {
      return;
    }

    try {
      setSaving(true);
      const updated = await updateUser({
        id: editingUser.id,
        name: editName,
        role: editRole,
      });

      setUsers((current) =>
        current.map((item) => (item.id === updated.id ? updated : item))
      );
      closeEdit();
    } catch (saveError) {
      const message =
        saveError instanceof Error ? saveError.message : "Failed to update user";
      setError(message);
    } finally {
      setSaving(false);
    }
  };

  const beginDelete = (item: CampusUser) => {
    setDeleteTarget(item);
  };

  const closeDelete = () => {
    setDeleteTarget(null);
    setDeleting(false);
  };

  const confirmDelete = async () => {
    if (!deleteTarget) {
      return;
    }

    try {
      setDeleting(true);
      await deleteUser(deleteTarget.id);
      setUsers((current) => current.filter((item) => item.id !== deleteTarget.id));
      closeDelete();
    } catch (deleteError) {
      const message =
        deleteError instanceof Error ? deleteError.message : "Failed to delete user";
      setError(message);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-gradient-to-b from-sky-50 via-white to-slate-100 px-3 py-6 text-slate-900 dark:from-slate-950 dark:via-slate-950 dark:to-slate-900 dark:text-slate-100 sm:px-4 lg:px-6">
      <div className="mx-auto w-full max-w-7xl space-y-6">
        <PageHeaderCard
          icon={UsersIcon}
          eyebrow="User Administration"
          title="Users"
          action={
            <SearchInput
              value={query}
              onChange={setQuery}
              placeholder="Search users..."
              className="w-full lg:w-[280px]"
            />
          }
          metrics={[
            { label: "Total", value: users.length },
            { label: "Staff", value: staffCount, tone: "emerald" },
            { label: "Students", value: studentCount, tone: "sky" },
          ]}
        />

        <section className="rounded-none border border-slate-200 bg-white/90 p-4 shadow-sm dark:border-slate-700 dark:bg-slate-900/80 sm:p-5">
          <div className="flex flex-col gap-4 border-b border-slate-200 pb-4 dark:border-slate-700 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <h2 className="text-lg font-semibold text-slate-950 dark:text-slate-50">
                Manage Users
              </h2>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                Edit names and roles, or remove accounts that are no longer needed.
              </p>
            </div>
          </div>

          {error && (
            <div className="mt-4 rounded-none border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-900/20 dark:text-rose-300">
              {error}
            </div>
          )}

          <div className="mt-4">
            {loading ? (
              <EmptyState
                icon={UsersIcon}
                title="Loading users"
                description="Fetching the latest user list."
                className="py-10"
              />
            ) : filteredUsers.length === 0 ? (
              <EmptyState
                icon={UsersIcon}
                title="No users found"
                description="Try a different search term."
                className="py-10"
              />
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Role</TableHead>
                    <TableHead>Joined</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredUsers.map((item) => {
                    return (
                      <TableRow key={item.id}>
                        <TableCell className="font-medium text-slate-950 dark:text-slate-50">
                          <div className="flex items-center gap-2">
                            <span>{item.name}</span>
                          </div>
                        </TableCell>
                        <TableCell>{item.email}</TableCell>
                        <TableCell>
                          <span
                            className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-medium ${roleToneClasses[item.role]}`}
                          >
                            <Shield className="size-3.5" />
                            {roleLabel[item.role]}
                          </span>
                        </TableCell>
                        <TableCell>{formatDate(item.createdAt)}</TableCell>
                        <TableCell>
                          <div className="flex justify-end gap-2">
                            <Button
                              type="button"
                              variant="outline"
                              size="icon-sm"
                              onClick={() => beginEdit(item)}
                              aria-label="Edit user"
                              title="Edit user"
                            >
                              <Pencil className="size-4" />
                            </Button>
                            <Button
                              type="button"
                              variant="destructive"
                              size="icon-sm"
                              onClick={() => beginDelete(item)}
                              aria-label="Delete user"
                              title="Delete user"
                            >
                              <Trash2 className="size-4" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            )}
          </div>
        </section>
      </div>

      <Dialog
        open={Boolean(editingUser)}
        onOpenChange={(open) => {
          if (!open) {
            closeEdit();
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit user</DialogTitle>
            <DialogDescription>
              Update the user&apos;s name and role.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <label className="block space-y-2">
              <span className="text-sm font-medium text-slate-700 dark:text-slate-200">
                Name
              </span>
              <Input
                value={editName}
                onChange={(event) => setEditName(event.target.value)}
                className="h-10 rounded-xl"
              />
            </label>

            <label className="block space-y-2">
              <span className="text-sm font-medium text-slate-700 dark:text-slate-200">
                Role
              </span>
              <Select value={editRole} onValueChange={(value) => setEditRole(value as CampusUser["role"])}>
                <SelectTrigger className="h-10 w-full rounded-xl">
                  <SelectValue placeholder="Select role" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="STUDENT">Student</SelectItem>
                  <SelectItem value="STAFF">Staff</SelectItem>
                </SelectContent>
              </Select>
            </label>

            {editingUser && (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Email: {editingUser.email}
              </p>
            )}
          </div>

          <DialogFooter>
            <Button variant="outline" type="button" onClick={closeEdit} disabled={saving}>
              Cancel
            </Button>
            <Button type="button" onClick={saveEdit} disabled={saving}>
              {saving ? "Saving..." : "Save changes"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) {
            closeDelete();
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete user?</DialogTitle>
            <DialogDescription>
              This will permanently remove the account and its created appointments.
            </DialogDescription>
          </DialogHeader>

          {deleteTarget && (
            <div className="rounded-none border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300">
              <div className="flex items-center gap-2">
                <Mail className="size-4 text-slate-400" />
                <span className="font-medium text-slate-950 dark:text-slate-50">
                  {deleteTarget.name}
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {deleteTarget.email}
              </p>
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" type="button" onClick={closeDelete} disabled={deleting}>
              Cancel
            </Button>
            <Button type="button" variant="destructive" onClick={confirmDelete} disabled={deleting}>
              {deleting ? "Deleting..." : "Delete user"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
