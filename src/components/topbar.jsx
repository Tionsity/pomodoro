import { useContext, useState, useRef, useLayoutEffect } from "react";
import { AuthContext } from "../context/AuthContext";
import AccountCard from "./accountCard.jsx";
import SettingsCard from "./settings.jsx";
import Logo from "../assets/logo.svg";
import AccountImg from "../assets/account_image.svg";

export function TopBar() {
  const { loggedIn, username } = useContext(AuthContext);

  const [menuOpen, setMenuOpen] = useState(false);
  const [menuMounted, setMenuMounted] = useState(false);
  const [menuExpanded, setMenuExpanded] = useState(false);

  const dropdownRef = useRef(null);
  const buttonRef = useRef(null);
  const menuRef = useRef(null);
  const animatingRef = useRef(false);

  function toggleMenu() {
    if (animatingRef.current) return;

    animatingRef.current = true;

    if (!menuOpen) {
      setMenuOpen(true);
      setMenuMounted(true);
    } else {
      setMenuOpen(false);
      setMenuExpanded(false);

      setTimeout(() => {
        if (!dropdownRef.current || !buttonRef.current) return;

        dropdownRef.current.style.width = `${buttonRef.current.offsetWidth}px`;

        setTimeout(() => {
          setMenuMounted(false);

          if (dropdownRef.current) {
            dropdownRef.current.style.width = "";
          }

          animatingRef.current = false;
        }, 250);
      }, 280);
    }
  }

  useLayoutEffect(() => {
    if (!menuMounted) return;

    const buttonWidth = buttonRef.current.offsetWidth;
    const menuWidth = menuRef.current.offsetWidth;
    const targetWidth = Math.max(buttonWidth, menuWidth);

    dropdownRef.current.style.width = `${buttonWidth}px`;

    dropdownRef.current.getBoundingClientRect();

    dropdownRef.current.style.width = `${targetWidth}px`;

    const delay = targetWidth > buttonWidth ? 250 : 0;

    const timer = setTimeout(() => {
      setMenuExpanded(true);

      setTimeout(() => {
        animatingRef.current = false;
      }, 280);
    }, delay);

    return () => clearTimeout(timer);
  }, [menuMounted]);

  useLayoutEffect(() => {
    if (!menuMounted || !menuExpanded) return;

    const observer = new ResizeObserver(() => {
      if (!dropdownRef.current || !buttonRef.current || !menuRef.current) {
        return;
      }

      const buttonWidth = buttonRef.current.offsetWidth;
      const menuWidth = menuRef.current.offsetWidth;

      const targetWidth = Math.max(buttonWidth, menuWidth);

      dropdownRef.current.style.width = `${targetWidth}px`;
    });

    observer.observe(menuRef.current);

    return () => observer.disconnect();
  }, [menuMounted, menuExpanded]);
  useLayoutEffect(() => {
    if (loggedIn === false) {
      setMenuOpen(false);
      setMenuExpanded(false);
      setMenuMounted(false);

      animatingRef.current = false;

      if (dropdownRef.current) {
        dropdownRef.current.style.width = "";
      }
    }
  }, [loggedIn]);
  return (
    <div className="topbar">
      <div className="topbarContent">
        <a className="logoLink" href="https://www.tionsity.dev/">
          <img className="topbarImage" src={Logo} alt="Tionsity logo" />
        </a>

        <div className="accountButton">
          <img className="accountImage" src={AccountImg} alt="" />

          <div
            ref={dropdownRef}
            className={`accountDropdown ${menuExpanded ? "expanded" : ""}`}>
            <button
              ref={buttonRef}
              className="buttonForAccount"
              onClick={toggleMenu}
              aria-expanded={menuOpen}>
              {loggedIn ? username : "Login / Create Account"}{" "}
              <span className="arrowDown">{menuOpen ? "⌃" : "⌄"}</span>
            </button>

            {menuMounted && (
              <div className="settingsAnimation" inert={!menuExpanded}>
                <div ref={menuRef} className="settingsAnimationInner">
                  {loggedIn ? <SettingsCard /> : <AccountCard />}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
