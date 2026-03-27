import { supabase } from "./supabase";

// ------- WEEKLY LISTS -------

function getDeviceId() {
  if (typeof window === "undefined") {
    throw new Error("Device identity is only available in the browser.");
  }

  const key = "grocery_device_id";
  const existing = window.localStorage.getItem(key);
  if (existing) return existing;

  const newId =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `device_${Math.random().toString(36).slice(2)}_${Date.now()}`;

  window.localStorage.setItem(key, newId);
  return newId;
}

export async function getWeeklyLists() {
  const deviceId = getDeviceId();
  const { data, error } = await supabase.rpc("get_weekly_lists", {
    p_device_id: deviceId,
  });
  if (error) throw error;
  return data;
}

export async function createWeeklyList(listDate: string, title: string | null = null) {
  const deviceId = getDeviceId();
  const { data, error } = await supabase.rpc("create_weekly_list", {
    p_device_id: deviceId,
    p_list_date: listDate,
    p_title: title,
  });
  if (error) throw error;
  return data;
}

export async function getWeeklyListItems(weeklyListId: string) {
  const deviceId = getDeviceId();
  const { data, error } = await supabase.rpc("get_weekly_list_items", {
    p_device_id: deviceId,
    p_weekly_list_id: weeklyListId,
  });
  if (error) throw error;
  return data;
}

export async function addWeeklyListItem(weeklyListId: string, name: string, category: string) {
  const deviceId = getDeviceId();
  const { data, error } = await supabase.rpc("add_weekly_list_item", {
    p_device_id: deviceId,
    p_weekly_list_id: weeklyListId,
    p_name: name,
    p_category: category,
  });
  if (error) throw error;
  return data;
}

export async function setWeeklyListItemChecked(weeklyListItemId: string, isChecked: boolean) {
  const deviceId = getDeviceId();
  const { data, error } = await supabase.rpc("set_weekly_list_item_checked", {
    p_device_id: deviceId,
    p_weekly_list_item_id: weeklyListItemId,
    p_is_checked: isChecked,
  });
  if (error) throw error;
  return data;
}

export async function deleteWeeklyListItem(weeklyListItemId: string) {
  const deviceId = getDeviceId();
  const { error } = await supabase.rpc("delete_weekly_list_item", {
    p_device_id: deviceId,
    p_weekly_list_item_id: weeklyListItemId,
  });
  if (error) throw error;
  return true;
}

// ------- MASTER ITEMS -------

export async function getMasterItems() {
  const deviceId = getDeviceId();
  const { data, error } = await supabase.rpc("get_master_items", {
    p_device_id: deviceId,
  });
  if (error) throw error;
  return data;
}

export async function createMasterItem(name: string, category: string) {
  const deviceId = getDeviceId();
  const { data, error } = await supabase.rpc("create_master_item", {
    p_device_id: deviceId,
    p_name: name,
    p_category: category,
  });
  if (error) throw error;
  return data;
}

export async function updateMasterItem(masterItemId: string, name: string, category: string) {
  const deviceId = getDeviceId();
  const { data, error } = await supabase.rpc("update_master_item", {
    p_device_id: deviceId,
    p_master_item_id: masterItemId,
    p_name: name,
    p_category: category,
  });
  if (error) throw error;
  return data;
}

export async function deleteMasterItem(masterItemId: string) {
  const deviceId = getDeviceId();
  const { error } = await supabase.rpc("delete_master_item", {
    p_device_id: deviceId,
    p_master_item_id: masterItemId,
  });
  if (error) throw error;
  return true;
}

// ------- PULL MASTER ITEM INTO WEEKLY LIST -------

export async function pullMasterItemIntoWeeklyList(weeklyListId: string, masterItemId: string) {
  const deviceId = getDeviceId();
  const { data, error } = await supabase.rpc("pull_master_item_into_weekly_list", {
    p_device_id: deviceId,
    p_weekly_list_id: weeklyListId,
    p_master_item_id: masterItemId,
  });
  if (error) throw error;
  return data;
}