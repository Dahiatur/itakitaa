export default function AuthLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <div className="ruled flex flex-1 justify-center px-4 py-8 sm:py-14">
      <div className="w-full max-w-lg">{children}</div>
    </div>
  );
}
