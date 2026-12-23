import React, { useState, useEffect } from "react";
import Home from "./pages/Home";
import Login from "./pages/Login";
import Register from "./pages/Register";
import ProviderDashboard from "./pages/ProviderDashboard";
import CustomerDashboard from "./pages/CustomerDashboard";
import AdminDashboard from "./pages/AdminDashboard";

function App() {
  const [currentPath, setCurrentPath] = useState(window.location.pathname);
  const getStoredUser = () => {
    try {
      const storedUser = localStorage.getItem("slsf_user");
      return storedUser ? JSON.parse(storedUser) : null;
    } catch {
      return null;
    }
  };

  useEffect(() => {
    const handlePopState = () => {
      setCurrentPath(window.location.pathname);
    };

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  const navigate = (path) => {
    window.history.pushState({}, "", path);
    setCurrentPath(path);
  };

  if (currentPath === "/login") {
    return <Login onNavigate={navigate} />;
  }

  if (currentPath === "/register") {
    return <Register onNavigate={navigate} />;
  }

  if (currentPath === "/provider-dashboard") {
    const user = getStoredUser();
    const token = localStorage.getItem("slsf_token");
    if (!token || user?.role !== "provider") {
      window.history.replaceState({}, "", "/login");
      return <Login onNavigate={navigate} />;
    }
    return <ProviderDashboard onNavigate={navigate} />;
  }

  if (currentPath === "/admin" || currentPath === "/admin-dashboard") {
    const user = getStoredUser();
    const token = localStorage.getItem("slsf_token");
    if (!token || user?.role !== "admin") {
      window.history.replaceState({}, "", "/login");
      return <Login onNavigate={navigate} />;
    }
    return <AdminDashboard onNavigate={navigate} />;
  }

  if (currentPath === "/customer-dashboard" || currentPath === "/dashboard") {
    const user = getStoredUser();
    const token = localStorage.getItem("slsf_token");
    if (!token || user?.role !== "customer") {
      window.history.replaceState({}, "", "/login");
      return <Login onNavigate={navigate} />;
    }
    return <CustomerDashboard onNavigate={navigate} />;
  }

  return <Home onNavigate={navigate} />;
}

export default App;