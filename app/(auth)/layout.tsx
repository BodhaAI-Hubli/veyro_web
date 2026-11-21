export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#0B0F19] px-4">
      <div className="mb-8 flex flex-col items-center gap-2">
        {/* Logo */}
        <img
          src="/images/logo.png"
          alt="VEYRO"
          className="h-10 w-auto object-contain"
        />
        <p className="text-xs tracking-widest text-slate-500 uppercase">
          Watch · Create · Belong
        </p>
      </div>
      {children}
    </div>
  );
}
