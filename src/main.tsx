import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import { DarkModeProvider } from "./context/DarkModeContext";
import { DemoModeProvider } from "./context/DemoModeContext";
import { ToastProvider } from "./context/ToastContext";
import { LanguageProvider } from "./context/LanguageContext";
import App from "./App";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <LanguageProvider>
      <DarkModeProvider>
        <DemoModeProvider>
          <ToastProvider>
            <App />
          </ToastProvider>
        </DemoModeProvider>
      </DarkModeProvider>
    </LanguageProvider>
  </StrictMode>
);
