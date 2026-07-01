export const setTheme = (theme: "light" | "dark") => {
  const root = document.documentElement;

  if (theme === "dark") {
    root.classList.add("dark");
    localStorage.setItem("theme", "dark");
  } else {
    root.classList.remove("dark");
    localStorage.setItem("theme", "light");
  }
};

export const initTheme = () => {
  const root = document.documentElement;
  const saved = localStorage.getItem("theme");

  if (saved === "dark") {
    root.classList.add("dark");
    return;
  }

  root.classList.remove("dark");
  localStorage.setItem("theme", "light");
};

export const toggleTheme = () => {
  const root = document.documentElement;
  const isDark = root.classList.contains("dark");

  if (isDark) {
    root.classList.remove("dark");
    localStorage.setItem("theme", "light");
  } else {
    root.classList.add("dark");
    localStorage.setItem("theme", "dark");
  }
};
