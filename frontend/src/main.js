import { jsx as _jsx } from "react/jsx-runtime";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { installWebKitBridge } from "./api/webkitBridge";
import { App } from "./app/App";
import "./styles.css";
installWebKitBridge();
createRoot(document.getElementById("root")).render(_jsx(StrictMode, { children: _jsx(App, {}) }));
