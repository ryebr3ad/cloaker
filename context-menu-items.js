const extension = globalThis.browser ?? globalThis.chrome;

const menuItems = [
  { id: "separator-1", type: "separator" },
  { id: "toggle-cloaker", title: "Toggle Cloaker", command: "cloak" },
  { id: "disable-cloaker", title: "Disable Cloaker", command: "uncloak" },
  { id: "make-all-visible", title: "Make All Visible", command: "clear" },
];

extension.runtime.onInstalled.addListener(async () => {
  await extension.contextMenus.removeAll();
  for (const { command, ...item } of menuItems) {
    extension.contextMenus.create({ ...item, contexts: ["all"] }, () => {
      const error = extension.runtime.lastError;
      if (error) console.warn(error.message);
    });
  }
});

extension.contextMenus.onClicked.addListener(async (info, tab) => {
  const item = menuItems.find(({ id }) => id === info.menuItemId);
  if (!item?.command || tab?.id == null) return;

  try {
    const response = await extension.tabs.sendMessage(tab.id, { command: item.command });
    if (!response?.ok) throw new Error("Cloaker command failed.");
  } catch (error) {
    console.warn("Cloaker could not reach the selected tab.", error);
  }
});
