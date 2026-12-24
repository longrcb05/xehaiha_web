import { useEffect, useId, useRef } from 'react';
import { Calendar, CheckCircle2, X } from 'lucide-react';
import type { NewsArticle } from '../types';

interface NewsModalProps {
  article: NewsArticle | null;
  onClose: () => void;
}

export function NewsModal({ article, onClose }: NewsModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (article) {
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [article]);

  // Light-dismiss fallback for browsers without native closedby="any"
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || 'closedBy' in HTMLDialogElement.prototype) return;

    const isOutside = (e: PointerEvent) => {
      const rect = dialog.getBoundingClientRect();
      return (
        e.clientX < rect.left ||
        e.clientX > rect.right ||
        e.clientY < rect.top ||
        e.clientY > rect.bottom
      );
    };

    let pressedOutside = false;
    const onPointerDown = (e: PointerEvent) => {
      pressedOutside = isOutside(e);
    };
    const onPointerUp = (e: PointerEvent) => {
      if (pressedOutside && isOutside(e)) dialog.close();
    };

    dialog.addEventListener('pointerdown', onPointerDown);
    dialog.addEventListener('pointerup', onPointerUp);
    return () => {
      dialog.removeEventListener('pointerdown', onPointerDown);
      dialog.removeEventListener('pointerup', onPointerUp);
    };
  }, []);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClose={onClose}
      {...({ closedby: 'any' } as Record<string, string>)}
      className="w-full"
    >
      {article && (
        <div className="relative max-h-[88dvh] overflow-y-auto rounded-3xl border border-stone-200 bg-white shadow-2xl">
          <div className="relative h-56 w-full overflow-hidden bg-[#1c191b] sm:h-72">
            <img src={article.image} alt={article.title} className="h-full w-full object-cover" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#1c191b]/85 via-[#1c191b]/25 to-transparent" />
            <button
              type="button"
              onClick={() => dialogRef.current?.close()}
              aria-label="Đóng bài viết"
              className="absolute top-4 right-4 flex h-10 w-10 items-center justify-center rounded-full bg-black/50 text-white backdrop-blur-xs transition-colors hover:bg-[#b91c1c]"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
            <div className="absolute right-6 bottom-4 left-6 flex flex-wrap items-center gap-3 text-xs font-bold text-white">
              <span className="rounded-full bg-[#b91c1c] px-3 py-1 uppercase">
                {article.category}
              </span>
              <span className="inline-flex items-center gap-1.5 text-stone-300">
                <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                {article.date}
              </span>
            </div>
          </div>

          <div className="space-y-5 p-6 sm:p-8">
            <h1 id={titleId} className="text-2xl font-extrabold leading-snug text-[#1c1917] sm:text-3xl">
              {article.title}
            </h1>

            <div className="space-y-4 text-[15px] leading-7 text-gray-700">
              {article.paragraphs.map((p, index) => (
                <p key={index}>{p}</p>
              ))}

              {article.bullets && article.bullets.length > 0 && (
                <ul className="space-y-2.5 rounded-2xl border border-stone-200 bg-stone-50 p-5">
                  {article.bullets.map((bullet, idx) => (
                    <li key={idx} className="flex items-start gap-2.5 text-gray-800">
                      <CheckCircle2
                        className="mt-1 h-4 w-4 shrink-0 text-[#b91c1c]"
                        aria-hidden="true"
                      />
                      <span>{bullet}</span>
                    </li>
                  ))}
                </ul>
              )}

              {article.closingNote && (
                <p className="rounded-2xl border-l-4 border-[#b91c1c] bg-gray-50 p-4 font-medium text-gray-800">
                  {article.closingNote}
                </p>
              )}
            </div>

            <div className="flex justify-end border-t border-gray-100 pt-4">
              <button
                type="button"
                onClick={() => dialogRef.current?.close()}
                className="tl-btn-sky min-h-10 rounded-xl px-7 py-2 text-sm font-bold text-white"
              >
                Đóng bài viết
              </button>
            </div>
          </div>
        </div>
      )}
    </dialog>
  );
}
