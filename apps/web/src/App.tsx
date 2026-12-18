import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { Toaster } from "sonner";
import { AppShell } from "./components/layout/AppShell";
import { ProtectedRoute } from "./components/ProtectedRoute";
import { AuthProvider } from "./context/AuthContext";
import { AccessRequestsPage } from "./pages/AccessRequestsPage";
import { ApprovalsPage } from "./pages/ApprovalsPage";
import { AuditLogsPage } from "./pages/AuditLogsPage";
import { CopilotPage } from "./pages/CopilotPage";
import { DashboardPage } from "./pages/DashboardPage";
import { EmployeeProfilePage } from "./pages/EmployeeProfilePage";
import { EmployeesPage } from "./pages/EmployeesPage";
import { HardwarePage } from "./pages/HardwarePage";
import { IntegrationsPage } from "./pages/IntegrationsPage";
import { KnowledgeBasePage } from "./pages/KnowledgeBasePage";
import { LoginPage } from "./pages/LoginPage";
import { LandingPage } from "./pages/LandingPage";
import { PrivacyGovernancePage } from "./pages/PrivacyGovernancePage";
import { PrivacyPortalPage } from "./pages/PrivacyPortalPage";
import { OffboardingConsolePage } from "./pages/OffboardingConsolePage";
import { OnboardingPage } from "./pages/OnboardingPage";
import {
  ApplicationsPage,
  DepartmentsPage,
  DependencyExplorerPage,
  OrgSettingsPage,
  RoleTransitionsPage,
  UserRolesPage,
} from "./pages/OperationsPages";
import { RiskIntelligencePage } from "./pages/RiskIntelligencePage";
import { SubscriptionsPage } from "./pages/SubscriptionsPage";

const queryClient = new QueryClient();

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/privacy/request" element={<PrivacyPortalPage />} />
            <Route element={<ProtectedRoute />}>
              <Route element={<AppShell />}>
                <Route path="/dashboard" element={<DashboardPage />} />
                <Route path="/employees" element={<EmployeesPage />} />
                <Route path="/employees/:id" element={<EmployeeProfilePage />} />
                <Route path="/departments" element={<DepartmentsPage />} />
                <Route path="/onboarding" element={<OnboardingPage />} />
                <Route path="/offboarding" element={<OffboardingConsolePage />} />
                <Route path="/role-transitions" element={<RoleTransitionsPage />} />
                <Route path="/access-requests" element={<AccessRequestsPage />} />
                <Route path="/applications" element={<ApplicationsPage />} />
                <Route path="/risks" element={<RiskIntelligencePage />} />
                <Route path="/dependencies" element={<DependencyExplorerPage />} />
                <Route path="/hardware" element={<HardwarePage />} />
                <Route path="/subscriptions" element={<SubscriptionsPage />} />
                <Route path="/license-optimization" element={<SubscriptionsPage />} />
                <Route path="/copilot" element={<CopilotPage />} />
                <Route path="/knowledge" element={<KnowledgeBasePage />} />
                <Route path="/approvals" element={<ApprovalsPage />} />
                <Route path="/audit-logs" element={<AuditLogsPage />} />
                <Route path="/privacy" element={<PrivacyGovernancePage />} />
                <Route path="/privacy/requests" element={<PrivacyGovernancePage />} />
                <Route path="/privacy/requests/:id" element={<PrivacyGovernancePage />} />
                <Route path="/privacy/approvals" element={<PrivacyGovernancePage />} />
                <Route path="/privacy/policies" element={<PrivacyGovernancePage />} />
                <Route path="/privacy/legal-holds" element={<PrivacyGovernancePage />} />
                <Route path="/integrations" element={<IntegrationsPage />} />
                <Route path="/settings" element={<OrgSettingsPage />} />
                <Route path="/roles" element={<UserRolesPage />} />
              </Route>
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
        <Toaster richColors position="top-right" />
      </AuthProvider>
    </QueryClientProvider>
  );
}

export default App;
