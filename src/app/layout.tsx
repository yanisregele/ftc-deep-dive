import "./globals.css";
export const metadata = { title: "FTC Deep Dive | BIOBUZZ", robots: { index: false, follow: false } };
export default function Layout({children}: {children: React.ReactNode}) { return <html lang="ro"><body>{children}</body></html>; }
