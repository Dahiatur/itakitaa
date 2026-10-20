export default function AuthLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <div className="container-page flex justify-center py-10 sm:py-14">
      <div className="w-full max-w-lg">{children}</div>
    </div>
  );
}
