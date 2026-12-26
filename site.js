// Safari exposes native summaries to VoiceOver but can ignore AXPress.
// Keep native disclosure behavior and mirror its state on the button role.
for (const details of document.querySelectorAll("article details")) {
  const summary = details.querySelector("summary");
  const syncState = () => summary.setAttribute("aria-expanded", details.open);
  summary.setAttribute("role", "button");
  syncState();
  details.addEventListener("toggle", syncState);
}

const copyButton = document.querySelector("#copy");
const email = document.querySelector("[href^='mailto:']");
const message = document.querySelector("[role=status]");
copyButton.hidden = false;
copyButton.onclick = async () => {
  try {
    await navigator.clipboard.writeText(email.textContent);
    message.textContent = "邮箱已复制";
  } catch {
    const selection = window.getSelection();
    if (selection) {
      const range = document.createRange();
      range.selectNodeContents(email);
      selection.removeAllRanges();
      selection.addRange(range);
    }
    message.textContent = selection?.toString() === email.textContent
      ? "已选中邮箱，请手动复制"
      : "请长按或选中邮箱地址手动复制";
  }
};

const sun = document.querySelector("#pixelSun");
sun.hidden = false;
function togglePalette() {
  sun.setAttribute("aria-pressed", document.body.classList.toggle("hyper"));
}
let clicks = 0;
let reset;
sun.onclick = (event) => {
  clearTimeout(reset);
  if (!event.detail || ++clicks === 5) {
    togglePalette();
    clicks = 0;
  }
  reset = setTimeout(() => (clicks = 0), 1600);
};
const code =
  "ArrowUp ArrowUp ArrowDown ArrowDown ArrowLeft ArrowRight ArrowLeft ArrowRight b a".split(
    " ",
  );
const keys = [];
window.addEventListener("keydown", ({ key }) => {
  keys.push(key.length === 1 ? key.toLowerCase() : key);
  if (keys.length > code.length) keys.shift();
  if (keys.join() === code.join()) togglePalette();
});

// Leave room for content when text zoom wraps the navigation.
const header = document.querySelector("header");
function fitHeader() {
  const height = header.offsetHeight;
  const pinned = height <= innerHeight / 4;
  header.classList.toggle("pinned", pinned);
  document.documentElement.style.setProperty("--header-height", pinned ? height + "px" : "0px");
}
if ("ResizeObserver" in window) {
  new ResizeObserver(fitHeader).observe(header);
  window.addEventListener("resize", fitHeader);
  fitHeader();
}

const links = [...document.querySelectorAll("nav a")];
const sections = links.map((link) => document.querySelector(link.hash));
function updateNavigation() {
  const atEnd =
    innerHeight + scrollY >= document.documentElement.scrollHeight - 2;
  let active = -1;
  sections.forEach((section, index) => {
    if (atEnd || section.getBoundingClientRect().top <= innerHeight * 0.35)
      active = index;
  });
  links.forEach((link, index) => {
    if (index === active) link.setAttribute("aria-current", "location");
    else link.removeAttribute("aria-current");
  });
}
window.addEventListener("scroll", updateNavigation);
window.addEventListener("resize", updateNavigation);
updateNavigation();
