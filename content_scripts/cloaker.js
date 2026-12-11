(() => {
  const extension = globalThis.browser ?? globalThis.chrome;
  if (window.hasRun) {
    return;
  }

  window.hasRun = true;
  const hostname = window.location.hostname;

  const CONTAINER_ELEMENTS = [
    "div",
    "aside",
    "main",
    "nav",
    "header",
    "footer",
  ];

  const CONTAINER_SELECTOR = CONTAINER_ELEMENTS.join(",");
  const WRAPPER_TOLERANCE = 2;

  const CLOAKER_ATTR_NAME = "cloaker-unique-hash";
  const CLOAK_CLASS = "cloaker-cloak";
  const HIGHLIGHT_CLASS = "cloaker-highlight";
  const OVERLAY_ID = "cloaker-overlay";

  let targets = [];
  let selectedIndex = 0;
  let overlay = null;
  let highlight = null;
  let pointer = null;
  const pendingCloaks = new Map();

  async function hashAllElements() {
    const query = CONTAINER_ELEMENTS.map(
      (e) => `${e}:not([${CLOAKER_ATTR_NAME}])`
    ).join(",");
    await Promise.all(Array.from(document.querySelectorAll(query), async (e) => {
      const elemHash = await generateHash(e);
      e.setAttribute(CLOAKER_ATTR_NAME, elemHash);
    }));
  }

  async function generateHash(elem) {
    const id = elem.id;
    let identity;

    if (id.trim() && elem.ownerDocument.querySelectorAll(`#${CSS.escape(id)}`).length === 1) {
      identity = ["id", id];
    } else {
      const path = [];
      for (let node = elem; node; node = node.parentElement) {
        let ordinal = 0;
        for (let sibling = node.previousElementSibling; sibling; sibling = sibling.previousElementSibling) {
          if (sibling.localName === node.localName) ordinal++;
        }
        path.push([node.localName, ordinal]);
      }

      const directText = getDirectText(elem).replace(/\s+/g, " ");
      identity = ["path", path.reverse(), directText];
    }

    const bytes = new TextEncoder().encode(JSON.stringify(identity));
    const digest = await window.crypto.subtle.digest("SHA-256", bytes);
    const hex = Array.from(new Uint8Array(digest), (byte) =>
      byte.toString(16).padStart(2, "0")
    ).join("");
    return hex;
  }

  function getDirectText(elem) {
    return Array.from(elem.childNodes)
      .filter((node) => node.nodeType === Node.TEXT_NODE)
      .map((node) => node.textContent)
      .join("")
      .trim();
  }

  function getElemPositionFromParent(elem) {
    const children = elem.parentElement.children;
    let i = 0;
    for (i; i < children.length; i++) {
      if (children[i] === elem) return i;
    }
    return -1;
  }

  function getTargets() {
    if (!pointer) return [];

    const { x, y } = pointer;
    const hit = document.elementsFromPoint(x, y).find(
      (element) => !overlay.contains(element) && !element.closest(`.${CLOAK_CLASS}`)
    );
    const candidates = [];
    for (
      let container = hit?.closest(CONTAINER_SELECTOR);
      container;
      container = container.parentElement?.closest(CONTAINER_SELECTOR)
    ) {
      const rect = container.getBoundingClientRect();
      if (!rect.width || !rect.height ||
        x < rect.left || x >= rect.right || y < rect.top || y >= rect.bottom) {
        continue;
      }

      const previous = candidates.at(-1)?.rect;
      if (previous && ["left", "top", "right", "bottom"].every(
        (edge) => Math.abs(rect[edge] - previous[edge]) <= WRAPPER_TOLERANCE
      )) {
        continue;
      }

      candidates.push({ element: container, rect });
    }
    return candidates;
  }

  function drawHighlight() {
    const target = targets[selectedIndex];
    highlight.hidden = !target;
    if (!target) return;

    const { left, top, width, height } = target.rect;
    Object.assign(highlight.style, {
      left: `${left}px`,
      top: `${top}px`,
      width: `${width}px`,
      height: `${height}px`,
    });
  }

  function updateHighlight() {
    const nextTargets = getTargets();
    const previousSelection = targets[selectedIndex]?.element;
    selectedIndex = nextTargets[0]?.element === targets[0]?.element
      ? Math.max(0, nextTargets.findIndex(({ element }) => element === previousSelection))
      : 0;
    targets = nextTargets;
    drawHighlight();
  }

  function selectContainer(event) {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
    if (!targets.length) return;

    event.preventDefault();
    event.stopPropagation();
    const step = event.key === "ArrowUp" ? 1 : -1;
    selectedIndex = Math.max(0, Math.min(targets.length - 1, selectedIndex + step));
    drawHighlight();
  }

  function applyHover(event) {
    pointer = { x: event.clientX, y: event.clientY };
    updateHighlight();
  }

  function leaveCloak() {
    pointer = null;
    updateHighlight();
  }

  async function dropVeil(elem) {
    if (!overlay || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const { left, top, width, height } = elem.getBoundingClientRect();
    const veil = document.createElement("div");
    veil.className = "cloaker-veil";
    Object.assign(veil.style, {
      left: `${left}px`,
      top: `${top}px`,
      width: `${width}px`,
      height: `${height}px`,
    });
    overlay.append(veil);

    try {
      await veil.animate(
        [{ transform: "scaleY(0)" }, { transform: "scaleY(1)" }],
        { duration: 360, easing: "cubic-bezier(.5, 0, .85, 1)", fill: "forwards" }
      ).finished;
    } finally {
      veil.remove();
    }
  }

  async function digestClick(event) {
    event.preventDefault();
    event.stopPropagation();
    applyHover(event);
    const elem = targets[selectedIndex]?.element;
    if (!elem || pendingCloaks.has(elem)) return;

    const selection = {};
    pendingCloaks.set(elem, selection);
    try {
      const hash = elem.getAttribute(CLOAKER_ATTR_NAME) ?? await generateHash(elem);
      const { [hostname]: hashes = [] } = await extension.storage.local.get(hostname);
      if (pendingCloaks.get(elem) !== selection) return;
      elem.setAttribute(CLOAKER_ATTR_NAME, hash);
      await extension.storage.local.set({ [hostname]: [...hashes, hash] });
      if (pendingCloaks.get(elem) === selection) {
        await dropVeil(elem).catch(() => {});
        if (pendingCloaks.get(elem) === selection) elem.classList.add(CLOAK_CLASS);
      }
      if (overlay) updateHighlight();
    } catch (error) {
      console.warn("Cloaker could not save the selected element.", error);
    } finally {
      if (pendingCloaks.get(elem) === selection) pendingCloaks.delete(elem);
    }
  }

  async function digestMessage(message) {
    if (message.command === "cloak" && !overlay) {
      overlay = document.createElement("div");
      overlay.id = OVERLAY_ID;
      overlay.setAttribute("aria-hidden", "true");
      highlight = document.createElement("div");
      highlight.className = HIGHLIGHT_CLASS;
      highlight.hidden = true;
      overlay.append(highlight);
      overlay.addEventListener("mousemove", applyHover);
      overlay.addEventListener("mouseleave", leaveCloak);
      overlay.addEventListener("click", digestClick);
      document.body.append(overlay);
      window.addEventListener("scroll", updateHighlight, true);
      window.addEventListener("resize", updateHighlight);
      window.addEventListener("keydown", selectContainer, true);
    } else if (message.command === "uncloak" && overlay) {
      window.removeEventListener("scroll", updateHighlight, true);
      window.removeEventListener("resize", updateHighlight);
      window.removeEventListener("keydown", selectContainer, true);
      overlay.remove();
      overlay = null;
      highlight = null;
      pointer = null;
      targets = [];
      selectedIndex = 0;
    } else if (message.command === "clear") {
      pendingCloaks.clear();
      await extension.storage.local.remove(hostname);
      document.querySelectorAll(`.${CLOAK_CLASS}`).forEach((elem) => {
        elem.classList.remove(CLOAK_CLASS);
      });
      if (overlay) updateHighlight();
    }
  }

  async function implementInitialLoad() {
    const { [hostname]: hashes = [] } = await extension.storage.local.get(hostname);
    if (hashes.length) {
      await hashAllElements();
      for (const hash of hashes) {
        const elem = document.querySelector(
          `[${CLOAKER_ATTR_NAME}='${hash}']`
        );
        if (elem && !pendingCloaks.has(elem)) elem.classList.add(CLOAK_CLASS);
      }
    }
  }
  setInterval(implementInitialLoad, 1000);

  extension.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (!["cloak", "uncloak", "clear"].includes(message.command)) return;

    digestMessage(message).then(
      () => sendResponse({ ok: true }),
      (error) => {
        console.warn("Cloaker command failed.", error);
        sendResponse({ ok: false });
      }
    );
    return true;
  });
})();
