import React from "react";
import { createRoot } from "react-dom/client";
import "./styles/global.css";
import App from "./App";
import CustomCursor from "./components/CustomCursor";

createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <App />
    <CustomCursor />
  </React.StrictMode>
);
