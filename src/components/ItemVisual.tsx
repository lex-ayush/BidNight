import type { AuctionItem } from '../../shared/types';

interface ItemVisualProps {
  item: AuctionItem;
  size?: 'sm' | 'md' | 'lg';
}

export function ItemVisual({ item, size = 'md' }: ItemVisualProps) {
  const accent = item.accentColor || '#8b5cf6';

  const containerSize =
    size === 'sm'
      ? 'w-12 h-12 rounded-xl text-2xl'
      : size === 'lg'
        ? 'w-28 h-28 sm:w-32 sm:h-32 rounded-2xl text-5xl sm:text-6xl'
        : 'w-16 h-16 rounded-xl text-3xl';

  if (item.imageUrl) {
    return (
      <div
        className={`${containerSize} overflow-hidden shrink-0 border border-white/15 bg-slate-900/80 flex items-center justify-center`}
        style={{ boxShadow: `0 0 24px ${accent}33` }}
      >
        <img
          src={item.imageUrl}
          alt={item.name}
          className="w-full h-full object-cover"
          onError={(e) => {
            (e.currentTarget as HTMLImageElement).style.display = 'none';
          }}
        />
      </div>
    );
  }

  return (
    <div
      className={`${containerSize} shrink-0 flex items-center justify-center border border-white/15 select-none`}
      style={{
        background: `radial-gradient(circle at 30% 30%, ${accent}40, ${accent}12 70%, rgba(15,23,42,0.8))`,
        boxShadow: `0 0 28px ${accent}33`,
      }}
    >
      <span className="drop-shadow-md">{item.emoji || '✨'}</span>
    </div>
  );
}
