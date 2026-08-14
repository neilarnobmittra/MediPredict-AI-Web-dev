(function () {
  function applyTheme(theme) {
    var isDark = theme === "dark";
    document.documentElement.classList.toggle("dark", isDark);
    document.body.classList.toggle("dark", isDark);
    localStorage.setItem("theme", isDark ? "dark" : "light");
    var toggles = document.querySelectorAll("#darkMode, #themeToggle, .theme-toggle");
    toggles.forEach(function (el) {
      if (el.type === "checkbox") el.checked = isDark;
    });
  }

  var saved = localStorage.getItem("theme") || "light";
  // apply ASAP
  if (document.body) applyTheme(saved);
  else document.addEventListener("DOMContentLoaded", function () { applyTheme(saved); });

  window.toggleTheme = function () {
    var next = document.body.classList.contains("dark") ? "light" : "dark";
    applyTheme(next);
  };

  document.addEventListener("DOMContentLoaded", function () {
    applyTheme(localStorage.getItem("theme") || "light");
    var dark = document.getElementById("darkMode");
    if (dark) {
      dark.checked = (localStorage.getItem("theme") === "dark");
      dark.addEventListener("change", function () {
        applyTheme(dark.checked ? "dark" : "light");
      });
    }
  });
})();
