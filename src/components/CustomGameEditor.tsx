import { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type { AuctionItem, GameConfig, ItemAttribute } from '../../shared/types';
import { ItemVisual } from './ItemVisual';

interface CustomGameEditorProps {
  initialConfig: GameConfig;
  onSave: (config: GameConfig) => void;
  onCancel: () => void;
  submitLabel?: string;
}

const EMOJI_PRESETS = [
  '⚡', '🛡️', '🗡️', '👑', '🚀', '🛸', '🏰', '⚽', '🏆', '💎',
  '🔥', '❄️', '🧬', '🧠', '⏳', '🎭', '🧭', '🏮', '🐉', '🌟',
];

const COLOR_PRESETS = [
  '#8b5cf6', '#ec4899', '#06b6d4', '#f59e0b',
  '#10b981', '#3b82f6', '#ef4444', '#14b8a6',
];

function createBlankItem(index: number): AuctionItem {
  return {
    id: `item-${Date.now()}-${index}`,
    name: '',
    description: '',
    category: 'Special',
    startingBid: 50,
    emoji: EMOJI_PRESETS[index % EMOJI_PRESETS.length],
    accentColor: COLOR_PRESETS[index % COLOR_PRESETS.length],
    attributes: [{ label: 'Rarity', value: 'Rare' }],
  };
}

export function CustomGameEditor({
  initialConfig,
  onSave,
  onCancel,
  submitLabel = 'Save Game Config',
}: CustomGameEditorProps) {
  const [config, setConfig] = useState<GameConfig>(() => ({
    ...initialConfig,
    items: initialConfig.items.map((item) => ({
      ...item,
      attributes: item.attributes.map((a) => ({ ...a })),
    })),
  }));
  const [editingIndex, setEditingIndex] = useState<number | null>(
    config.items.length > 0 ? 0 : null,
  );
  const [error, setError] = useState<string | null>(null);

  const updateItem = (idx: number, patch: Partial<AuctionItem>) => {
    setConfig((prev) => {
      const next = [...prev.items];
      next[idx] = { ...next[idx], ...patch };
      return { ...prev, items: next };
    });
  };

  const addItem = () => {
    const newItem = createBlankItem(config.items.length);
    setConfig((prev) => ({
      ...prev,
      items: [...prev.items, newItem],
    }));
    setEditingIndex(config.items.length);
  };

  const removeItem = (idx: number) => {
    setConfig((prev) => {
      const next = prev.items.filter((_, i) => i !== idx);
      return { ...prev, items: next };
    });
    if (editingIndex === idx) {
      setEditingIndex(null);
    } else if (editingIndex !== null && editingIndex > idx) {
      setEditingIndex(editingIndex - 1);
    }
  };

  const moveItem = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= config.items.length) return;
    setConfig((prev) => {
      const next = [...prev.items];
      const [moved] = next.splice(idx, 1);
      next.splice(target, 0, moved);
      return { ...prev, items: next };
    });
    if (editingIndex === idx) setEditingIndex(target);
    else if (editingIndex === target) setEditingIndex(idx);
  };

  const updateAttribute = (
    itemIdx: number,
    attrIdx: number,
    patch: Partial<ItemAttribute>,
  ) => {
    const item = config.items[itemIdx];
    const nextAttrs = item.attributes.map((a, i) =>
      i === attrIdx ? { ...a, ...patch } : a,
    );
    updateItem(itemIdx, { attributes: nextAttrs });
  };

  const addAttribute = (itemIdx: number) => {
    const item = config.items[itemIdx];
    updateItem(itemIdx, {
      attributes: [...item.attributes, { label: '', value: '' }],
    });
  };

  const removeAttribute = (itemIdx: number, attrIdx: number) => {
    const item = config.items[itemIdx];
    updateItem(itemIdx, {
      attributes: item.attributes.filter((_, i) => i !== attrIdx),
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!config.title.trim()) {
      setError('Please enter a game title.');
      return;
    }
    if (config.items.length === 0) {
      setError('Add at least one auction item.');
      return;
    }
    const invalidItem = config.items.find((it) => !it.name.trim());
    if (invalidItem) {
      setError('Every auction item must have a name.');
      return;
    }

    const cleaned: GameConfig = {
      ...config,
      title: config.title.trim(),
      description: config.description.trim() || 'A custom multiplayer auction game.',
      themeContext: config.themeContext.trim(),
      collectionLabel: config.collectionLabel.trim() || 'Collection',
      currencyName: config.currencyName.trim() || 'Coins',
      currencySymbol: config.currencySymbol.trim() || '🪙',
      items: config.items.map((it) => ({
        ...it,
        name: it.name.trim(),
        description: it.description.trim(),
        category: it.category.trim() || 'Item',
        startingBid: Math.max(1, Math.round(it.startingBid || 10)),
        attributes: it.attributes.filter((a) => a.label.trim() && a.value.trim()),
      })),
    };
    setError(null);
    onSave(cleaned);
  };

  const activeItem =
    editingIndex !== null ? config.items[editingIndex] ?? null : null;

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-[#121324] border border-white/10 rounded-2xl p-5 sm:p-6 space-y-6 shadow-2xl"
    >
      <div className="flex items-center justify-between border-b border-white/10 pb-4">
        <div>
          <h2 className="text-xl font-bold font-display flex items-center gap-2 text-white">
            <Sparkles className="w-5 h-5 text-pink-400" />
            {config.mode === 'superhero'
              ? 'Customize Superhero Builder Rules'
              : 'Custom Auction Game Studio'}
          </h2>
          <p className="text-sm text-slate-400 mt-0.5">
            Define the theme, currency, auction rules, and every item up for bid.
          </p>
        </div>
        <button
          type="button"
          onClick={onCancel}
          className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition"
          aria-label="Close editor"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {error && (
        <div className="bg-red-500/15 border border-red-500/40 text-red-200 px-4 py-2.5 rounded-xl text-sm">
          {error}
        </div>
      )}

      {/* General & Rules */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
            Game Title
          </label>
          <input
            type="text"
            value={config.title}
            onChange={(e) => setConfig({ ...config, title: e.target.value })}
            placeholder="e.g. Galactic Empire Auction"
            className="w-full bg-[#0a0b14] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-violet-500"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
            Collection Title (What players build)
          </label>
          <input
            type="text"
            value={config.collectionLabel}
            onChange={(e) =>
              setConfig({ ...config, collectionLabel: e.target.value })
            }
            placeholder="e.g. Space Civilization, Football Squad, Kingdom"
            className="w-full bg-[#0a0b14] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-violet-500"
          />
        </div>

        <div className="md:col-span-2">
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
            Game Description & Theme Context
          </label>
          <textarea
            rows={2}
            value={config.description}
            onChange={(e) =>
              setConfig({
                ...config,
                description: e.target.value,
                themeContext: e.target.value,
              })
            }
            placeholder="Explain the premise and how players should approach bidding..."
            className="w-full bg-[#0a0b14] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-violet-500"
          />
        </div>
      </div>

      {/* Economy & Timer Settings */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 bg-[#0c0d18] p-4 rounded-xl border border-white/10">
        <div>
          <label className="block text-[11px] font-semibold uppercase text-slate-400 mb-1">
            Currency Name
          </label>
          <input
            type="text"
            value={config.currencyName}
            onChange={(e) =>
              setConfig({ ...config, currencyName: e.target.value })
            }
            className="w-full bg-[#14162b] border border-white/10 rounded-lg px-2.5 py-1.5 text-sm text-white"
          />
        </div>
        <div>
          <label className="block text-[11px] font-semibold uppercase text-slate-400 mb-1">
            Symbol
          </label>
          <input
            type="text"
            maxLength={3}
            value={config.currencySymbol}
            onChange={(e) =>
              setConfig({ ...config, currencySymbol: e.target.value })
            }
            className="w-full bg-[#14162b] border border-white/10 rounded-lg px-2.5 py-1.5 text-sm text-white text-center"
          />
        </div>
        <div>
          <label className="block text-[11px] font-semibold uppercase text-slate-400 mb-1">
            Starting Balance
          </label>
          <input
            type="number"
            min={100}
            step={50}
            value={config.startingCurrency}
            onChange={(e) =>
              setConfig({ ...config, startingCurrency: Number(e.target.value) })
            }
            className="w-full bg-[#14162b] border border-white/10 rounded-lg px-2.5 py-1.5 text-sm text-white"
          />
        </div>
        <div>
          <label className="block text-[11px] font-semibold uppercase text-slate-400 mb-1">
            Timer (sec)
          </label>
          <input
            type="number"
            min={10}
            max={180}
            value={config.auctionDurationSec}
            onChange={(e) =>
              setConfig({
                ...config,
                auctionDurationSec: Number(e.target.value),
              })
            }
            className="w-full bg-[#14162b] border border-white/10 rounded-lg px-2.5 py-1.5 text-sm text-white"
          />
        </div>
        <div>
          <label className="block text-[11px] font-semibold uppercase text-slate-400 mb-1">
            Anti-Snipe (sec)
          </label>
          <input
            type="number"
            min={0}
            max={30}
            value={config.antiSnipeSec}
            onChange={(e) =>
              setConfig({ ...config, antiSnipeSec: Number(e.target.value) })
            }
            className="w-full bg-[#14162b] border border-white/10 rounded-lg px-2.5 py-1.5 text-sm text-white"
          />
        </div>
        <div>
          <label className="block text-[11px] font-semibold uppercase text-slate-400 mb-1">
            Min Increment
          </label>
          <input
            type="number"
            min={1}
            value={config.minBidIncrement}
            onChange={(e) =>
              setConfig({ ...config, minBidIncrement: Number(e.target.value) })
            }
            className="w-full bg-[#14162b] border border-white/10 rounded-lg px-2.5 py-1.5 text-sm text-white"
          />
        </div>
      </div>

      {/* Items Manager */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Item List */}
        <div className="lg:col-span-5 space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-300">
              Auction Lots ({config.items.length})
            </h3>
            <button
              type="button"
              onClick={addItem}
              className="inline-flex items-center gap-1.5 text-xs font-semibold bg-violet-600 hover:bg-violet-500 text-white px-3 py-1.5 rounded-lg transition cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Item
            </button>
          </div>

          <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
            {config.items.map((item, idx) => (
              <div
                key={item.id}
                onClick={() => setEditingIndex(idx)}
                className={`flex items-center gap-3 p-2.5 rounded-xl border cursor-pointer transition ${
                  editingIndex === idx
                    ? 'bg-violet-500/15 border-violet-500/60'
                    : 'bg-[#0c0d18] border-white/10 hover:border-white/25'
                }`}
              >
                <ItemVisual item={item} size="sm" />
                <div className="min-w-0 flex-1">
                  <div className="font-semibold text-sm text-white truncate">
                    {item.name || 'Untitled Item'}
                  </div>
                  <div className="text-xs text-slate-400 flex items-center gap-2">
                    <span>{item.category || 'Item'}</span>
                    <span>•</span>
                    <span className="text-amber-300">
                      Start: {config.currencySymbol}
                      {item.startingBid}
                    </span>
                  </div>
                </div>
                <div
                  className="flex items-center gap-1"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    onClick={() => moveItem(idx, -1)}
                    disabled={idx === 0}
                    className="p-1 text-slate-400 hover:text-white disabled:opacity-30"
                    title="Move up"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveItem(idx, 1)}
                    disabled={idx === config.items.length - 1}
                    className="p-1 text-slate-400 hover:text-white disabled:opacity-30"
                    title="Move down"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeItem(idx)}
                    className="p-1 text-slate-400 hover:text-red-400"
                    title="Delete item"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Active Item Editor */}
        <div className="lg:col-span-7 bg-[#0c0d18] border border-white/10 rounded-xl p-4">
          {activeItem && editingIndex !== null ? (
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <ItemVisual item={activeItem} size="md" />
                <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold uppercase text-slate-400 mb-1">
                      Item Name
                    </label>
                    <input
                      type="text"
                      value={activeItem.name}
                      onChange={(e) =>
                        updateItem(editingIndex, { name: e.target.value })
                      }
                      placeholder="e.g. Warp Drive"
                      className="w-full bg-[#14162b] border border-white/15 rounded-lg px-3 py-1.5 text-sm text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold uppercase text-slate-400 mb-1">
                      Category
                    </label>
                    <input
                      type="text"
                      value={activeItem.category}
                      onChange={(e) =>
                        updateItem(editingIndex, { category: e.target.value })
                      }
                      placeholder="e.g. Technology"
                      className="w-full bg-[#14162b] border border-white/15 rounded-lg px-3 py-1.5 text-sm text-white"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase text-slate-400 mb-1">
                  Description
                </label>
                <textarea
                  rows={2}
                  value={activeItem.description}
                  onChange={(e) =>
                    updateItem(editingIndex, { description: e.target.value })
                  }
                  placeholder="Describe what this item grants or represents..."
                  className="w-full bg-[#14162b] border border-white/15 rounded-lg px-3 py-2 text-sm text-white"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold uppercase text-slate-400 mb-1">
                    Starting Bid ({config.currencySymbol})
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={activeItem.startingBid}
                    onChange={(e) =>
                      updateItem(editingIndex, {
                        startingBid: Number(e.target.value),
                      })
                    }
                    className="w-full bg-[#14162b] border border-white/15 rounded-lg px-3 py-1.5 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold uppercase text-slate-400 mb-1">
                    Icon Emoji
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      maxLength={4}
                      value={activeItem.emoji || ''}
                      onChange={(e) =>
                        updateItem(editingIndex, { emoji: e.target.value })
                      }
                      className="w-16 bg-[#14162b] border border-white/15 rounded-lg px-2 py-1.5 text-center text-base"
                    />
                    <div className="flex flex-wrap gap-1">
                      {EMOJI_PRESETS.slice(0, 6).map((em) => (
                        <button
                          key={em}
                          type="button"
                          onClick={() =>
                            updateItem(editingIndex, { emoji: em })
                          }
                          className="w-7 h-7 rounded bg-white/5 hover:bg-white/15 text-sm cursor-pointer"
                        >
                          {em}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold uppercase text-slate-400 mb-1">
                    Accent Color
                  </label>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {COLOR_PRESETS.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() =>
                          updateItem(editingIndex, { accentColor: c })
                        }
                        className={`w-6 h-6 rounded-full cursor-pointer transition ${
                          activeItem.accentColor === c
                            ? 'ring-2 ring-white scale-110'
                            : 'opacity-70 hover:opacity-100'
                        }`}
                        style={{ backgroundColor: c }}
                      />
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase text-slate-400 mb-1">
                  Image URL (optional — overrides emoji)
                </label>
                <input
                  type="url"
                  value={activeItem.imageUrl || ''}
                  onChange={(e) =>
                    updateItem(editingIndex, {
                      imageUrl: e.target.value || undefined,
                    })
                  }
                  placeholder="https://..."
                  className="w-full bg-[#14162b] border border-white/15 rounded-lg px-3 py-1.5 text-sm text-white"
                />
              </div>

              {/* Attributes */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-[11px] font-semibold uppercase text-slate-400">
                    Item Attributes
                  </label>
                  <button
                    type="button"
                    onClick={() => addAttribute(editingIndex)}
                    className="text-xs text-violet-400 hover:text-violet-300 font-medium cursor-pointer"
                  >
                    + Add Attribute
                  </button>
                </div>
                <div className="space-y-2">
                  {activeItem.attributes.map((attr, aIdx) => (
                    <div key={aIdx} className="flex items-center gap-2">
                      <input
                        type="text"
                        value={attr.label}
                        onChange={(e) =>
                          updateAttribute(editingIndex, aIdx, {
                            label: e.target.value,
                          })
                        }
                        placeholder="Label (e.g. Tier)"
                        className="flex-1 bg-[#14162b] border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white"
                      />
                      <input
                        type="text"
                        value={attr.value}
                        onChange={(e) =>
                          updateAttribute(editingIndex, aIdx, {
                            value: e.target.value,
                          })
                        }
                        placeholder="Value (e.g. S-Class)"
                        className="flex-1 bg-[#14162b] border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white"
                      />
                      <button
                        type="button"
                        onClick={() => removeAttribute(editingIndex, aIdx)}
                        className="p-1.5 text-slate-400 hover:text-red-400"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="h-full flex items-center justify-center text-slate-500 text-sm py-12">
              Select an item on the left or click &ldquo;Add Item&rdquo; to edit.
            </div>
          )}
        </div>
      </div>

      <div className="flex items-center justify-end gap-3 pt-2 border-t border-white/10">
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-300 hover:bg-white/10 transition cursor-pointer"
        >
          Cancel
        </button>
        <button
          type="submit"
          className="px-6 py-2.5 rounded-xl text-sm font-bold bg-gradient-to-r from-violet-600 to-pink-600 hover:from-violet-500 hover:to-pink-500 text-white shadow-lg shadow-violet-600/25 transition cursor-pointer"
        >
          {submitLabel}
        </button>
      </div>
    </form>
  );
}
