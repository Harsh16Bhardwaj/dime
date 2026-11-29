import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./ui/App";
import "./style.css";
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
import "./game.css";

import "./combat.css";
import "./interface.css";
import "./bold.css";

import "./ui/styles.css";
import "./ui/refinements.css";
