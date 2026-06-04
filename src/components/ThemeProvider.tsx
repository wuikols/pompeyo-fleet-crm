"use client";

import React, { createContext, useContext, useEffect, useState } from "react";

type Theme = "dark" | "light";
type ThemeOption = "dark" | "light" | "system";

interface ThemeContextType {
  theme: Theme;
  themeOption: ThemeOption;
  setThemeOption: (option: ThemeOption) => void;
  isSidebarCollapsed: boolean;
  toggleSidebar: () => void;
  isMobileSidebarOpen: boolean;
  toggleMobileSidebar: () => void;
  closeMobileSidebar: () => void;
  isChatOpen: boolean;
  openChat: () => void;
  closeChat: () => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [themeOption, setThemeOption] = useState<ThemeOption>("light"); // Default is light (Día)
  const [theme, setTheme] = useState<Theme>("light");
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isChatOpen, setIsChatOpen] = useState(false);

  // Check localStorage on mount
  useEffect(() => {
    const storedOption = localStorage.getItem("theme-option") as ThemeOption;
    const oldTheme = localStorage.getItem("theme") as ThemeOption;
    if (storedOption) {
      setThemeOption(storedOption);
    } else if (oldTheme) {
      // Support backward compatibility
      setThemeOption(oldTheme);
    } else {
      setThemeOption("light"); // Default is light
    }
  }, []);

  // Update theme based on selected themeOption and listen to system preference
  useEffect(() => {
    if (themeOption === "system") {
      const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
      const handleChange = () => {
        setTheme(mediaQuery.matches ? "dark" : "light");
      };
      
      handleChange(); // Set initially
      mediaQuery.addEventListener("change", handleChange);
      return () => {
        mediaQuery.removeEventListener("change", handleChange);
      };
    } else {
      setTheme(themeOption);
    }
  }, [themeOption]);

  // Persist options and apply classes to DOM
  useEffect(() => {
    if (theme === "light") {
      document.documentElement.classList.add("light-theme");
    } else {
      document.documentElement.classList.remove("light-theme");
    }
    localStorage.setItem("theme-option", themeOption);
    localStorage.setItem("theme", theme); // Keep "theme" for backwards compatibility
  }, [theme, themeOption]);

  const toggleSidebar = () => {
    setIsSidebarCollapsed((prev) => !prev);
  };

  const toggleMobileSidebar = () => {
    setIsMobileSidebarOpen((prev) => !prev);
  };

  const closeMobileSidebar = () => {
    setIsMobileSidebarOpen(false);
  };

  const openChat  = () => setIsChatOpen(true);
  const closeChat = () => setIsChatOpen(false);

  return (
    <ThemeContext.Provider value={{
      theme,
      themeOption,
      setThemeOption,
      isSidebarCollapsed,
      toggleSidebar,
      isMobileSidebarOpen,
      toggleMobileSidebar,
      closeMobileSidebar,
      isChatOpen,
      openChat,
      closeChat
    }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (context === undefined) {
    throw new Error("useTheme must be used within a ThemeProvider");
  }
  return context;
}
