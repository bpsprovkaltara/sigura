"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import type { SearchResult } from "@/app/api/search/route";

/** Command palette quick-jump ke kegiatan/form — cmd/ctrl+K atau klik search bar Header.
 *  Admin-only (API-nya juga admin-only, sinkron dgn nav Kegiatan yang role-gated). */
export function HeaderSearch() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setOpen((o) => !o);
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    if (!open || query.trim().length < 2) return;
    const controller = new AbortController();
    const timeout = setTimeout(() => {
      setLoading(true);
      fetch(`/api/search?q=${encodeURIComponent(query)}`, { signal: controller.signal })
        .then((res) => res.json())
        .then((data: { results: SearchResult[] }) => setResults(data.results ?? []))
        .catch(() => {})
        .finally(() => setLoading(false));
    }, 250);
    return () => {
      clearTimeout(timeout);
      controller.abort();
    };
  }, [query, open]);

  function onSelect(href: string) {
    setOpen(false);
    setQuery("");
    router.push(href);
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="relative flex w-full max-w-sm items-center gap-2 rounded-full border border-border bg-muted px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-background"
      >
        <Search className="h-4 w-4" />
        <span className="flex-1 text-left">Cari kegiatan atau form...</span>
        <kbd className="hidden rounded border border-border bg-background px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground sm:inline-block">
          ⌘K
        </kbd>
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogHeader className="sr-only">
          <DialogTitle>Cari</DialogTitle>
          <DialogDescription>Cari kegiatan atau form</DialogDescription>
        </DialogHeader>
        <DialogContent className="overflow-hidden p-0" showCloseButton={false}>
          <Command shouldFilter={false}>
            <CommandInput placeholder="Cari kegiatan atau form..." value={query} onValueChange={setQuery} />
            <CommandList>
              {query.trim().length < 2 && <CommandEmpty>Ketik minimal 2 karakter.</CommandEmpty>}
              {query.trim().length >= 2 && !loading && results.length === 0 && (
                <CommandEmpty>Tidak ada hasil.</CommandEmpty>
              )}
              {query.trim().length >= 2 && results.length > 0 && (
                <CommandGroup heading="Hasil">
                  {results.map((r) => (
                    <CommandItem key={`${r.type}-${r.href}`} value={r.href} onSelect={() => onSelect(r.href)}>
                      <div className="flex flex-col">
                        <span>{r.label}</span>
                        <span className="text-xs text-muted-foreground">{r.sublabel}</span>
                      </div>
                    </CommandItem>
                  ))}
                </CommandGroup>
              )}
            </CommandList>
          </Command>
        </DialogContent>
      </Dialog>
    </>
  );
}
