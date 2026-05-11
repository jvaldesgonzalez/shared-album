export default function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen flex flex-col bg-background">
      <main className="flex-1 w-full max-w-xl mx-auto px-4 py-6">
        {children}
      </main>
    </div>
  );
}
