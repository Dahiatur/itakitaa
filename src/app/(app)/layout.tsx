export default function AppLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return <div className="container-page py-8 sm:py-10">{children}</div>;
}
