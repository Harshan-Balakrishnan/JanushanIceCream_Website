import AdminDashboard from "@/components/admin/AdminDashboard";

export const metadata = {
  title: "Janushan Admin",
  robots: { index: false, follow: false, noarchive: true, nocache: true },
};

export default function AdminPage() {
  // A branch preview may inherit an existing Firebase configuration. Do not
  // expose the editing interface there until a separate staging project is verified.
  if (process.env.VERCEL_ENV === "preview") {
    return (
      <main style={{ maxWidth: 680, margin: "0 auto", padding: "6rem 1.5rem", color: "white" }}>
        <h1>Administration is disabled in this preview</h1>
        <p>The admin editor is unavailable in this review build. Festival design samples are available on the preview page.</p>
        <a href="/festival-preview">View festival samples</a>
      </main>
    );
  }
  if (process.env.NODE_ENV === "development" && process.env.NEXT_PUBLIC_JIC_LOCAL_MENU === "true") {
    return <main className="local-admin">
      <p>JANUSHAN ICE CREAM · LOCAL</p><h1>Shop controls</h1>
      <p>Sign in on this PC to manage the shop. Website and Android publishing are set on each product.</p>
      <a href="http://127.0.0.1:8787/admin">Open ERP</a>
      <a href="http://127.0.0.1:8787/public/products.php">Products &amp; photos</a>
      <a href="http://127.0.0.1:8787/public/pos.php">Open till</a>
      <a href="/menu">Check the website menu</a>
    </main>;
  }
  return <AdminDashboard />;
}
