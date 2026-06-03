import { Button } from "@/components/ui/button";
import Link from "next/link";

export default function NotFound() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-zinc-950 px-6">
      <div className="text-center max-w-md">
        <div className="text-6xl font-bold text-zinc-800 mb-4">404</div>
        <h2 className="text-2xl font-bold text-white mb-2">Page not found</h2>
        <p className="text-zinc-400 mb-6">
          The page you&apos;re looking for doesn&apos;t exist or has been moved.
        </p>
        <Link href="/">
          <Button>Go Home</Button>
        </Link>
      </div>
    </div>
  );
}
