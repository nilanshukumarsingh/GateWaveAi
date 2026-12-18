import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Search, Users } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { EmptyState } from "../components/ui/EmptyState";
import { StatusBadge } from "../components/ui/StatusBadge";
import { useAuth } from "../context/AuthContext";
import { apiClient } from "../lib/apiClient";
import { fetchDepartments, fetchEmployees } from "../services/employeeService";

export function EmployeesPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();
  const [search, setSearch] = useState(searchParams.get("search") ?? "");
  const [departmentId, setDepartmentId] = useState("");
  const [lifecycleStatus, setLifecycleStatus] = useState("");
  const [page, setPage] = useState(1);
  const [showAddModal, setShowAddModal] = useState(false);

  const [newEmp, setNewEmp] = useState({
    employeeCode: "",
    fullName: "",
    email: "",
    designation: "",
    departmentId: "",
    joiningDate: new Date().toISOString().slice(0, 10),
  });

  const departmentsQuery = useQuery({
    queryKey: ["departments", user?.organizationId],
    queryFn: fetchDepartments,
  });

  const employeesQuery = useQuery({
    queryKey: ["employees", user?.id, { search, departmentId, lifecycleStatus, page }],
    queryFn: () =>
      fetchEmployees({
        search: search || undefined,
        departmentId: departmentId || undefined,
        lifecycleStatus: lifecycleStatus || undefined,
        page,
        limit: 12,
      }),
  });

  const createMutation = useMutation({
    mutationFn: async () => {
      const res = await apiClient.post("/employees", newEmp);
      return res.data.data.employee;
    },
    onSuccess: (created) => {
      toast.success(`Created employee ${created.fullName}`);
      setShowAddModal(false);
      setNewEmp({
        employeeCode: "",
        fullName: "",
        email: "",
        designation: "",
        departmentId: "",
        joiningDate: new Date().toISOString().slice(0, 10),
      });
      void queryClient.invalidateQueries({ queryKey: ["employees"] });
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.error?.message ?? "Failed to create employee");
    },
  });

  const handleCreate = (e: FormEvent) => {
    e.preventDefault();
    createMutation.mutate();
  };

  const canCreate = user?.role === "ORG_ADMIN" || user?.role === "HR_ADMIN";

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">Employee Directory</h1>
          <p className="text-xs text-slate-500">
            Search, filter, and inspect employee lifecycle states and digital footprints
          </p>
        </div>
        {canCreate && (
          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-indigo-700 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Add Employee
          </button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-3.5">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search by name, email, or employee code..."
            className="w-full rounded-lg border border-slate-200 bg-slate-50 pl-8 pr-3 py-1.5 text-xs text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
          />
        </div>

        <select
          value={departmentId}
          onChange={(e) => {
            setDepartmentId(e.target.value);
            setPage(1);
          }}
          className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-700"
        >
          <option value="">All Departments</option>
          {departmentsQuery.data?.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
        </select>

        <select
          value={lifecycleStatus}
          onChange={(e) => {
            setLifecycleStatus(e.target.value);
            setPage(1);
          }}
          className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-700"
        >
          <option value="">All Lifecycle States</option>
          <option value="PRE_BOARDING">PRE_BOARDING</option>
          <option value="ONBOARDING">ONBOARDING</option>
          <option value="ACTIVE">ACTIVE</option>
          <option value="OFFBOARDING">OFFBOARDING</option>
          <option value="OFFBOARDED">OFFBOARDED</option>
        </select>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        {employeesQuery.isLoading ? (
          <div className="p-8 text-center text-xs text-slate-500">Loading employees...</div>
        ) : (employeesQuery.data?.employees ?? []).length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={Users}
              title="No matching employees"
              description="Adjust your search or filter criteria to view employee records."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-500">
                <tr>
                  <th className="whitespace-nowrap px-4 py-3 font-medium">Code</th>
                  <th className="px-4 py-3 font-medium">Employee</th>
                  <th className="whitespace-nowrap px-4 py-3 font-medium">Department</th>
                  <th className="whitespace-nowrap px-4 py-3 font-medium">Manager</th>
                  <th className="whitespace-nowrap px-4 py-3 font-medium">Status</th>
                  <th className="whitespace-nowrap px-4 py-3 text-right font-medium">Profile</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {employeesQuery.data?.employees.map((emp) => (
                  <tr key={emp.id} className="hover:bg-slate-50/70">
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-slate-500">{emp.employeeCode}</td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">{emp.fullName}</div>
                      <div className="text-slate-500">
                        {emp.designation} • {emp.email}
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-slate-700">{emp.department.name}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-slate-600">{emp.manager?.fullName ?? "—"}</td>
                    <td className="px-4 py-3">
                      <StatusBadge value={emp.lifecycleStatus} />
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right">
                      <Link
                        to={`/employees/${emp.id}`}
                        className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:border-indigo-300 hover:text-indigo-700"
                      >
                        View Profile
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {employeesQuery.data?.pagination && employeesQuery.data.pagination.totalPages > 1 && (
        <div className="flex items-center justify-between text-xs text-slate-500">
          <span>
            Page {employeesQuery.data.pagination.page} of{" "}
            {employeesQuery.data.pagination.totalPages} ({employeesQuery.data.pagination.total}{" "}
            employees)
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="rounded-md border border-slate-200 bg-white px-3 py-1 disabled:opacity-50 cursor-pointer"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={page >= employeesQuery.data.pagination.totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="rounded-md border border-slate-200 bg-white px-3 py-1 disabled:opacity-50 cursor-pointer"
            >
              Next
            </button>
          </div>
        </div>
      )}

      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <form
            onSubmit={handleCreate}
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl space-y-4"
          >
            <h2 className="text-base font-semibold text-slate-900">Add Employee</h2>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Code</label>
                <input
                  required
                  placeholder="ACM-1099"
                  value={newEmp.employeeCode}
                  onChange={(e) => setNewEmp({ ...newEmp, employeeCode: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Joining Date</label>
                <input
                  type="date"
                  required
                  value={newEmp.joiningDate}
                  onChange={(e) => setNewEmp({ ...newEmp, joiningDate: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Full Name</label>
              <input
                required
                value={newEmp.fullName}
                onChange={(e) => setNewEmp({ ...newEmp, fullName: e.target.value })}
                className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Work Email</label>
              <input
                type="email"
                required
                value={newEmp.email}
                onChange={(e) => setNewEmp({ ...newEmp, email: e.target.value })}
                className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Designation</label>
                <input
                  required
                  value={newEmp.designation}
                  onChange={(e) => setNewEmp({ ...newEmp, designation: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Department</label>
                <select
                  required
                  value={newEmp.departmentId}
                  onChange={(e) => setNewEmp({ ...newEmp, departmentId: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
                >
                  <option value="">Select...</option>
                  {departmentsQuery.data?.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs text-slate-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={createMutation.isPending}
                className="rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-indigo-700 cursor-pointer"
              >
                {createMutation.isPending ? "Creating..." : "Create Employee"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
