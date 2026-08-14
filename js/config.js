// API base URL – auto for local / Render / Hugging Face
(function () {
  var host = window.location.hostname;
  // Same origin when served by Flask (Hugging Face Docker or unified server)
  if (host.includes("hf.space") || host.includes("huggingface.co")) {
    window.API_BASE = "";
    return;
  }
  // Local Flask serving frontend on 5000/7860
  if ((host === "localhost" || host === "127.0.0.1") &&
      (window.location.port === "5000" || window.location.port === "7860")) {
    window.API_BASE = "";
    return;
  }
  // Local static frontend (python -m http.server 8000)
  if (host === "localhost" || host === "127.0.0.1") {
    window.API_BASE = "http://127.0.0.1:5000";
    return;
  }
  // Production: Render backend (Netlify/Vercel frontend)
  window.API_BASE = "https://medipredict-ai-4hjr.onrender.com";
})();
