export const closesDrawer = (e: { key: string; defaultPrevented: boolean }) => e.key === "Escape" && !e.defaultPrevented;
