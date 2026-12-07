async function loadAeraAssistant() {
  const placeholder = document.getElementById("ai-assistant-placeholder");
  if (!placeholder || placeholder.dataset.aiLoaded) return;
  placeholder.dataset.aiLoaded = "loading";
  try {
    const response = await fetch("AIAssisstant.html");
    if (!response.ok) throw new Error("Assistant could not load");
    placeholder.innerHTML = await response.text();
    placeholder.dataset.aiLoaded = "true";
    const container = document.getElementById("aiFabContainer");
    const button = document.getElementById("aeraChatBtn");
    const sync = () => button.setAttribute("aria-expanded", String(container.matches(":hover") || container.classList.contains("active") || container.contains(document.activeElement)));
    container.addEventListener("mouseenter", sync);
    container.addEventListener("mouseleave", sync);
    container.addEventListener("focusin", sync);
    container.addEventListener("focusout", () => setTimeout(sync, 0));
  } catch (error) {
    delete placeholder.dataset.aiLoaded;
    console.error(error);
  }
}
document.addEventListener("click", (event) => {
  const container = document.getElementById("aiFabContainer");
  if (!container) return;
  const button = document.getElementById("aeraChatBtn");
  const feature = event.target.closest("[data-ai-feature]");
  if (feature) {
    document.getElementById("aiFeatureTitle").textContent = feature.dataset.aiFeature;
    document.getElementById("aiFeatureDialog").showModal();
    return;
  }
  if (event.target.closest("#aeraChatBtn")) {
    button.setAttribute("aria-expanded", String(container.classList.toggle("active")));
  } else if (!container.contains(event.target)) {
    container.classList.remove("active");
    button.setAttribute("aria-expanded", "false");
  }
});
document.addEventListener("DOMContentLoaded", loadAeraAssistant);
document.addEventListener("aera:header-ready", loadAeraAssistant);

document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape") return;
  document.getElementById("aiFabContainer")?.classList.remove("active");
  document.getElementById("aeraChatBtn")?.setAttribute("aria-expanded", "false");
});
