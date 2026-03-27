"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  createMasterItem,
  deleteMasterItem,
  getMasterItems,
  updateMasterItem,
} from "@/lib/db";

type Category = "recipe" | "staple";

type MasterItem = {
  id: string;
  name: string;
  category: Category;
};

function getErrorMessage(error: unknown, fallback: string) {
  if (error instanceof Error) return error.message;
  if (error && typeof error === "object" && "message" in error) {
    return String((error as { message: unknown }).message);
  }
  return fallback;
}

function CategoryBadge({ category }: { category: Category }) {
  const base =
    "inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium";
  const styles =
    category === "recipe"
      ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-100 dark:bg-emerald-900/30 dark:text-emerald-200 dark:ring-emerald-900"
      : "bg-sky-50 text-sky-700 ring-1 ring-sky-100 dark:bg-sky-900/30 dark:text-sky-200 dark:ring-sky-900";
  return <span className={`${base} ${styles}`}>{category}</span>;
}

export default function MasterListPage() {
  const [items, setItems] = useState<MasterItem[]>([]);
  const [filter, setFilter] = useState<"all" | Category>("all");
  const [newName, setNewName] = useState("");
  const [newCategory, setNewCategory] = useState<Category>("staple");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState("");
  const [editingCategory, setEditingCategory] = useState<Category>("staple");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const filteredItems = useMemo(
    () =>
      filter === "all" ? items : items.filter((item) => item.category === filter),
    [items, filter],
  );

  async function loadItems() {
    const data = (await getMasterItems()) as MasterItem[] | null;
    setItems(data ?? []);
  }

  useEffect(() => {
    async function init() {
      try {
        setLoading(true);
        setErrorMessage(null);
        await loadItems();
      } catch (error) {
        setErrorMessage(getErrorMessage(error, "Failed to load master items"));
      } finally {
        setLoading(false);
      }
    }

    void init();
  }, []);

  async function handleAdd(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleanName = newName.trim();
    if (!cleanName) return;

    try {
      setBusy(true);
      setErrorMessage(null);
      await createMasterItem(cleanName, newCategory);
      setNewName("");
      setNewCategory("staple");
      await loadItems();
    } catch (error) {
      setErrorMessage(getErrorMessage(error, "Failed to add master item"));
    } finally {
      setBusy(false);
    }
  }

  function startEditing(item: MasterItem) {
    setEditingId(item.id);
    setEditingName(item.name);
    setEditingCategory(item.category);
  }

  async function saveEditing(item: MasterItem) {
    const cleanName = editingName.trim();
    if (!cleanName) {
      setEditingId(null);
      return;
    }

    try {
      setBusy(true);
      setErrorMessage(null);
      await updateMasterItem(item.id, cleanName, editingCategory);
      setEditingId(null);
      await loadItems();
    } catch (error) {
      setErrorMessage(getErrorMessage(error, "Failed to update master item"));
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(id: string) {
    try {
      setBusy(true);
      setErrorMessage(null);
      await deleteMasterItem(id);
      await loadItems();
    } catch (error) {
      setErrorMessage(getErrorMessage(error, "Failed to delete master item"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="min-h-screen bg-zinc-50 px-4 py-6 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
      <div className="mx-auto w-full max-w-xl rounded-2xl bg-white p-4 shadow-sm ring-1 ring-zinc-200 dark:bg-zinc-900 dark:ring-zinc-800 sm:p-6">
        <div className="mb-5 flex items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold">Master Item List</h1>
            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
              Manage your common grocery items and labels.
            </p>
          </div>
          <Link
            href="/"
            className="rounded-lg border border-zinc-300 px-3 py-2 text-xs font-medium text-zinc-700 transition hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            Weekly list
          </Link>
        </div>

        <form onSubmit={handleAdd} className="mb-4 flex flex-col gap-2 sm:flex-row">
          <input
            type="text"
            value={newName}
            onChange={(event) => setNewName(event.target.value)}
            placeholder="Add a master item..."
            className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-zinc-500 dark:border-zinc-700 dark:bg-zinc-950"
          />
          <div className="flex gap-2">
            <select
              value={newCategory}
              onChange={(event) => setNewCategory(event.target.value as Category)}
              className="rounded-lg border border-zinc-300 bg-white px-2 py-2 text-xs outline-none focus:border-zinc-500 dark:border-zinc-700 dark:bg-zinc-950"
            >
              <option value="staple">Staple</option>
              <option value="recipe">Recipe</option>
            </select>
            <button
              type="submit"
              disabled={busy || !newName.trim()}
              className="rounded-lg bg-zinc-900 px-3 py-2 text-xs font-medium text-white transition hover:bg-zinc-700 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-300"
            >
              Add
            </button>
          </div>
        </form>

        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs">
            <span className="text-zinc-600 dark:text-zinc-300">Filter:</span>
            <button
              type="button"
              onClick={() => setFilter("all")}
              className={`rounded-full px-3 py-1 ${
                filter === "all"
                  ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
                  : "bg-zinc-100 text-zinc-700 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
              }`}
            >
              All
            </button>
            <button
              type="button"
              onClick={() => setFilter("staple")}
              className={`rounded-full px-3 py-1 text-xs ${
                filter === "staple"
                  ? "bg-sky-600 text-white"
                  : "bg-sky-50 text-sky-700 hover:bg-sky-100 dark:bg-sky-900/40 dark:text-sky-200 dark:hover:bg-sky-900/70"
              }`}
            >
              Staple
            </button>
            <button
              type="button"
              onClick={() => setFilter("recipe")}
              className={`rounded-full px-3 py-1 text-xs ${
                filter === "recipe"
                  ? "bg-emerald-600 text-white"
                  : "bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-900/40 dark:text-emerald-200 dark:hover:bg-emerald-900/70"
              }`}
            >
              Recipe
            </button>
          </div>
        </div>

        {errorMessage && (
          <p className="mb-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/40 dark:text-red-300">
            {errorMessage}
          </p>
        )}

        {loading ? (
          <p className="text-sm text-zinc-500 dark:text-zinc-400">Loading...</p>
        ) : filteredItems.length === 0 ? (
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            No master items yet. Add some staples and recipe ingredients.
          </p>
        ) : (
          <ul className="space-y-2">
            {filteredItems.map((item) => {
              const isEditing = editingId === item.id;
              return (
                <li
                  key={item.id}
                  className="flex items-center gap-3 rounded-lg border border-zinc-200 px-3 py-2 dark:border-zinc-800"
                >
                  {isEditing ? (
                    <input
                      type="text"
                      value={editingName}
                      onChange={(event) => setEditingName(event.target.value)}
                      className="flex-1 rounded-lg border border-zinc-300 bg-white px-2 py-1 text-sm outline-none focus:border-zinc-500 dark:border-zinc-700 dark:bg-zinc-950"
                    />
                  ) : (
                    <span className="flex-1 text-sm">{item.name}</span>
                  )}
                  <div className="flex items-center gap-2">
                    {isEditing ? (
                      <select
                        value={editingCategory}
                        onChange={(event) =>
                          setEditingCategory(event.target.value as Category)
                        }
                        className="rounded-lg border border-zinc-300 bg-white px-2 py-1 text-xs outline-none focus:border-zinc-500 dark:border-zinc-700 dark:bg-zinc-950"
                      >
                        <option value="staple">Staple</option>
                        <option value="recipe">Recipe</option>
                      </select>
                    ) : (
                      <CategoryBadge category={item.category} />
                    )}
                    {isEditing ? (
                      <>
                        <button
                          type="button"
                          onClick={() => void saveEditing(item)}
                          className="rounded-md px-2 py-1 text-xs font-medium text-emerald-600 transition hover:bg-emerald-50 dark:text-emerald-300 dark:hover:bg-emerald-950/40"
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="rounded-md px-2 py-1 text-xs font-medium text-zinc-600 transition hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800/60"
                        >
                          Cancel
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => startEditing(item)}
                          className="rounded-md px-2 py-1 text-xs font-medium text-zinc-600 transition hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800/60"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDelete(item.id)}
                          className="rounded-md px-2 py-1 text-xs font-medium text-red-600 transition hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
                        >
                          Delete
                        </button>
                      </>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </main>
  );
}

