// GoChatX Widget Entry Point
// Embeddable E2E-encrypted chat widget using Matrix protocol.
//
// Usage:
//   <script src="gochatx.js"
//           data-homeserver="https://matrix.simplego.dev"
//           data-registration-url="https://your-backend.com/api/token"
//           data-operator="@support:simplego.dev"
//           async></script>

import { WIDGET_CSS } from "./widget/styles";
import { WIDGET_TEMPLATE, BUBBLE_TEMPLATE } from "./widget/template";
import { initUI } from "./widget/ui";
import type { WidgetConfig } from "./widget/ui";

// Find the script tag that loaded us.
// document.currentScript is null in ES modules, so we fall back to
// querying for the script tag by its unique data-attribute.
const scriptTag =
  (document.currentScript as HTMLScriptElement | null) ??
  document.querySelector<HTMLScriptElement>("script[data-homeserver]") ??
  document.querySelector<HTMLScriptElement>("script[src*='gochatx']");

function initWidget(): void {
  // Read config from script tag data attributes
  const config: WidgetConfig = {
    homeserverUrl: scriptTag?.getAttribute("data-homeserver") || "",
    roomAlias: scriptTag?.getAttribute("data-room-alias") || "",
    registrationUrl: scriptTag?.getAttribute("data-registration-url") || "",
    operatorUserId: scriptTag?.getAttribute("data-operator") || "",
    position: scriptTag?.getAttribute("data-position") || "bottom-right",
    trigger: scriptTag?.getAttribute("data-trigger") || "floating",
    name: scriptTag?.getAttribute("data-name") || "GoChatX",
    welcome: scriptTag?.getAttribute("data-welcome") || "",
    color: scriptTag?.getAttribute("data-color") || "#45bdd1",
    bubbleAnimation:
      scriptTag?.getAttribute("data-bubble-animation") || "shimmer-flip",
    lang: scriptTag?.getAttribute("data-lang") || "en",
  };
  const zIndex = parseInt(
    scriptTag?.getAttribute("data-z-index") || "10000",
    10,
  );

  // Check Shadow DOM support
  if (typeof HTMLElement.prototype.attachShadow !== "function") {
    console.error("[GoChatX] Shadow DOM not supported in this browser");
    return;
  }

  // Create host element
  const host = document.createElement("div");
  host.id = "gochatx-widget-host";
  host.style.cssText =
    "position:fixed;z-index:" +
    zIndex +
    ";bottom:0;right:0;pointer-events:none;";
  document.body.appendChild(host);

  // Attach Shadow DOM
  const shadow = host.attachShadow({ mode: "open" });

  // Load Google Fonts (JetBrains Mono) inside Shadow DOM
  const fontLink = document.createElement("link");
  fontLink.rel = "stylesheet";
  fontLink.href =
    "https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600;700&display=swap";
  shadow.appendChild(fontLink);

  // Inject CSS
  const style = document.createElement("style");
  let css = WIDGET_CSS;
  // Apply custom color if provided
  if (config.color && config.color !== "#45bdd1") {
    css = css.replace(
      "var(--gochat-color-primary, #45bdd1)",
      "var(--gochat-color-primary, " + config.color + ")",
    );
  }
  // Apply position
  if (config.position === "bottom-left") {
    css = css.replace("bottom:24px;right:24px;", "bottom:24px;left:24px;");
    css = css.replace("bottom:90px;right:24px;", "bottom:90px;left:24px;");
    css = css.replace("bottom:16px;right:16px;", "bottom:16px;left:16px;");
  }
  style.textContent = css;
  shadow.appendChild(style);

  // Inject HTML template
  const container = document.createElement("div");
  container.style.cssText = "pointer-events:all;";
  container.innerHTML = WIDGET_TEMPLATE;
  shadow.appendChild(container);

  // Inject floating bubble (unless trigger is 'custom')
  if (config.trigger !== "custom") {
    const bubbleContainer = document.createElement("div");
    bubbleContainer.style.cssText = "pointer-events:all;";
    bubbleContainer.innerHTML = BUBBLE_TEMPLATE;
    shadow.appendChild(bubbleContainer);
  }

  // Initialize UI logic
  initUI(shadow, host, config);

  console.log(
    "[GoChatX] Widget initialized" +
      (config.homeserverUrl ? "" : " (mock mode - no homeserver)"),
  );
}

// Initialize when DOM is ready
try {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => {
      try {
        initWidget();
      } catch (err) {
        console.error("[GoChatX] Widget initialization failed:", err);
      }
    });
  } else {
    initWidget();
  }
} catch (err) {
  console.error("[GoChatX] Widget initialization failed:", err);
}
