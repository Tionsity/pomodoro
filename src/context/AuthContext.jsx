import { createContext, useState, useEffect } from "react";
import { update } from "../helpers/update.js";

export const AuthContext = createContext();

export function AuthProvider({ children }) {
  const [loggedIn, setLoggedIn] = useState(null);
  const [username, setUsername] = useState("");

  useEffect(() => {
    async function checkLogin() {
      const data = await update(null, "GET", "me");

      setLoggedIn(data.loggedIn);
      setUsername(data.user || "");
    }

    checkLogin();
  }, []);

  async function handleLogout() {
    const data = await update(null, "POST", "logout");

    if (data.loggedIn === false) {
      setLoggedIn(false);
      setUsername("");
    }
  }

  return (
    <AuthContext.Provider value={{ loggedIn, username, handleLogout }}>
      {children}
    </AuthContext.Provider>
  );
}
