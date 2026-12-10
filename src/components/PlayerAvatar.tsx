interface PlayerAvatarProps {
  avatar: string;
  color: string;
  size?: 'sm' | 'md' | 'lg';
  isConnected?: boolean;
  isLeader?: boolean;
}

export function PlayerAvatar({
  avatar,
  color,
  size = 'md',
  isConnected,
  isLeader,
}: PlayerAvatarProps) {
  const dims =
    size === 'sm'
      ? 'w-8 h-8 text-base'
      : size === 'lg'
        ? 'w-14 h-14 text-2xl'
        : 'w-10 h-10 text-lg';

  return (
    <div className="relative inline-flex shrink-0">
      <div
        className={`${dims} rounded-full flex items-center justify-center font-bold shadow-md transition-transform`}
        style={{
          backgroundColor: `${color}22`,
          border: `2px solid ${isLeader ? '#facc15' : color}`,
          boxShadow: isLeader ? '0 0 14px rgba(250, 204, 21, 0.45)' : undefined,
        }}
      >
        <span>{avatar}</span>
      </div>
      {isConnected !== undefined && (
        <span
          className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-[#0e0e1a] ${
            isConnected ? 'bg-emerald-400' : 'bg-slate-500'
          }`}
          title={isConnected ? 'Online' : 'Disconnected'}
        />
      )}
    </div>
  );
}
