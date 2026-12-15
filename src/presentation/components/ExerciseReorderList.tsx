import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core'
import { SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { supersetLabels } from '@/domain/entities/Superset'
import { SupersetBadge } from './Superset'
import { supersetTone } from '../utils/supersetTone'
import { useT } from '../i18n/useT'

export interface ReorderItem {
  id: string
  name: string
  supersetGroup?: number | null
}

interface ExerciseReorderListProps {
  items: ReorderItem[]
  onMove: (from: number, to: number) => void
  onDone: () => void
}

/**
 * Reorder mode (P24.2c): the exercises collapse to compact rows you drag by the handle (or move
 * with the arrow buttons / keyboard). Superset labels update as you go: dropping between two
 * members joins the superset, anywhere else leaves it (see moveWithSupersets).
 */
export function ExerciseReorderList({ items, onMove, onDone }: ExerciseReorderListProps) {
  const t = useT()
  const sensors = useSensors(
    // Handles are touch-action: none, so a small move starts the drag without fighting scroll
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  )
  const labels = supersetLabels(items)

  const handleDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return
    const from = items.findIndex((i) => i.id === active.id)
    const to = items.findIndex((i) => i.id === over.id)
    if (from >= 0 && to >= 0) onMove(from, to)
  }

  return (
    <section aria-label={t.reorder.label} className="space-y-2 rounded-2xl border border-blue-500/30 bg-blue-500/[0.04] p-2.5">
      <div className="flex items-center justify-between gap-2 px-1">
        <p className="text-xs text-gray-400">{t.reorder.help}</p>
        <button
          type="button"
          onClick={onDone}
          className="shrink-0 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-500"
        >
          {t.common.done}
        </button>
      </div>
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
        <SortableContext items={items.map((i) => i.id)} strategy={verticalListSortingStrategy}>
          <ol className="space-y-1.5">
            {items.map((item, index) => (
              <ReorderRow
                key={item.id}
                item={item}
                label={labels[index] ?? null}
                isFirst={index === 0}
                isLast={index === items.length - 1}
                onUp={() => onMove(index, index - 1)}
                onDown={() => onMove(index, index + 1)}
              />
            ))}
          </ol>
        </SortableContext>
      </DndContext>
    </section>
  )
}

interface ReorderRowProps {
  item: ReorderItem
  label: string | null
  isFirst: boolean
  isLast: boolean
  onUp: () => void
  onDown: () => void
}

function ReorderRow({ item, label, isFirst, isLast, onUp, onDown }: ReorderRowProps) {
  const t = useT()
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: item.id })

  return (
    <li
      ref={setNodeRef}
      data-testid="reorder-row"
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={`flex items-center gap-2 rounded-xl border bg-gray-900 px-2 py-2 ${
        isDragging ? 'relative z-10 border-blue-500 shadow-lg shadow-black/40' : 'border-gray-800'
      } ${label ? `border-l-2 ${supersetTone(label).rowBorder}` : ''}`}
    >
      <button
        type="button"
        ref={setActivatorNodeRef}
        {...attributes}
        {...listeners}
        aria-label={t.reorder.drag(item.name)}
        className="flex h-8 w-8 shrink-0 cursor-grab touch-none items-center justify-center rounded-lg text-gray-500 hover:bg-gray-800 hover:text-white active:cursor-grabbing"
      >
        <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path strokeLinecap="round" strokeWidth={2} d="M4 8h16M4 16h16" />
        </svg>
      </button>
      {label && <SupersetBadge label={label} />}
      <span className="min-w-0 flex-1 truncate text-sm font-semibold text-white">{item.name}</span>
      <button
        type="button"
        aria-label={t.reorder.up(item.name)}
        disabled={isFirst}
        onClick={onUp}
        className="h-8 w-8 shrink-0 rounded-lg text-gray-400 hover:bg-gray-800 hover:text-white disabled:opacity-25"
      >
        ↑
      </button>
      <button
        type="button"
        aria-label={t.reorder.down(item.name)}
        disabled={isLast}
        onClick={onDown}
        className="h-8 w-8 shrink-0 rounded-lg text-gray-400 hover:bg-gray-800 hover:text-white disabled:opacity-25"
      >
        ↓
      </button>
    </li>
  )
}

interface ReorderHintProps {
  onReorder: () => void
}

/** Above a list of 2+ exercises: how to reorder, plus a button for those who can't long-press */
export function ReorderHint({ onReorder }: ReorderHintProps) {
  const t = useT()
  return (
    <div className="flex items-center justify-between gap-2 px-1 text-[11px] text-gray-500">
      <span>{t.reorder.hint}</span>
      <button type="button" onClick={onReorder} className="font-semibold text-blue-400 hover:text-blue-300">
        {t.reorder.reorder}
      </button>
    </div>
  )
}
