"use client";

import { useState } from "react";
import { DndContext, closestCenter, PointerSensor, KeyboardSensor, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { SortableContext, verticalListSortingStrategy, useSortable, arrayMove, sortableKeyboardCoordinates } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical, Pencil, Plus, Trash2, EyeOff } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/primitives";
import { apiJson, ApiClientError } from "@/lib/api-client";
import { cn, formatDate } from "@/lib/utils";
import { SectionForm } from "./section-form";
import type { SectionDef } from "./sections";

type Item = Record<string, unknown> & { id: string; enabled?: boolean };

function dateLine(i: Item) {
  const start = (i.startDate ?? i.issueDate ?? i.date) as string | undefined;
  const end = (i.endDate ?? i.expiryDate) as string | undefined;
  if (!start && !end) return "";
  return `${formatDate(start)}${start && (end || i.current) ? " – " : ""}${i.current ? "Present" : formatDate(end)}`;
}

function Row({ def, item, onEdit, onDelete, onToggle }: { def: SectionDef; item: Item; onEdit: () => void; onDelete: () => void; onToggle: () => void }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: item.id });
  const style = { transform: CSS.Transform.toString(transform), transition };
  const disabled = item.enabled === false;
  return (
    <li ref={setNodeRef} style={style} className={cn("flex items-start gap-2 rounded-lg border bg-card p-3", isDragging && "opacity-60 shadow-lg", disabled && "opacity-60")}>
      <button type="button" className="mt-0.5 cursor-grab touch-none text-muted-foreground" aria-label={`Reorder ${def.titleOf(item)}`} {...attributes} {...listeners}>
        <GripVertical className="size-4" />
      </button>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="truncate font-medium">{def.titleOf(item) || "(untitled)"}</p>
          {disabled && <Badge variant="outline"><EyeOff className="mr-1 size-3" />Hidden</Badge>}
        </div>
        <p className="truncate text-sm text-muted-foreground">{def.subtitleOf(item)}</p>
        {dateLine(item) && <p className="text-xs text-muted-foreground">{dateLine(item)}</p>}
        {Array.isArray(item.technologies) && item.technologies.length > 0 && (
          <div className="mt-1.5 flex flex-wrap gap-1">{(item.technologies as string[]).slice(0, 8).map((t) => <Badge key={t} variant="secondary">{t}</Badge>)}</div>
        )}
      </div>
      <div className="flex shrink-0 items-center gap-0.5">
        <label className="mr-1 flex items-center gap-1 text-xs text-muted-foreground" title="Include in resumes and analysis">
          <input type="checkbox" checked={!disabled} onChange={onToggle} aria-label={`Include ${def.titleOf(item)}`} className="size-3.5" />
          <span className="hidden sm:inline">Include</span>
        </label>
        <Button variant="ghost" size="icon" onClick={onEdit} aria-label={`Edit ${def.titleOf(item)}`}><Pencil /></Button>
        <Button variant="ghost" size="icon" onClick={onDelete} aria-label={`Delete ${def.titleOf(item)}`}><Trash2 /></Button>
      </div>
    </li>
  );
}

export function SectionList({ def, items, onChange }: { def: SectionDef; items: Item[]; onChange: (items: Item[]) => void }) {
  const [editing, setEditing] = useState<Item | null>(null);
  const [adding, setAdding] = useState(false);
  const [deleting, setDeleting] = useState<Item | null>(null);
  const [busy, setBusy] = useState(false);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));

  function fail(e: unknown, fallback: string) {
    toast.error(e instanceof ApiClientError ? e.message : fallback);
  }

  async function onDragEnd(e: DragEndEvent) {
    const { active, over } = e;
    if (!over || active.id === over.id) return;
    const from = items.findIndex((i) => i.id === active.id);
    const to = items.findIndex((i) => i.id === over.id);
    const next = arrayMove(items, from, to);
    const prev = items;
    onChange(next);
    try {
      await apiJson.post(`/api/profile/${def.key}/reorder`, { ids: next.map((i) => i.id) });
    } catch (err) {
      onChange(prev);
      fail(err, "Couldn't save the new order.");
    }
  }

  async function toggle(item: Item) {
    const enabled = item.enabled === false;
    onChange(items.map((i) => (i.id === item.id ? { ...i, enabled } : i)));
    try {
      await apiJson.patch(`/api/profile/${def.key}/${item.id}`, { enabled });
    } catch (err) {
      onChange(items);
      fail(err, "Couldn't update this item.");
    }
  }

  async function confirmDelete() {
    if (!deleting) return;
    setBusy(true);
    const victim = deleting;
    try {
      await apiJson.del(`/api/profile/${def.key}/${victim.id}`);
      onChange(items.filter((i) => i.id !== victim.id));
      toast.success(`${def.singular.charAt(0).toUpperCase() + def.singular.slice(1)} deleted`);
      setDeleting(null);
    } catch (err) {
      fail(err, "Couldn't delete this item.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card id={def.key} className="scroll-mt-20">
      <CardHeader className="flex-row items-start justify-between gap-2">
        <div>
          <CardTitle>{def.label}</CardTitle>
          <CardDescription>{def.description}</CardDescription>
        </div>
        <Button size="sm" variant="outline" onClick={() => setAdding(true)}><Plus /> Add</Button>
      </CardHeader>
      <CardContent>
        {items.length === 0 ? (
          <p className="rounded-lg border border-dashed p-4 text-center text-sm text-muted-foreground">Nothing here yet. Add your first {def.singular}.</p>
        ) : (
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
            <SortableContext items={items.map((i) => i.id)} strategy={verticalListSortingStrategy}>
              <ul className="space-y-2">
                {items.map((item) => (
                  <Row key={item.id} def={def} item={item} onEdit={() => setEditing(item)} onDelete={() => setDeleting(item)} onToggle={() => toggle(item)} />
                ))}
              </ul>
            </SortableContext>
          </DndContext>
        )}
      </CardContent>

      <SectionForm def={def} open={adding} onOpenChange={setAdding} onSaved={(s) => { onChange([...items, s as Item]); toast.success("Added"); }} />
      {editing && (
        <SectionForm def={def} item={editing} open onOpenChange={(o) => !o && setEditing(null)} onSaved={(s) => { onChange(items.map((i) => (i.id === s.id ? (s as Item) : i))); toast.success("Saved"); }} />
      )}
      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={`Delete this ${def.singular}?`}
        description="This can't be undone. It will be removed from your profile and from any resume that uses it."
        onConfirm={confirmDelete}
        loading={busy}
      />
    </Card>
  );
}
