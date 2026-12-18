import type {
  ApiResponse,
  DashboardOverviewDto,
  DepartmentDto,
  DigitalFootprintDto,
  EmployeeDetailDto,
  EmployeeSummaryDto,
} from "@gateweave/shared";
import { apiClient } from "../lib/apiClient";

export interface ListEmployeesParams {
  page?: number;
  limit?: number;
  search?: string;
  departmentId?: string;
  lifecycleStatus?: string;
  sortBy?: "name" | "joiningDate";
  sortOrder?: "asc" | "desc";
}

export async function fetchEmployees(params: ListEmployeesParams = {}) {
  const response = await apiClient.get<ApiResponse<{ employees: EmployeeSummaryDto[] }>>(
    "/employees",
    { params }
  );
  if (!response.data.success || !response.data.data) {
    throw new Error(response.data.error?.message ?? "Failed to fetch employees");
  }
  return {
    employees: response.data.data.employees,
    pagination: response.data.meta?.pagination as
      | { page: number; limit: number; total: number; totalPages: number }
      | undefined,
  };
}

export async function fetchEmployeeDetail(id: string): Promise<EmployeeDetailDto> {
  const response = await apiClient.get<ApiResponse<{ employee: EmployeeDetailDto }>>(
    `/employees/${id}`
  );
  if (!response.data.success || !response.data.data) {
    throw new Error(response.data.error?.message ?? "Failed to fetch employee");
  }
  return response.data.data.employee;
}

export async function fetchEmployeeFootprint(id: string): Promise<DigitalFootprintDto> {
  const response = await apiClient.get<ApiResponse<{ footprint: DigitalFootprintDto }>>(
    `/employees/${id}/digital-footprint`
  );
  if (!response.data.success || !response.data.data) {
    throw new Error(response.data.error?.message ?? "Failed to fetch digital footprint");
  }
  return response.data.data.footprint;
}

export async function fetchDepartments(): Promise<DepartmentDto[]> {
  const response = await apiClient.get<ApiResponse<{ departments: DepartmentDto[] }>>(
    "/departments"
  );
  if (!response.data.success || !response.data.data) {
    throw new Error(response.data.error?.message ?? "Failed to fetch departments");
  }
  return response.data.data.departments;
}

export async function fetchDashboardOverview(): Promise<DashboardOverviewDto> {
  const response = await apiClient.get<ApiResponse<DashboardOverviewDto>>("/dashboard/overview");
  if (!response.data.success || !response.data.data) {
    throw new Error(response.data.error?.message ?? "Failed to fetch dashboard overview");
  }
  return response.data.data;
}
