export const getPathname = () => {
  const raw = location.pathname || "/";
  const trimmed = raw.replace(/\/+$/, "");
  return trimmed === "" ? "/" : trimmed;
};
