const extension = globalThis.browser ?? globalThis.chrome;

const commands = {
  "start-button": "cloak",
  "end-button": "uncloak",
  "clear-memory": "clear",
};

document.querySelector(".button-container").addEventListener("click", async (event) => {
  const command = commands[event.target.id];
  if (!command) return;

  const status = document.getElementById("status");
  try {
    const [tab] = await extension.tabs.query({ active: true, currentWindow: true });
    if (tab?.id == null) {
      status.textContent = "No active tab is available.";
      return;
    }

    const response = await extension.tabs.sendMessage(tab.id, { command });
    if (!response?.ok) throw new Error("Cloaker command failed.");
    status.textContent = "";
  } catch (error) {
    status.textContent = "Cloaker could not run on this page.";
    console.warn(error);
  }
});
