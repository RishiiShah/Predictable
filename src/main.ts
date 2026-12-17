import "./style.css";
import { renderStartScreen } from "./ui/start-screen";

const app = document.querySelector<HTMLElement>("#app");

if (!app) {
  throw new Error("App root element #app was not found.");
}

renderStartScreen(app);
