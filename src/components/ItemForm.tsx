import { useState } from 'react';
import { Trash2, X } from 'lucide-react';
import type { Item, ItemDraft } from '../types';
import { CATEGORIES, LOCATIONS } from '../types';
import { TEMPLATES, blankDraft } from '../data/templates';

interface Props {
  /** null = 新增 */
  editing: Item | null;
  onClose: () => void;
  onSave: (draft: ItemDraft) => void;
  onDelete: (id: string) => void;
}

export default function ItemForm({ editing, onClose, onSave, onDelete }: Props) {
  const [draft, setDraft] = useState<ItemDraft>(() =>
    editing
      ? {
          name: editing.name,
          category: editing.category,
          location: editing.location,
          unit: editing.unit,
          inUse: editing.inUse,
          spare: editing.spare,
          threshold: editing.threshold,
          expiryDate: editing.expiryDate,
          note: editing.note,
        }
      : blankDraft(),
  );
  const [customLocation, setCustomLocation] = useState(
    () => editing !== null && !(LOCATIONS as readonly string[]).includes(editing.location),
  );

  const set = <K extends keyof ItemDraft>(key: K, value: ItemDraft[K]) =>
    setDraft((d) => ({ ...d, [key]: value }));

  const num = (value: string): number => {
    const n = parseInt(value, 10);
    return Number.isNaN(n) || n < 0 ? 0 : n;
  };

  const canSave = draft.name.trim().length > 0;

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-header">
          <h2>{editing ? '编辑物品' : '添加物品'}</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="关闭">
            <X size={20} />
          </button>
        </div>

        {!editing && (
          <div className="template-row">
            {TEMPLATES.map((t) => (
              <button
                key={t.label}
                type="button"
                className={`template-chip ${draft.name === t.name ? 'selected' : ''}`}
                onClick={() => {
                  const { label: _label, ...rest } = t;
                  setDraft(rest);
                  setCustomLocation(false);
                }}
              >
                {t.label}
              </button>
            ))}
          </div>
        )}

        <label className="field">
          <span>名称</span>
          <input
            value={draft.name}
            onChange={(e) => set('name', e.target.value)}
            placeholder="比如：抽纸"
            autoFocus={!editing}
          />
        </label>

        <div className="field-row">
          <label className="field">
            <span>位置</span>
            {customLocation ? (
              <input
                value={draft.location}
                onChange={(e) => set('location', e.target.value)}
                placeholder="自定义位置"
              />
            ) : (
              <select
                value={draft.location}
                onChange={(e) => {
                  if (e.target.value === '__custom__') {
                    setCustomLocation(true);
                    set('location', '');
                  } else {
                    set('location', e.target.value);
                  }
                }}
              >
                {LOCATIONS.map((loc) => (
                  <option key={loc} value={loc}>
                    {loc}
                  </option>
                ))}
                <option value="__custom__">自定义…</option>
              </select>
            )}
          </label>
          <label className="field">
            <span>分类</span>
            <select value={draft.category} onChange={(e) => set('category', e.target.value)}>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>
          <label className="field field-narrow">
            <span>单位</span>
            <input value={draft.unit} onChange={(e) => set('unit', e.target.value)} placeholder="包" />
          </label>
        </div>

        <div className="field-row">
          <label className="field">
            <span>在用数量</span>
            <input
              type="number"
              inputMode="numeric"
              min={0}
              value={draft.inUse}
              onChange={(e) => set('inUse', num(e.target.value))}
            />
          </label>
          <label className="field">
            <span>备用数量</span>
            <input
              type="number"
              inputMode="numeric"
              min={0}
              value={draft.spare}
              onChange={(e) => set('spare', num(e.target.value))}
            />
          </label>
          <label className="field">
            <span>提醒底线</span>
            <input
              type="number"
              inputMode="numeric"
              min={0}
              value={draft.threshold}
              onChange={(e) => set('threshold', num(e.target.value))}
            />
          </label>
        </div>
        <p className="field-hint">总量 ≤ 提醒底线时，自动出现在补货清单里。</p>

        <div className="field-row">
          <label className="field">
            <span>保质期（可选）</span>
            <input
              type="date"
              value={draft.expiryDate ?? ''}
              onChange={(e) => set('expiryDate', e.target.value || null)}
            />
          </label>
          <label className="field">
            <span>备注（可选）</span>
            <input
              value={draft.note}
              onChange={(e) => set('note', e.target.value)}
              placeholder="比如：电视柜第二层"
            />
          </label>
        </div>

        <button
          type="button"
          className="primary-btn"
          disabled={!canSave}
          onClick={() =>
            onSave({
              ...draft,
              name: draft.name.trim(),
              unit: draft.unit.trim() || '个',
              location: draft.location.trim() || '其他',
            })
          }
        >
          {editing ? '保存修改' : '添加'}
        </button>

        {editing && (
          <button
            type="button"
            className="danger-btn"
            onClick={() => {
              if (window.confirm(`确定删除「${editing.name}」吗？`)) onDelete(editing.id);
            }}
          >
            <Trash2 size={16} /> 删除这件物品
          </button>
        )}
      </div>
    </div>
  );
}
