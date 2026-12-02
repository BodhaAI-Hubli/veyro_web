/** Determine whether a sidebar navigation link should show active styling. */
export function isSidebarLinkActive(pathname: string, href: string): boolean {
  if (!href || href.includes("?")) {
    return false;
  }

  if (href === "/") {
    return pathname === "/";
  }

  if (href === "/studio") {
    return pathname === "/studio";
  }

  return pathname === href || pathname.startsWith(`${href}/`);
}
