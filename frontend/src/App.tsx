import { BrowserRouter, Route, Routes } from "react-router-dom";

import AppLayout from "./components/layout/AppLayout";
import LoadingSpinner from "./components/ui/LoadingSpinner";
import { useAuth } from "./hooks/authContext";
import CandidateDetailPage from "./pages/CandidateDetailPage";
import CandidatesPage from "./pages/CandidatesPage";
import DashboardPage from "./pages/DashboardPage";
import InterviewsPage from "./pages/InterviewsPage";
import JobsPage from "./pages/JobsPage";
import LoginPage from "./pages/LoginPage";
import NotFoundPage from "./pages/NotFoundPage";
import ReviewsPage from "./pages/ReviewsPage";
import ShortlistedPage from "./pages/ShortlistedPage";
import WorkflowsPage from "./pages/WorkflowsPage";

export default function App() {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F7F8FC]">
        <LoadingSpinner label="Verifying HR session..." />
      </div>
    );
  }

  if (!user) {
    return <LoginPage />;
  }

  return (
    <BrowserRouter>
      <Routes>
        <Route element={<AppLayout />}>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/jobs" element={<JobsPage />} />
          <Route path="/candidates" element={<CandidatesPage />} />
          <Route
            path="/candidates/:candidateId"
            element={<CandidateDetailPage />}
          />
          <Route path="/shortlisted" element={<ShortlistedPage />} />
          <Route path="/interviews" element={<InterviewsPage />} />
          <Route path="/workflows" element={<WorkflowsPage />} />
          <Route path="/reviews" element={<ReviewsPage />} />
        </Route>

        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </BrowserRouter>
  );
}
