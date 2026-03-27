"use client";

import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";
import {
  addWeeklyListItem,
  createWeeklyList,
  deleteWeeklyListItem,
  getMasterItems,
  getWeeklyListItems,
  getWeeklyLists,
  pullMasterItemIntoWeeklyList,
  setWeeklyListItemChecked,
} from "@/lib/db";

type WeeklyList = {
  id: string;
  list_date: string;
  title: string | null;
};

type WeeklyListItem = {
  id: string;
  weekly_list_id: string;
  master_item_id?: string | null;
  name: string;
  category: "recipe" | "staple";
  is_checked: boolean;
};

type MasterItem = {
  id: string;
  name: string;
  category: "recipe" | "staple";
};

function getErrorMessage(error: unknown, fallback: string) {
  if (error instanceof Error) return error.message;
  if (error && typeof error === "object" && "message" in error) {
    return String((error as { message: unknown }).message);
  }
  return fallback;
}

function formatListLabel(list: WeeklyList) {
  if (list.title) return list.title;
  const date = new Date(`${list.list_date}T00:00:00`);
  return `Week of ${date.toLocaleDateString()}`;
}

function getTodayDateString() {
  return new Date().toISOString().slice(0, 10);
}

function CategoryBadge({ category }: { category: "recipe" | "staple" }) {
  const base =
    "inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium";
  const styles =
    category === "recipe"
      ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-100 dark:bg-emerald-900/30 dark:text-emerald-200 dark:ring-emerald-900"
      : "bg-sky-50 text-sky-700 ring-1 ring-sky-100 dark:bg-sky-900/30 dark:text-sky-200 dark:ring-sky-900";
  return <span className={`${base} ${styles}`}>{category}</span>;
}

export default function Home() {
  const [weeklyLists, setWeeklyLists] = useState<WeeklyList[]>([]);
  const [selectedListId, setSelectedListId] = useState<string>("");
  const [items, setItems] = useState<WeeklyListItem[]>([]);
  const [newItemName, setNewItemName] = useState("");
  const [newItemCategory, setNewItemCategory] = useState<"recipe" | "staple">(
    "staple",
  );
  const [masterPanelOpen, setMasterPanelOpen] = useState(false);
  const [masterItems, setMasterItems] = useState<MasterItem[]>([]);
  const [masterFilter, setMasterFilter] = useState<"all" | "recipe" | "staple">("all");
  const [masterSearch, setMasterSearch] = useState("");
  const [masterLoading, setMasterLoading] = useState(false);
  const [addingMasterItemId, setAddingMasterItemId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const selectedList = useMemo(
    () => weeklyLists.find((list) => list.id === selectedListId) ?? null,
    [selectedListId, weeklyLists],
  );
  const existingMasterItemIds = useMemo(
    () =>
      new Set(
        items
          .map((item) => item.master_item_id)
          .filter((masterItemId): masterItemId is string => Boolean(masterItemId)),
      ),
    [items],
  );
  const filteredMasterItems = useMemo(() => {
    const search = masterSearch.trim().toLowerCase();
    return masterItems.filter((item) => {
      const matchesFilter = masterFilter === "all" || item.category === masterFilter;
      const matchesSearch = !search || item.name.toLowerCase().includes(search);
      return matchesFilter && matchesSearch;
    });
  }, [masterFilter, masterItems, masterSearch]);

  async function loadWeeklyLists(keepSelection = true) {
    const data = (await getWeeklyLists()) as WeeklyList[] | null;
    const nextLists = data ?? [];
    setWeeklyLists(nextLists);

    if (!keepSelection || !selectedListId || !nextLists.some((l) => l.id === selectedListId)) {
      setSelectedListId(nextLists[0]?.id ?? "");
    }
  }

  async function loadItems(weeklyListId: string) {
    if (!weeklyListId) {
      setItems([]);
      return;
    }
    const data = (await getWeeklyListItems(weeklyListId)) as WeeklyListItem[] | null;
    setItems(data ?? []);
  }

  async function loadMasterItems() {
    const data = (await getMasterItems()) as MasterItem[] | null;
    setMasterItems(data ?? []);
  }

  useEffect(() => {
    async function init() {
      try {
        setLoading(true);
        setErrorMessage(null);
        await loadWeeklyLists(false);
      } catch (error) {
        setErrorMessage(getErrorMessage(error, "Failed to load weekly lists"));
      } finally {
        setLoading(false);
      }
    }

    void init();
  }, []);

  useEffect(() => {
    async function fetchItems() {
      try {
        setErrorMessage(null);
        await loadItems(selectedListId);
      } catch (error) {
        setErrorMessage(getErrorMessage(error, "Failed to load list items"));
      }
    }

    void fetchItems();
  }, [selectedListId]);

  useEffect(() => {
    async function fetchMasterItems() {
      if (!masterPanelOpen) return;
      try {
        setMasterLoading(true);
        setErrorMessage(null);
        await loadMasterItems();
      } catch (error) {
        setErrorMessage(getErrorMessage(error, "Failed to load master items"));
      } finally {
        setMasterLoading(false);
      }
    }

    void fetchMasterItems();
  }, [masterPanelOpen]);

  async function handleCreateWeeklyList() {
    try {
      setBusy(true);
      setErrorMessage(null);
      const today = getTodayDateString();
      await createWeeklyList(today, `Week of ${new Date().toLocaleDateString()}`);
      await loadWeeklyLists(false);
    } catch (error) {
      setErrorMessage(getErrorMessage(error, "Failed to create weekly list"));
    } finally {
      setBusy(false);
    }
  }

  async function handleAddItem(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedListId) return;

    const cleanName = newItemName.trim();
    if (!cleanName) return;

    try {
      setBusy(true);
      setErrorMessage(null);
      await addWeeklyListItem(selectedListId, cleanName, newItemCategory);
      setNewItemName("");
      setNewItemCategory("staple");
      await loadItems(selectedListId);
    } catch (error) {
      setErrorMessage(getErrorMessage(error, "Failed to add item"));
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleChecked(item: WeeklyListItem) {
    try {
      setErrorMessage(null);
      await setWeeklyListItemChecked(item.id, !item.is_checked);
      await loadItems(item.weekly_list_id);
    } catch (error) {
      setErrorMessage(getErrorMessage(error, "Failed to update item"));
    }
  }

  async function handleDeleteItem(item: WeeklyListItem) {
    try {
      setErrorMessage(null);
      await deleteWeeklyListItem(item.id);
      await loadItems(item.weekly_list_id);
    } catch (error) {
      setErrorMessage(getErrorMessage(error, "Failed to delete item"));
    }
  }

  async function handleAddFromMaster(masterItem: MasterItem) {
    if (!selectedListId) return;
    if (existingMasterItemIds.has(masterItem.id)) return;

    try {
      setAddingMasterItemId(masterItem.id);
      setErrorMessage(null);
      await pullMasterItemIntoWeeklyList(selectedListId, masterItem.id);
      await loadItems(selectedListId);
    } catch (error) {
      setErrorMessage(getErrorMessage(error, "Failed to add item from master list"));
    } finally {
      setAddingMasterItemId(null);
    }
  }

  return (
    <main className="min-h-screen bg-zinc-50 px-4 py-6 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
      <div className="mx-auto w-full max-w-xl rounded-2xl bg-white p-4 shadow-sm ring-1 ring-zinc-200 dark:bg-zinc-900 dark:ring-zinc-800 sm:p-6">
        <div className="mb-5 flex items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold">Weekly Shopping List</h1>
            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
              Check off what you need this week.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href="/master"
              className="rounded-lg border border-zinc-300 px-3 py-2 text-xs font-medium text-zinc-700 transition hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              Master items
            </Link>
            <button
              type="button"
              onClick={handleCreateWeeklyList}
              disabled={busy}
              className="rounded-lg bg-zinc-900 px-3 py-2 text-sm font-medium text-white transition hover:bg-zinc-700 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-300"
            >
              New Weekly List
            </button>
          </div>
        </div>

        <div className="mb-4">
          <label className="mb-1 block text-sm font-medium text-zinc-600 dark:text-zinc-300">
            Current Week
          </label>
          <select
            value={selectedListId}
            onChange={(event) => setSelectedListId(event.target.value)}
            className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm outline-none ring-0 focus:border-zinc-500 dark:border-zinc-700 dark:bg-zinc-950"
          >
            {weeklyLists.length === 0 && <option value="">No lists yet</option>}
            {weeklyLists.map((list) => (
              <option key={list.id} value={list.id}>
                {formatListLabel(list)}
              </option>
            ))}
          </select>
        </div>

        {selectedList && (
          <>
            <div className="mb-3 flex justify-end">
              <button
                type="button"
                onClick={() => setMasterPanelOpen(true)}
                className="rounded-lg border border-zinc-300 px-3 py-2 text-xs font-medium text-zinc-700 transition hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                Add from Master List
              </button>
            </div>
            <form
              onSubmit={handleAddItem}
              className="mb-4 flex flex-col gap-2 sm:flex-row"
            >
              <input
                type="text"
                value={newItemName}
                onChange={(event) => setNewItemName(event.target.value)}
                placeholder="Add an item..."
                className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-zinc-500 dark:border-zinc-700 dark:bg-zinc-950"
              />
              <div className="flex gap-2">
                <select
                  value={newItemCategory}
                  onChange={(event) =>
                    setNewItemCategory(event.target.value as "recipe" | "staple")
                  }
                  className="rounded-lg border border-zinc-300 bg-white px-2 py-2 text-xs outline-none focus:border-zinc-500 dark:border-zinc-700 dark:bg-zinc-950"
                >
                  <option value="staple">Staple</option>
                  <option value="recipe">Recipe</option>
                </select>
                <button
                  type="submit"
                  disabled={busy || !newItemName.trim()}
                  className="rounded-lg border border-zinc-300 px-3 py-2 text-sm font-medium transition hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-60 dark:border-zinc-700 dark:hover:bg-zinc-800"
                >
                  Add
                </button>
              </div>
            </form>
          </>
        )}

        {errorMessage && (
          <p className="mb-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/40 dark:text-red-300">
            {errorMessage}
          </p>
        )}

        {loading ? (
          <p className="text-sm text-zinc-500 dark:text-zinc-400">Loading...</p>
        ) : !selectedList ? (
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Create your first weekly list to start adding items.
          </p>
        ) : items.length === 0 ? (
          <p className="text-sm text-zinc-500 dark:text-zinc-400">No items yet for this week.</p>
        ) : (
          <ul className="space-y-2">
            {items.map((item) => (
              <li
                key={item.id}
                className="flex items-center gap-3 rounded-lg border border-zinc-200 px-3 py-2 dark:border-zinc-800"
              >
                <input
                  type="checkbox"
                  checked={item.is_checked}
                  onChange={() => void handleToggleChecked(item)}
                  className="h-4 w-4 accent-zinc-900 dark:accent-zinc-100"
                />
                <div className="flex-1 space-y-1">
                  <span
                    className={`block text-sm ${
                      item.is_checked ? "text-zinc-400 line-through" : ""
                    }`}
                  >
                    {item.name}
                  </span>
                  <CategoryBadge category={item.category} />
                </div>
                <button
                  type="button"
                  onClick={() => void handleDeleteItem(item)}
                  className="rounded-md px-2 py-1 text-xs font-medium text-red-600 transition hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
                >
                  Delete
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {masterPanelOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/35 p-0 sm:items-center sm:p-4">
          <div className="w-full max-w-xl rounded-t-2xl bg-white p-4 shadow-xl ring-1 ring-zinc-200 dark:rounded-2xl dark:bg-zinc-900 dark:ring-zinc-800 sm:p-6">
            <div className="mb-4 flex items-center justify-between gap-2">
              <h2 className="text-lg font-semibold">Add from Master List</h2>
              <button
                type="button"
                onClick={() => setMasterPanelOpen(false)}
                className="rounded-md px-2 py-1 text-xs font-medium text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
              >
                Close
              </button>
            </div>

            <div className="mb-3 flex flex-col gap-2 sm:flex-row">
              <input
                type="text"
                value={masterSearch}
                onChange={(event) => setMasterSearch(event.target.value)}
                placeholder="Search master items..."
                className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-zinc-500 dark:border-zinc-700 dark:bg-zinc-950"
              />
              <select
                value={masterFilter}
                onChange={(event) =>
                  setMasterFilter(event.target.value as "all" | "recipe" | "staple")
                }
                className="rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-zinc-500 dark:border-zinc-700 dark:bg-zinc-950"
              >
                <option value="all">All</option>
                <option value="staple">Staple</option>
                <option value="recipe">Recipe</option>
              </select>
            </div>

            {masterLoading ? (
              <p className="text-sm text-zinc-500 dark:text-zinc-400">Loading master items...</p>
            ) : filteredMasterItems.length === 0 ? (
              <p className="text-sm text-zinc-500 dark:text-zinc-400">No matching master items.</p>
            ) : (
              <ul className="max-h-[55vh] space-y-2 overflow-y-auto pr-1">
                {filteredMasterItems.map((masterItem) => {
                  const isAlreadyAdded = existingMasterItemIds.has(masterItem.id);
                  const isAdding = addingMasterItemId === masterItem.id;
                  return (
                    <li
                      key={masterItem.id}
                      className="flex items-center gap-2 rounded-lg border border-zinc-200 px-3 py-2 dark:border-zinc-800"
                    >
                      <div className="flex-1">
                        <p className="text-sm">{masterItem.name}</p>
                        <CategoryBadge category={masterItem.category} />
                      </div>
                      <button
                        type="button"
                        disabled={!selectedListId || isAlreadyAdded || isAdding}
                        onClick={() => void handleAddFromMaster(masterItem)}
                        className="rounded-lg border border-zinc-300 px-3 py-1.5 text-xs font-medium transition hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-700 dark:hover:bg-zinc-800"
                      >
                        {isAlreadyAdded ? "Added" : isAdding ? "Adding..." : "Add"}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      )}
    </main>
  );
}
