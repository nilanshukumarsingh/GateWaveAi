import axios from "axios";

const baseURL = import.meta.env.VITE_API_URL || "http://localhost:5000/api/v1";

export const apiClient = axios.create({
  baseURL,
  timeout: 60_000,
  withCredentials: true,
  headers: {
    "Content-Type": "application/json",
  },
});
