import Image from "next/image";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-veyro-bg px-4 py-8">
      <div className="mb-8 flex flex-col items-center gap-2">
        <Image
          src="/images/logo.png"
          alt="VEYRO"
          width={145}
          height={42}
          preload
          className="h-10 w-auto object-contain"
        />
        <p className="text-xs uppercase tracking-widest text-slate-500">
          Watch · Create · Belong
        </p>
      </div>
      {children}
    </main>
  );
}
